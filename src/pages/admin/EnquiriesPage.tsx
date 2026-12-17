import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';
import type { Customer, Enquiry, EnquirySource, EnquiryStatus, Profile } from '../../types/database';

export function EnquiriesPage() {
  const { hasPermission, profile } = useAuth();
  const { showToast } = useToast();

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [seniorStaff, setSeniorStaff] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Enquiry | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [serviceRequired, setServiceRequired] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [source, setSource] = useState<EnquirySource>('telephone');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Convert to site visit modal
  const [convertTarget, setConvertTarget] = useState<Enquiry | null>(null);
  const [svDate, setSvDate] = useState('');
  const [svTime, setSvTime] = useState('Morning (8:00 AM - 11:00 AM)');
  const [svLocation, setSvLocation] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [enqRes, custRes, profRes] = await Promise.all([
      supabase
        .from('enquiries')
        .select('*, customers(id, full_name, phone_primary), assigned_profile:profiles!enquiries_assigned_to_fkey(full_name)')
        .order('created_at', { ascending: false }),
      supabase.from('customers').select('id, full_name, phone_primary').order('full_name'),
      supabase.from('profiles').select('id, full_name, role').eq('is_active', true),
    ]);
    setEnquiries((enqRes.data as Enquiry[]) || []);
    setCustomers((custRes.data as Customer[]) || []);
    setSeniorStaff((profRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return;
    const ch = supabase
      .channel('enquiries-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, load)
      .subscribe();
    return () => {
      supabase?.removeChannel(ch);
    };
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !customerId || !serviceRequired.trim() || !description.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('enquiries').insert({
        customer_id: customerId,
        service_required: serviceRequired.trim(),
        project_location: projectLocation.trim() || null,
        source,
        description: description.trim(),
        status: 'new',
        created_by: profile?.id || null,
      });
      if (error) throw error;
      showToast('Enquiry recorded.', 'success');
      setCreateOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create enquiry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !selected) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('enquiries')
        .update({
          status: selected.status,
          assigned_to: selected.assigned_to || null,
          followup_date: selected.followup_date || null,
          internal_notes: selected.internal_notes || null,
        })
        .eq('id', selected.id);
      if (error) throw error;
      showToast('Enquiry updated.', 'success');
      setSelected(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertSiteVisit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !convertTarget || !svDate || !svLocation.trim()) return;
    setSaving(true);
    try {
      const refCode = `SV-${Date.now().toString(36).toUpperCase()}`;
      const { error: svErr } = await supabase.from('site_visit_requests').insert({
        reference_code: refCode,
        customer_id: convertTarget.customer_id,
        enquiry_id: convertTarget.id,
        service_required: convertTarget.service_required,
        project_location: svLocation.trim(),
        preferred_date: svDate,
        preferred_time: svTime,
        project_description: convertTarget.description,
        status: 'pending_review',
      });
      if (svErr) throw svErr;

      await supabase
        .from('enquiries')
        .update({ status: 'site_visit_requested' })
        .eq('id', convertTarget.id);

      showToast(`Converted to site visit request ${refCode}.`, 'success');
      setConvertTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Conversion failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Enquiries"
      actions={
        hasPermission('enquiry.create') && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Record Enquiry</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={enquiries}
        loading={loading}
        rowKey={(e) => e.id}
        searchPlaceholder="Search enquiries by customer, service, or source..."
        searchFilter={(e, q) =>
          (e.customers?.full_name || '').toLowerCase().includes(q) ||
          e.service_required.toLowerCase().includes(q) ||
          e.source.toLowerCase().includes(q)
        }
        emptyTitle="No enquiries yet"
        emptyDescription="Website enquiries arrive automatically; telephone, WhatsApp, and walk-in enquiries can be logged here."
        columns={[
          {
            key: 'customer',
            header: 'Customer',
            render: (e) => (
              <div>
                <p className="font-semibold text-[#1E293B]">{e.customers?.full_name || '—'}</p>
                <p className="text-xs text-[#64748B] tabular-nums">{e.customers?.phone_primary}</p>
              </div>
            ),
          },
          {
            key: 'service',
            header: 'Service Required',
            render: (e) => (
              <div>
                <p className="font-medium">{e.service_required}</p>
                <p className="text-xs text-[#64748B] capitalize">{e.source.replace('_', ' ')}</p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (e) => <StatusLabel status={e.status} />,
          },
          {
            key: 'date',
            header: 'Received',
            sortValue: (e) => e.created_at,
            render: (e) => (
              <span className="text-xs text-[#64748B] tabular-nums">
                {formatBusinessDateTime(e.created_at)}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (e) => (
              <div className="inline-flex items-center gap-2">
                {hasPermission('enquiry.update') && (
                  <Button variant="outline" size="sm" onClick={() => setSelected(e)}>
                    Manage
                  </Button>
                )}
                {hasPermission('site_visit.view') && e.status !== 'site_visit_requested' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setConvertTarget(e);
                      setSvLocation(e.project_location || '');
                    }}
                  >
                    To Site Visit
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Record Manual Enquiry">
        <form onSubmit={handleCreate} className="space-y-4">
          <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Select customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.phone_primary})
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Enquiry Source"
              value={source}
              onChange={(e) => setSource(e.target.value as EnquirySource)}
            >
              <option value="telephone">Telephone</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="walk_in">Walk-in</option>
              <option value="social_media">Social Media</option>
              <option value="advertising">Advertising</option>
              <option value="referral">Referral</option>
              <option value="other">Other</option>
            </Select>
            <Input
              label="Project Location"
              value={projectLocation}
              onChange={(e) => setProjectLocation(e.target.value)}
            />
          </div>
          <Input
            label="Service Required"
            required
            value={serviceRequired}
            onChange={(e) => setServiceRequired(e.target.value)}
          />
          <Textarea
            label="Description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Enquiry
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Manage Enquiry">
        {selected && (
          <form onSubmit={handleUpdateEnquiry} className="space-y-4">
            <p className="text-sm text-[#64748B]">{selected.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Status"
                value={selected.status}
                onChange={(e) =>
                  setSelected({ ...selected, status: e.target.value as EnquiryStatus })
                }
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="followup_required">Follow-up Required</option>
                <option value="site_visit_requested">Site Visit Requested</option>
                <option value="converted">Converted</option>
                <option value="closed">Closed</option>
              </Select>
              {hasPermission('enquiry.assign') && (
                <Select
                  label="Assign To"
                  value={selected.assigned_to || ''}
                  onChange={(e) => setSelected({ ...selected, assigned_to: e.target.value || null })}
                >
                  <option value="">Unassigned</option>
                  {seniorStaff.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <Input
              label="Follow-up Date"
              type="date"
              value={selected.followup_date || ''}
              onChange={(e) => setSelected({ ...selected, followup_date: e.target.value || null })}
            />
            <Textarea
              label="Internal Notes"
              value={selected.internal_notes || ''}
              onChange={(e) => setSelected({ ...selected, internal_notes: e.target.value })}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Update Enquiry
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Enquiry to Site Visit Request"
      >
        <form onSubmit={handleConvertSiteVisit} className="space-y-4">
          <Input
            label="Site Location"
            required
            value={svLocation}
            onChange={(e) => setSvLocation(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Preferred Date"
              type="date"
              required
              value={svDate}
              onChange={(e) => setSvDate(e.target.value)}
            />
            <Input
              label="Preferred Time"
              required
              value={svTime}
              onChange={(e) => setSvTime(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Site Visit Request
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
