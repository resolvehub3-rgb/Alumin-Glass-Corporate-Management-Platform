import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const webhookSecret = Deno.env.get('SASUSYNC_WEBHOOK_SECRET');
    if (!webhookSecret) {
      return jsonResponse({ error: 'SasuSync webhook secret is not configured.' }, 503);
    }

    const signature = req.headers.get('x-sasusync-signature');
    if (!signature || signature !== webhookSecret) {
      return jsonResponse({ error: 'Invalid webhook signature.' }, 401);
    }

    const payload = await req.json();
    const providerMessageId = payload.message_id || payload.id;
    const deliveryStatus = String(payload.status || '').toLowerCase();

    if (!providerMessageId) {
      return jsonResponse({ error: 'Missing provider message_id.' }, 400);
    }

    const admin = getSupabaseAdmin();
    await admin.from('sms_provider_events').insert({
      provider_message_id: providerMessageId,
      event_status: deliveryStatus || 'unknown',
      raw_payload: payload,
    });

    const mappedOutboxStatus =
      deliveryStatus === 'delivered'
        ? 'delivered'
        : deliveryStatus === 'failed' || deliveryStatus === 'undelivered'
          ? 'failed'
          : null;

    if (mappedOutboxStatus) {
      const { data: outboxRow } = await admin
        .from('notification_outbox')
        .update({ status: mappedOutboxStatus, updated_at: new Date().toISOString() })
        .eq('provider_message_id', providerMessageId)
        .select('related_entity_type, related_entity_id')
        .maybeSingle();

      if (
        outboxRow?.related_entity_type === 'project_employee_assignments' &&
        outboxRow.related_entity_id
      ) {
        await admin
          .from('project_employee_assignments')
          .update({
            status: mappedOutboxStatus === 'delivered' ? 'delivered' : 'failed',
          })
          .eq('id', outboxRow.related_entity_id);
      }
    }

    return jsonResponse({ received: true });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      500,
    );
  }
});
