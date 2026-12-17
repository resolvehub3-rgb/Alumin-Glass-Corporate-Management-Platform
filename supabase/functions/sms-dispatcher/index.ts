import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUserId, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const admin = getSupabaseAdmin();
    const uid = await getAuthenticatedUserId(req);
    const body = req.json ? await req.json().catch(() => ({})) : {};
    const outboxId: string | undefined = body?.outboxId;

    const sasusyncBaseUrl = Deno.env.get('SASUSYNC_BASE_URL');
    const sasusyncApiKey = Deno.env.get('SASUSYNC_API_KEY');
    const sasusyncSenderId = Deno.env.get('SASUSYNC_SENDER_ID');

    if (!sasusyncBaseUrl || !sasusyncApiKey || !sasusyncSenderId) {
      return jsonResponse(
        {
          configured: false,
          error:
            'SasuSync SMS credentials (SASUSYNC_BASE_URL, SASUSYNC_API_KEY, SASUSYNC_SENDER_ID) are not configured on the server.',
        },
        503,
      );
    }

    // If invoked manually by portal user, verify active user status
    if (uid) {
      const { data: profile } = await admin
        .from('profiles')
        .select('is_active')
        .eq('id', uid)
        .maybeSingle();
      if (!profile?.is_active) {
        return jsonResponse({ error: 'Unauthorized portal user' }, 403);
      }
    }

    let query = admin
      .from('notification_outbox')
      .select('*')
      .in('status', ['queued', 'failed'])
      .lte('next_attempt_at', new Date().toISOString())
      .order('created_at', { ascending: true })
      .limit(20);

    if (outboxId) {
      query = admin.from('notification_outbox').select('*').eq('id', outboxId);
    }

    const { data: items, error } = await query;
    if (error) throw error;

    const results = [];
    for (const item of items || []) {
      if (item.retry_count >= item.max_retries) continue;

      await admin.from('notification_outbox').update({ status: 'processing' }).eq('id', item.id);

      const attempt = item.retry_count + 1;
      try {
        const res = await fetch(`${sasusyncBaseUrl.replace(/\/$/, '')}/sms/send`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sasusyncApiKey}`,
            'X-Idempotency-Key': item.idempotency_key,
          },
          body: JSON.stringify({
            sender_id: sasusyncSenderId,
            recipient: item.recipient_phone,
            message: item.message_body,
          }),
        });

        const payload = await res.json().catch(() => ({}));
        const providerMsgId = payload.message_id || payload.id || null;

        await admin.from('notification_logs').insert({
          outbox_id: item.id,
          attempt_number: attempt,
          provider_name: 'SasuSync',
          http_status: res.status,
          provider_message_id: providerMsgId,
          response_body: payload,
          error_message: res.ok ? null : payload.error || `HTTP ${res.status}`,
        });

        if (res.ok) {
          await admin
            .from('notification_outbox')
            .update({
              status: 'sent',
              retry_count: attempt,
              provider_message_id: providerMsgId,
              last_error: null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', item.id);

          if (item.related_entity_type === 'project_employee_assignments' && item.related_entity_id) {
            await admin
              .from('project_employee_assignments')
              .update({
                status: 'sms_sent',
                sms_provider_message_id: providerMsgId,
                sms_last_error: null,
              })
              .eq('id', item.related_entity_id);
          }
          results.push({ id: item.id, status: 'sent', providerMsgId });
        } else {
          const backoffMs = Math.min(3600_000, 60_000 * 2 ** attempt);
          await admin
            .from('notification_outbox')
            .update({
              status: 'failed',
              retry_count: attempt,
              next_attempt_at: new Date(Date.now() + backoffMs).toISOString(),
              last_error: payload.error || `HTTP ${res.status}`,
              updated_at: new Date().toISOString(),
            })
            .eq('id', item.id);

          if (item.related_entity_type === 'project_employee_assignments' && item.related_entity_id) {
            await admin
              .from('project_employee_assignments')
              .update({
                status: 'failed',
                sms_last_error: payload.error || `HTTP ${res.status}`,
              })
              .eq('id', item.related_entity_id);
          }
          results.push({ id: item.id, status: 'failed' });
        }
      } catch (sendErr) {
        const errMsg = sendErr instanceof Error ? sendErr.message : 'Network error';
        await admin
          .from('notification_outbox')
          .update({
            status: 'failed',
            retry_count: attempt,
            last_error: errMsg,
            updated_at: new Date().toISOString(),
          })
          .eq('id', item.id);
        results.push({ id: item.id, status: 'failed', error: errMsg });
      }
    }

    return jsonResponse({ processed: results.length, results });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'SMS dispatcher failed' },
      500,
    );
  }
});
