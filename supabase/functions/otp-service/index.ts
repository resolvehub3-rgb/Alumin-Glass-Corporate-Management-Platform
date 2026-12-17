import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { generateNumericOtp, interpolateTemplate, sha256Hex } from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const admin = getSupabaseAdmin();
    const { action, token, challengeId, code } = await req.json();

    if (!token || typeof token !== 'string') {
      return jsonResponse({ error: 'Secure access token is required.' }, 400);
    }

    const tokenHash = await sha256Hex(token);
    const { data: tokenRow } = await admin
      .from('secure_customer_tokens')
      .select('id, token_type, customer_id, quotation_version_id, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!tokenRow || tokenRow.revoked_at || new Date(tokenRow.expires_at).getTime() < Date.now()) {
      return jsonResponse({ error: 'Secure link is invalid, expired, or revoked.' }, 403);
    }

    if (action === 'request') {
      const { data: customer } = await admin
        .from('customers')
        .select('phone_primary, full_name')
        .eq('id', tokenRow.customer_id)
        .single();

      if (!customer?.phone_primary) {
        return jsonResponse({ error: 'No customer phone number available for OTP delivery.' }, 400);
      }

      const { data: sec } = await admin
        .from('security_settings')
        .select('otp_expiry_minutes, otp_max_attempts')
        .eq('id', 1)
        .maybeSingle();

      const expiryMinutes = sec?.otp_expiry_minutes ?? 10;
      const maxAttempts = sec?.otp_max_attempts ?? 5;
      const otpCode = generateNumericOtp(6);
      const otpHash = await sha256Hex(otpCode);
      const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();

      const { data: challenge, error: chErr } = await admin
        .from('otp_verifications')
        .insert({
          secure_token_id: tokenRow.id,
          phone_number: customer.phone_primary,
          otp_hash: otpHash,
          max_attempts: maxAttempts,
          expires_at: expiresAt,
        })
        .select('id, expires_at')
        .single();
      if (chErr) throw chErr;

      const { data: biz } = await admin.from('business_settings').select('company_name').eq('id', 1).maybeSingle();
      const { data: qv } = await admin
        .from('quotation_versions')
        .select('quotations!inner(quotation_number)')
        .eq('id', tokenRow.quotation_version_id)
        .maybeSingle();
      const { data: tpl } = await admin
        .from('notification_templates')
        .select('body_template')
        .eq('template_key', 'quotation_otp_customer')
        .maybeSingle();

      const msgBody = interpolateTemplate(
        tpl?.body_template || 'Your verification code is {{otp_code}}. Valid for {{expiry_minutes}} minutes.',
        {
          company_name: biz?.company_name || 'Company',
          quotation_number: (qv as { quotations?: { quotation_number?: string } })?.quotations?.quotation_number || '',
          otp_code: otpCode,
          expiry_minutes: String(expiryMinutes),
        },
      );

      await admin.from('notification_outbox').insert({
        idempotency_key: `otp:${challenge.id}`,
        event_type: 'quotation_otp_customer',
        audience: 'customer',
        recipient_phone: customer.phone_primary,
        recipient_name: customer.full_name,
        message_body: msgBody,
        related_entity_type: 'otp_verifications',
        related_entity_id: challenge.id,
      });

      const maskedPhone = customer.phone_primary.replace(/.(?=.{4})/g, '*');
      return jsonResponse({
        challengeId: challenge.id,
        expiresAt: challenge.expires_at,
        maskedPhone,
      });
    }

    if (action === 'verify') {
      if (!challengeId || !code) {
        return jsonResponse({ error: 'Challenge ID and OTP code are required.' }, 400);
      }

      const { data: challenge } = await admin
        .from('otp_verifications')
        .select('*')
        .eq('id', challengeId)
        .eq('secure_token_id', tokenRow.id)
        .maybeSingle();

      if (!challenge) {
        return jsonResponse({ error: 'OTP challenge not found.' }, 404);
      }
      if (challenge.verified_at) {
        return jsonResponse({ error: 'This OTP has already been used.' }, 400);
      }
      if (new Date(challenge.expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: 'This OTP has expired. Request a new code.' }, 400);
      }
      if (challenge.attempts >= challenge.max_attempts) {
        return jsonResponse({ error: 'Maximum verification attempts exceeded. Request a new code.' }, 429);
      }

      const candidateHash = await sha256Hex(String(code).trim());
      if (candidateHash !== challenge.otp_hash) {
        await admin
          .from('otp_verifications')
          .update({ attempts: challenge.attempts + 1 })
          .eq('id', challenge.id);
        return jsonResponse({ error: 'Incorrect OTP code.' }, 401);
      }

      const verifiedAt = new Date().toISOString();
      await admin
        .from('otp_verifications')
        .update({ verified_at: verifiedAt })
        .eq('id', challenge.id);

      return jsonResponse({ verified: true, otpVerificationId: challenge.id, verifiedAt });
    }

    return jsonResponse({ error: 'Unsupported OTP action.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'OTP service error' },
      500,
    );
  }
});
