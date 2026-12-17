import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { interpolateTemplate, normalizePhone } from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = await req.json();
    const {
      requestType,
      fullName,
      phone,
      email,
      serviceRequired,
      serviceId,
      projectLocation,
      preferredDate,
      preferredTime,
      description,
      honeypot,
      source = 'website',
    } = body;

    // Anti-spam honeypot check
    if (honeypot && String(honeypot).trim().length > 0) {
      return jsonResponse({ error: 'Request rejected by spam protection' }, 400);
    }

    if (!fullName?.trim() || !phone?.trim() || !serviceRequired?.trim() || !description?.trim()) {
      return jsonResponse({ error: 'Please complete all required fields.' }, 400);
    }

    if (requestType === 'site_visit') {
      if (!projectLocation?.trim() || !preferredDate || !preferredTime?.trim()) {
        return jsonResponse(
          { error: 'Location, preferred date, and preferred time are required for site visits.' },
          400,
        );
      }
    }

    const admin = getSupabaseAdmin();
    const normalized = normalizePhone(phone);
    if (normalized.length < 7) {
      return jsonResponse({ error: 'Please provide a valid telephone number.' }, 400);
    }

    // Rate-limit recent submissions by phone within 2 minutes
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recentCustomer } = await admin
      .from('customers')
      .select('id')
      .eq('phone_normalized', normalized)
      .maybeSingle();

    let customerId = recentCustomer?.id;
    if (customerId) {
      const tableCheck = requestType === 'site_visit' ? 'site_visit_requests' : 'enquiries';
      const { count } = await admin
        .from(tableCheck)
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', customerId)
        .gte('created_at', twoMinutesAgo);
      if ((count ?? 0) > 0) {
        return jsonResponse(
          { error: 'A similar request was recently received. Please wait a moment before submitting again.' },
          429,
        );
      }
    } else {
      const { data: createdCustomer, error: custErr } = await admin
        .from('customers')
        .insert({
          full_name: fullName.trim(),
          phone_primary: phone.trim(),
          email: email?.trim() || null,
          address: projectLocation?.trim() || null,
          customer_type: 'individual',
        })
        .select('id')
        .single();
      if (custErr) throw custErr;
      customerId = createdCustomer.id;
    }

    const { data: biz } = await admin
      .from('business_settings')
      .select('company_name')
      .eq('id', 1)
      .maybeSingle();
    const { data: notifCfg } = await admin
      .from('notification_settings')
      .select('admin_alert_phone, enable_site_visit_sms')
      .eq('id', 1)
      .maybeSingle();
    const companyName = biz?.company_name?.trim() || 'Our Company';

    if (requestType === 'site_visit') {
      const refCode = `SV-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 5)
        .toUpperCase()}`;

      const { data: visit, error: visitErr } = await admin
        .from('site_visit_requests')
        .insert({
          reference_code: refCode,
          customer_id: customerId,
          service_id: serviceId || null,
          service_required: serviceRequired.trim(),
          project_location: projectLocation.trim(),
          preferred_date: preferredDate,
          preferred_time: preferredTime.trim(),
          project_description: description.trim(),
          status: 'pending_review',
        })
        .select('id, reference_code, status')
        .single();
      if (visitErr) throw visitErr;

      await admin.from('site_visit_history').insert({
        request_id: visit.id,
        new_status: 'pending_review',
        scheduled_date: preferredDate,
        scheduled_time: preferredTime.trim(),
        notes: 'Submitted via public Request a Site Visit form (awaiting admin review)',
      });

      // Enqueue SasuSync notifications
      if (notifCfg?.enable_site_visit_sms !== false) {
        const { data: templates } = await admin
          .from('notification_templates')
          .select('template_key, body_template')
          .in('template_key', ['site_visit_received_customer', 'site_visit_received_admin'])
          .eq('is_active', true);

        const tplMap = new Map((templates || []).map((t) => [t.template_key, t.body_template]));

        if (tplMap.has('site_visit_received_customer')) {
          await admin.from('notification_outbox').insert({
            idempotency_key: `sv_recv_cust:${visit.id}`,
            event_type: 'site_visit_received_customer',
            audience: 'customer',
            recipient_phone: phone.trim(),
            recipient_name: fullName.trim(),
            message_body: interpolateTemplate(tplMap.get('site_visit_received_customer')!, {
              customer_name: fullName.trim(),
              company_name: companyName,
              reference_code: refCode,
              preferred_date: preferredDate,
              preferred_time: preferredTime.trim(),
            }),
            related_entity_type: 'site_visit_requests',
            related_entity_id: visit.id,
          });
        }

        if (notifCfg?.admin_alert_phone && tplMap.has('site_visit_received_admin')) {
          await admin.from('notification_outbox').insert({
            idempotency_key: `sv_recv_admin:${visit.id}`,
            event_type: 'site_visit_received_admin',
            audience: 'admin',
            recipient_phone: notifCfg.admin_alert_phone,
            recipient_name: 'Administrator',
            message_body: interpolateTemplate(tplMap.get('site_visit_received_admin')!, {
              reference_code: refCode,
              customer_name: fullName.trim(),
              customer_phone: phone.trim(),
              location: projectLocation.trim(),
              preferred_date: preferredDate,
              preferred_time: preferredTime.trim(),
            }),
            related_entity_type: 'site_visit_requests',
            related_entity_id: visit.id,
          });
        }
      }

      return jsonResponse({
        success: true,
        referenceCode: visit.reference_code,
        status: visit.status,
        message: 'Site visit request submitted and pending review.',
      });
    }

    // Default: Public Enquiry
    const { data: enquiry, error: enqErr } = await admin
      .from('enquiries')
      .insert({
        customer_id: customerId,
        service_id: serviceId || null,
        service_required: serviceRequired.trim(),
        description: description.trim(),
        project_location: projectLocation?.trim() || null,
        source,
        status: 'new',
      })
      .select('id, status')
      .single();
    if (enqErr) throw enqErr;

    await admin.from('enquiry_activity').insert({
      enquiry_id: enquiry.id,
      activity_type: 'created',
      summary: 'Enquiry submitted via public website',
    });

    return jsonResponse({
      success: true,
      enquiryId: enquiry.id,
      status: enquiry.status,
      message: 'Enquiry submitted successfully.',
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Failed to process request' },
      500,
    );
  }
});
