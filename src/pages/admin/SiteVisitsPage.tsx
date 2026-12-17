import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { invokeEdgeFunction, supabase } from '../../lib/supabase';
import { interpolateSmsTemplate } from '../../lib/workflows';
import type { Profile, SiteVisitRequest } from '../../types/database';

export function SiteVisitsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [requests, setRequests] = useState<SiteVisitRequest[]>([]);
  const [officers, setOfficers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SiteVisitRequest | null>(null);
  const [actionMode, setActionMode] = useState<'confirm' | 'reschedule' | 'reject' | 'cancel'>('confirm');

  const [confirmedDate, setConfirmedDate] = useState('');
  const [confirmedTime, setConfirmedTime] = useState('');
  const [locationDetails, setLocationDetails] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [internalInstructions, setInternalInstructions] = useState('');
  const [customerInstructions, setCustomerInstructions] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [reqRes, offRes] = await Promise.all([
      supabase
        .from('site_visit_requests')
        .select('*, customers(id, full_name, phone_primary), site_visit_appointments(*, officer:profiles!site_visit_appointments_assigned_officer_id_fkey(full_name))')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, role').eq('is_active', true),
    ]);
    setRequests((reqRes.data as SiteVisitRequest[]) || []);
    setOfficers((offRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return;
    const ch = supabase
      .channel('site-visits-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_visit_requests' }, load)
      .subscribe();
    return () => {
      supabase?.removeChannel(ch);
    };
  }, [load]);

  const openManage = (req: SiteVisitRequest, mode: typeof actionMode) => {
    setActive(req);
    setActionMode(mode);
    const appt = req.site_visit_appointments?.[0];
    setConfirmedDate(appt?.confirmed_date || req.preferred_date);
    setConfirmedTime(appt?.confirmed_time || req.preferred_time);
    setLocationDetails(appt?.location_details || req.project_location);
    setOfficerId(appt?.assigned_officer_id || '');
    setInternalInstructions(appt?.internal_instructions || '');
    setCustomerInstructions(appt?.customer_instructions || '');
    setReason('');
  };

  const enqueueCustomerSms = async (
    req: SiteVisitRequest,
    templateKey: string,
    vars: Record<string, string>,
  ) => {
    if (!supabase || !req.customers?.phone_primary) return;
    const { data: tpl } = await supabase
      .from('notification_templates')
      .select('body_template')
      .eq('template_key', templateKey)
      .maybeSingle();

    const body = interpolateSmsTemplate(
      tpl?.body_template || 'Site visit update for {{customer_name}}: {{confirmed_date}} {{confirmed_time}}.',
      {
        customer_name: req.customers.full_name,
        company_name: settings?.company_name?.trim() || 'Our Company',
        reference_code: req.reference_code,
        ...vars,
      },
    );

    const { data: outbox } = await supabase
      .from('notification_outbox')
      .insert({
        idempotency_key: `${templateKey}:${req.id}:${Date.now()}`,
        event_type: templateKey,
        audience: 'customer',
        recipient_phone: req.customers.phone_primary,
        recipient_name: req.customers.full_name,
        message_body: body,
        related_entity_type: 'site_visit_requests',
        related_entity_id: req.id,
        created_by: profile?.id || null,
      })
      .select('id')
      .single();

    if (outbox?.id) {
      invokeEdgeFunction('sms-dispatcher', { outboxId: outbox.id }).catch(() => {
        // Queued safely in outbox if SasuSync credentials aren't configured yet
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !active) return;
    setSaving(true);
    try {
      if (actionMode === 'confirm' || actionMode === 'reschedule') {
        const nextStatus = actionMode === 'confirm' ? 'confirmed' : 'rescheduled';
        const { error: reqErr } = await supabase
          .from('site_visit_requests')
          .update({ status: nextStatus, updated_at: new Date().toISOString() })
          .eq('id', active.id);
        if (reqErr) throw reqErr;

        const { error: apptErr } = await supabase.from('site_visit_appointments').upsert(
          {
            request_id: active.id,
            confirmed_date: confirmedDate,
            confirmed_time: confirmedTime,
            location_details: locationDetails.trim(),
            assigned_officer_id: officerId || null,
            internal_instructions: internalInstructions.trim() || null,
            customer_instructions: customerInstructions.trim() || null,
            confirmed_by: profile?.id || null,
          },
          { onConflict: 'request_id' },
        );
        if (apptErr) throw apptErr;

        await supabase.from('site_visit_history').insert({
          request_id: active.id,
          actor_id: profile?.id || null,
          previous_status: active.status,
          new_status: nextStatus,
          scheduled_date: confirmedDate,
          scheduled_time: confirmedTime,
          notes: customerInstructions.trim() || null,
        });

        await enqueueCustomerSms(
          active,
          actionMode === 'confirm'
            ? 'site_visit_confirmed_customer'
            : 'site_visit_rescheduled_customer',
          {
            confirmed_date: confirmedDate,
            confirmed_time: confirmedTime,
            location: locationDetails.trim(),
            instructions: customerInstructions.trim(),
          },
        );
        showToast(`Site visit ${nextStatus} and customer SMS queued.`, 'success');
      } else {
        if (!reason.trim()) {
          showToast('Please provide a reason.', 'error');
          setSaving(false);
          return;
        }
        const nextStatus = actionMode === 'reject' ? 'rejected' : 'cancelled';
        const { error } = await supabase
          .from('site_visit_requests')
          .update({
            status: nextStatus,
            rejection_reason: actionMode === 'reject' ? reason.trim() : active.rejection_reason,
            cancellation_reason: actionMode === 'cancel' ? reason.trim() : active.cancellation_reason,
          })
          .eq('id', active.id);
        if (error) throw error;

        await supabase.from('site_visit_history').insert({
          request_id: active.id,
          actor_id: profile?.id || null,
          previous_status: active.status,
          new_status: nextStatus,
          notes: reason.trim(),
        });

        await enqueueCustomerSms(active, 'site_visit_cancelled_customer', {
          reason: reason.trim(),
        });
        showToast(`Site visit ${nextStatus}.`, 'success');
      }

      setActive(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="Site Visits & Appointments">
      <DataTable
        rows={requests}
        loading={loading}
        rowKey={(r) => r.id}
        searchPlaceholder="Search site visits by reference, customer, or location..."
        searchFilter={(r, q) =>
          r.reference_code.toLowerCase().includes(q) ||
          (r.customers?.full_name || '').toLowerCase().includes(q) ||
          r.project_location.toLowerCase().includes(q)
        }
        emptyTitle="No site visit requests yet"
        emptyDescription="Customer requests from the Request a Site Visit page will appear here with Pending Review status."
        columns={[
          {
            key: 'ref',
            header: 'Reference',
            render: (r) => (
              <div>
                <p className="font-mono text-xs font-bold text-[#315B7D]">{r.reference_code}</p>
                <p className="text-xs text-[#64748B]">{r.service_required}</p>
              </div>
            ),
          },
          {
            key: 'customer',
            header: 'Customer',
            render: (r) => (
              <div>
                <p className="font-semibold">{r.customers?.full_name || '—'}</p>
                <p className="text-xs text-[#64748B]">{r.project_location}</p>
              </div>
            ),
          },
          {
            key: 'schedule',
            header: 'Requested / Confirmed',
            render: (r) => {
              const appt = r.site_visit_appointments?.[0];
              return (
                <div className="text-xs tabular-nums">
                  <p className="font-medium">
                    {appt ? `${appt.confirmed_date} · ${appt.confirmed_time}` : `${r.preferred_date} · ${r.preferred_time}`}
                  </p>
                  {appt?.officer?.full_name && (
                    <p className="text-[#64748B]">Officer: {appt.officer.full_name}</p>
                  )}
                </div>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => <StatusLabel status={r.status} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (r) => (
              <div className="inline-flex flex-wrap justify-end gap-1.5">
                {hasPermission('site_visit.confirm') && r.status === 'pending_review' && (
                  <Button size="sm" onClick={() => openManage(r, 'confirm')}>
                    Confirm
                  </Button>
                )}
                {hasPermission('site_visit.reschedule') && ['pending_review', 'confirmed'].includes(r.status) && (
                  <Button variant="outline" size="sm" onClick={() => openManage(r, 'reschedule')}>
                    Reschedule
                  </Button>
                )}
                {hasPermission('site_visit.reject_cancel') && ['pending_review', 'confirmed', 'rescheduled'].includes(r.status) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openManage(r, r.status === 'pending_review' ? 'reject' : 'cancel')}
                  >
                    {r.status === 'pending_review' ? 'Reject' : 'Cancel'}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={
          actionMode === 'confirm'
            ? 'Confirm Site Visit Appointment'
            : actionMode === 'reschedule'
              ? 'Reschedule Site Visit'
              : actionMode === 'reject'
                ? 'Reject Site Visit Request'
                : 'Cancel Site Visit'
        }
        subtitle={active ? `${active.reference_code} · ${active.customers?.full_name}` : ''}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {actionMode === 'confirm' || actionMode === 'reschedule' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Confirmed Date"
                  type="date"
                  required
                  value={confirmedDate}
                  onChange={(e) => setConfirmedDate(e.target.value)}
                />
                <Input
                  label="Confirmed Time"
                  required
                  value={confirmedTime}
                  onChange={(e) => setConfirmedTime(e.target.value)}
                />
              </div>
              <Input
                label="Confirmed Location"
                required
                value={locationDetails}
                onChange={(e) => setLocationDetails(e.target.value)}
              />
              {hasPermission('site_visit.assign_officer') && (
                <Select
                  label="Assign Inspection Officer"
                  value={officerId}
                  onChange={(e) => setOfficerId(e.target.value)}
                >
                  <option value="">Select authorized portal officer...</option>
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.full_name} ({o.role === 'owner' ? 'Owner' : 'Senior Employee'})
                    </option>
                  ))}
                </Select>
              )}
              <Textarea
                label="Customer Instructions (included in SMS)"
                rows={2}
                value={customerInstructions}
                onChange={(e) => setCustomerInstructions(e.target.value)}
              />
              <Textarea
                label="Internal Instructions (staff only)"
                rows={2}
                value={internalInstructions}
                onChange={(e) => setInternalInstructions(e.target.value)}
              />
            </>
          ) : (
            <Textarea
              label="Reason (recorded in history and customer SMS)"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActive(null)}>
              Close
            </Button>
            <Button
              type="submit"
              variant={actionMode === 'reject' || actionMode === 'cancel' ? 'danger' : 'primary'}
              loading={saving}
            >
              Confirm Action &amp; Queue SMS
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
