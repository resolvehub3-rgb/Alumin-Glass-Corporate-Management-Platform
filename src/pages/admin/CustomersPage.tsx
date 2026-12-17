import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';
import type { Customer, CustomerType } from '../../types/database';

export function CustomersPage() {
  const { hasPermission, profile } = useAuth();
  const { showToast } = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [historyData, setHistoryData] = useState<{
    enquiries: Array<{ id: string; service_required: string; status: string; created_at: string }>;
    visits: Array<{ id: string; reference_code: string; status: string; preferred_date: string }>;
    quotations: Array<{ id: string; quotation_number: string; status: string; created_at: string }>;
    projects: Array<{ id: string; project_number: string; project_name: string; status: string }>;
  } | null>(null);

  // Form state
  const [fullName, setFullName] = useState('');
  const [phonePrimary, setPhonePrimary] = useState('');
  const [phoneAlt, setPhoneAlt] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('individual');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .order('registered_at', { ascending: false });
    if (error) showToast(error.message, 'error');
    setCustomers((data as Customer[]) || []);
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setPhonePrimary('');
    setPhoneAlt('');
    setEmail('');
    setAddress('');
    setCustomerType('individual');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setFullName(c.full_name);
    setPhonePrimary(c.phone_primary);
    setPhoneAlt(c.phone_alternative || '');
    setEmail(c.email || '');
    setAddress(c.address || '');
    setCustomerType(c.customer_type);
    setNotes(c.internal_notes || '');
    setModalOpen(true);
  };

  const openHistory = async (c: Customer) => {
    setHistoryCustomer(c);
    if (!supabase) return;
    const [eRes, vRes, qRes, pRes] = await Promise.all([
      supabase.from('enquiries').select('id, service_required, status, created_at').eq('customer_id', c.id),
      supabase.from('site_visit_requests').select('id, reference_code, status, preferred_date').eq('customer_id', c.id),
      supabase.from('quotations').select('id, quotation_number, status, created_at').eq('customer_id', c.id),
      supabase.from('projects').select('id, project_number, project_name, status').eq('customer_id', c.id),
    ]);
    setHistoryData({
      enquiries: eRes.data || [],
      visits: vRes.data || [],
      quotations: qRes.data || [],
      projects: pRes.data || [],
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !fullName.trim() || !phonePrimary.trim()) return;
    setSaving(true);
    try {
      // Duplicate detection on new customer
      if (!editing) {
        const norm = phonePrimary.replace(/[^0-9+]/g, '');
        const { data: dup } = await supabase
          .from('customers')
          .select('id, full_name')
          .eq('phone_normalized', norm)
          .maybeSingle();
        if (dup) {
          showToast(`A customer with this phone number already exists: ${dup.full_name}`, 'error');
          setSaving(false);
          return;
        }
      }

      const payload = {
        full_name: fullName.trim(),
        phone_primary: phonePrimary.trim(),
        phone_alternative: phoneAlt.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        customer_type: customerType,
        internal_notes: notes.trim() || null,
        updated_by: profile?.id || null,
      };

      if (editing) {
        const { error } = await supabase.from('customers').update(payload).eq('id', editing.id);
        if (error) throw error;
        showToast('Customer profile updated.', 'success');
      } else {
        const { error } = await supabase
          .from('customers')
          .insert({ ...payload, created_by: profile?.id || null });
        if (error) throw error;
        showToast('Customer registered.', 'success');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save customer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Customer CRM"
      actions={
        hasPermission('customer.create') && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={customers}
        loading={loading}
        rowKey={(c) => c.id}
        searchPlaceholder="Search customers by name, phone, or email..."
        searchFilter={(c, q) =>
          c.full_name.toLowerCase().includes(q) ||
          c.phone_primary.toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q)
        }
        emptyTitle="No customers yet"
        emptyDescription="Customer records are created automatically from website enquiries/site visits or added manually here."
        columns={[
          {
            key: 'name',
            header: 'Customer',
            sortValue: (c) => c.full_name,
            render: (c) => (
              <div>
                <p className="font-semibold text-[#1E293B]">{c.full_name}</p>
                <p className="text-xs text-[#64748B] capitalize">{c.customer_type}</p>
              </div>
            ),
          },
          {
            key: 'phone',
            header: 'Telephone',
            render: (c) => <span className="tabular-nums">{c.phone_primary}</span>,
          },
          {
            key: 'email',
            header: 'Email',
            render: (c) => <span className="text-[#64748B]">{c.email || '—'}</span>,
          },
          {
            key: 'registered',
            header: 'Registered',
            sortValue: (c) => c.registered_at,
            render: (c) => (
              <span className="text-xs text-[#64748B] tabular-nums">
                {formatBusinessDateTime(c.registered_at, 'Africa/Accra', false)}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (c) => (
              <div className="inline-flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openHistory(c)}>
                  History
                </Button>
                {hasPermission('customer.edit') && (
                  <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                    Edit
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'Register Customer'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Select
              label="Customer Type"
              value={customerType}
              onChange={(e) => setCustomerType(e.target.value as CustomerType)}
            >
              <option value="individual">Individual</option>
              <option value="company">Company</option>
              <option value="contractor">Contractor</option>
              <option value="institution">Institution</option>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Main Phone Number"
              required
              value={phonePrimary}
              onChange={(e) => setPhonePrimary(e.target.value)}
            />
            <Input
              label="Alternative Phone"
              value={phoneAlt}
              onChange={(e) => setPhoneAlt(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <Textarea label="Internal Notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={historyCustomer ? `Customer History: ${historyCustomer.full_name}` : ''}
        subtitle={historyCustomer?.phone_primary}
      >
        {historyData && (
          <div className="space-y-5 text-sm">
            <div>
              <h3 className="font-bold text-[#315B7D] mb-1">Enquiries ({historyData.enquiries.length})</h3>
              {historyData.enquiries.length === 0 ? (
                <p className="text-xs text-[#64748B]">None recorded.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {historyData.enquiries.map((e) => (
                    <li key={e.id}>
                      {e.service_required} — <span className="capitalize">{e.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-bold text-[#315B7D] mb-1">Site Visits ({historyData.visits.length})</h3>
              {historyData.visits.length === 0 ? (
                <p className="text-xs text-[#64748B]">None recorded.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {historyData.visits.map((v) => (
                    <li key={v.id}>
                      {v.reference_code} ({v.preferred_date}) — {v.status}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-bold text-[#315B7D] mb-1">Quotations ({historyData.quotations.length})</h3>
              {historyData.quotations.length === 0 ? (
                <p className="text-xs text-[#64748B]">None recorded.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {historyData.quotations.map((q) => (
                    <li key={q.id}>
                      {q.quotation_number} — {q.status}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="font-bold text-[#315B7D] mb-1">Projects ({historyData.projects.length})</h3>
              {historyData.projects.length === 0 ? (
                <p className="text-xs text-[#64748B]">None recorded.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {historyData.projects.map((p) => (
                    <li key={p.id}>
                      {p.project_number}: {p.project_name} — {p.status}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
