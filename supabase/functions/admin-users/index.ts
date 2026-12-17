import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUserId, getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { generateRandomToken, sha256Hex } from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const actorId = await getAuthenticatedUserId(req);
    if (!actorId) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }

    const admin = getSupabaseAdmin();
    const { action, payload } = await req.json();

    if (action === 'create_senior_employee') {
      const { data: isAllowed } = await admin.rpc('has_permission', {
        p_uid: actorId,
        p_perm: 'staff.manage_senior_accounts',
      });
      if (!isAllowed) {
        return jsonResponse({ error: 'Permission denied: staff.manage_senior_accounts required' }, 403);
      }

      const { email, password, fullName, phone, jobTitle } = payload;
      if (!email || !password || !fullName) {
        return jsonResponse({ error: 'Email, temporary password, and full name are required' }, 400);
      }

      const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
        email: email.trim(),
        password,
        email_confirm: true,
      });
      if (authErr || !createdAuth.user) {
        return jsonResponse({ error: authErr?.message || 'Could not create auth user' }, 400);
      }

      // Senior employees ALWAYS start with role = 'senior_employee' and ZERO permissions
      const { error: profErr } = await admin.from('profiles').insert({
        id: createdAuth.user.id,
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone?.trim() || null,
        job_title: jobTitle?.trim() || 'Senior Employee',
        role: 'senior_employee',
        is_active: true,
        created_by: actorId,
      });
      if (profErr) {
        await admin.auth.admin.deleteUser(createdAuth.user.id);
        return jsonResponse({ error: profErr.message }, 400);
      }

      await admin.from('audit_logs').insert({
        actor_user_id: actorId,
        action: 'senior_employee_created',
        entity_type: 'profiles',
        entity_id: createdAuth.user.id,
        after_state: { email: email.trim(), full_name: fullName.trim(), role: 'senior_employee' },
      });

      return jsonResponse({ success: true, userId: createdAuth.user.id });
    }

    if (action === 'issue_customer_link') {
      const { tokenType, customerId, quotationVersionId, projectId, appBaseUrl } = payload;
      const requiredPerm = tokenType === 'quotation' ? 'quotation.issue' : 'project.edit';
      const { data: isAllowed } = await admin.rpc('has_permission', {
        p_uid: actorId,
        p_perm: requiredPerm,
      });
      if (!isAllowed) {
        return jsonResponse({ error: `Permission denied: ${requiredPerm} required` }, 403);
      }

      const { data: sec } = await admin
        .from('security_settings')
        .select('customer_link_expiry_days')
        .eq('id', 1)
        .maybeSingle();
      const expiryDays = sec?.customer_link_expiry_days ?? 14;
      const rawToken = generateRandomToken(32);
      const tokenHash = await sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + expiryDays * 86400_000).toISOString();

      const { data: inserted, error: tokErr } = await admin
        .from('secure_customer_tokens')
        .insert({
          token_hash: tokenHash,
          token_type: tokenType,
          customer_id: customerId,
          quotation_version_id: tokenType === 'quotation' ? quotationVersionId : null,
          project_id: tokenType === 'project' ? projectId : null,
          expires_at: expiresAt,
          created_by: actorId,
        })
        .select('id, expires_at')
        .single();
      if (tokErr) throw tokErr;

      const base = (appBaseUrl || Deno.env.get('APP_URL') || '').replace(/\/$/, '');
      const path =
        tokenType === 'quotation'
          ? `/customer/quotation/${rawToken}`
          : `/customer/project/${rawToken}`;

      return jsonResponse({
        tokenId: inserted.id,
        expiresAt: inserted.expires_at,
        securePath: path,
        secureUrl: base ? `${base}${path}` : path,
      });
    }

    return jsonResponse({ error: 'Unknown admin action' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Admin operation failed' },
      500,
    );
  }
});
