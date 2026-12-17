import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { sha256Hex } from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const admin = getSupabaseAdmin();
    const body = await req.json();
    const { token, action = 'view', comment, otpVerificationId } = body;

    if (!token || typeof token !== 'string' || token.length < 32) {
      return jsonResponse({ error: 'Invalid or missing access link.' }, 400);
    }

    const tokenHash = await sha256Hex(token);
    const { data: tokenRow, error: tokErr } = await admin
      .from('secure_customer_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (tokErr || !tokenRow) {
      return jsonResponse({ error: 'This secure link is invalid.' }, 404);
    }
    if (tokenRow.revoked_at) {
      return jsonResponse({ error: 'This secure link has been revoked.' }, 403);
    }
    if (new Date(tokenRow.expires_at).getTime() < Date.now()) {
      return jsonResponse({ error: 'This secure link has expired.' }, 403);
    }

    await admin
      .from('secure_customer_tokens')
      .update({ last_accessed_at: new Date().toISOString() })
      .eq('id', tokenRow.id);

    const { data: business } = await admin
      .from('business_settings')
      .select('company_name, logo_url, primary_phone, email, physical_address, currency_code')
      .eq('id', 1)
      .maybeSingle();

    if (tokenRow.token_type === 'quotation' && tokenRow.quotation_version_id) {
      const { data: qv, error: qvErr } = await admin
        .from('quotation_versions')
        .select(`
          id, quotation_id, version_number, version_label, status,
          materials_subtotal, labour_cost, fabrication_cost, installation_cost,
          other_costs, other_costs_description, discount_amount, tax_amount, total_amount,
          payment_terms, validity_date, terms_conditions, issued_at,
          quotations!inner(id, quotation_number, project_title, project_description, status, customer_id,
            customers!inner(id, full_name, phone_primary, email, address)
          ),
          quotation_items(id, item_name, category_name, unit_name, quantity, unit_price, line_total, description, sort_order)
        `)
        .eq('id', tokenRow.quotation_version_id)
        .single();

      if (qvErr || !qv) {
        return jsonResponse({ error: 'Quotation record not found.' }, 404);
      }

      const clientIp = req.headers.get('x-forwarded-for') || null;
      const userAgent = req.headers.get('user-agent') || null;

      if (action === 'view') {
        if (qv.status === 'issued') {
          await admin.from('quotation_versions').update({ status: 'viewed' }).eq('id', qv.id);
          await admin.from('quotations').update({ status: 'viewed' }).eq('id', qv.quotation_id);
        }
        await admin.from('quotation_customer_actions').insert({
          quotation_version_id: qv.id,
          secure_token_id: tokenRow.id,
          action: 'viewed',
          client_ip: clientIp,
          user_agent: userAgent,
        });
      } else if (action === 'decline' || action === 'request_revision') {
        const nextStatus = action === 'decline' ? 'declined' : 'revision_requested';
        await admin.from('quotation_versions').update({ status: nextStatus }).eq('id', qv.id);
        await admin.from('quotations').update({ status: nextStatus }).eq('id', qv.quotation_id);
        await admin.from('quotation_customer_actions').insert({
          quotation_version_id: qv.id,
          secure_token_id: tokenRow.id,
          action: nextStatus,
          customer_comment: comment?.trim() || null,
          client_ip: clientIp,
          user_agent: userAgent,
        });
      } else if (action === 'accept') {
        const { data: sec } = await admin
          .from('security_settings')
          .select('require_otp_for_quotation_acceptance')
          .eq('id', 1)
          .maybeSingle();

        if (sec?.require_otp_for_quotation_acceptance !== false) {
          if (!otpVerificationId) {
            return jsonResponse({ error: 'OTP verification is required to accept this quotation.' }, 403);
          }
          const { data: otpRow } = await admin
            .from('otp_verifications')
            .select('id, secure_token_id, verified_at')
            .eq('id', otpVerificationId)
            .eq('secure_token_id', tokenRow.id)
            .maybeSingle();

          if (!otpRow || !otpRow.verified_at) {
            return jsonResponse({ error: 'Invalid or unverified OTP challenge.' }, 403);
          }
        }

        await admin.from('quotation_versions').update({ status: 'accepted' }).eq('id', qv.id);
        await admin.from('quotations').update({ status: 'accepted' }).eq('id', qv.quotation_id);
        await admin.from('quotation_customer_actions').insert({
          quotation_version_id: qv.id,
          secure_token_id: tokenRow.id,
          action: 'accepted',
          customer_comment: comment?.trim() || null,
          otp_verification_id: otpVerificationId || null,
          verification_result: otpVerificationId ? 'otp_verified' : 'accepted_without_otp',
          client_ip: clientIp,
          user_agent: userAgent,
        });
      }

      const { data: freshQv } = await admin
        .from('quotation_versions')
        .select('status')
        .eq('id', qv.id)
        .single();

      return jsonResponse({
        type: 'quotation',
        business,
        quotation: {
          ...qv,
          status: freshQv?.status || qv.status,
        },
      });
    }

    if (tokenRow.token_type === 'project' && tokenRow.project_id) {
      // Strictly expose permitted customer-facing fields ONLY (no internal_notes or private staff data)
      const { data: project, error: projErr } = await admin
        .from('projects')
        .select(`
          id, project_number, project_name, project_description, project_location,
          current_stage, status, start_date, expected_completion_date, actual_completion_date,
          customer_signoff_at,
          customers!inner(full_name)
        `)
        .eq('id', tokenRow.project_id)
        .single();

      if (projErr || !project) {
        return jsonResponse({ error: 'Project record not found.' }, 404);
      }

      const { data: milestones } = await admin
        .from('project_milestones')
        .select('id, title, stage_name, due_date, completed_at, is_completed')
        .eq('project_id', project.id)
        .eq('is_customer_visible', true)
        .order('sort_order');

      const { data: updates } = await admin
        .from('project_updates')
        .select('id, update_type, title, body, created_at')
        .eq('project_id', project.id)
        .eq('is_customer_visible', true)
        .order('created_at', { ascending: false });

      const { data: photos } = await admin
        .from('project_photos')
        .select('id, storage_path, caption, created_at')
        .eq('project_id', project.id)
        .eq('is_customer_visible', true)
        .order('created_at', { ascending: false });

      const signedPhotos = await Promise.all(
        (photos || []).map(async (p) => {
          const { data: signed } = await admin.storage
            .from('project-media')
            .createSignedUrl(p.storage_path, 3600);
          return { ...p, url: signed?.signedUrl || null };
        }),
      );

      return jsonResponse({
        type: 'project',
        business,
        project,
        milestones: milestones || [],
        updates: updates || [],
        photos: signedPhotos,
      });
    }

    return jsonResponse({ error: 'Unsupported token resource.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Customer portal request failed' },
      500,
    );
  }
});
