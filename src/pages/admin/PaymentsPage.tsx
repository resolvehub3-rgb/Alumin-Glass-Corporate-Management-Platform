import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Download, Plus, ShieldAlert } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../lib/calculations';
import { generateReceiptPdf } from '../../lib/pdf';
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';
import type { Customer } from '../../types/database';

interface PaymentRow {
  id: string;
  customer_id: string;
  quotation_id: string | null;
  project_id: string | null;
  payment_type: 'deposit' | 'partial' | 'final' | 'other';
  channel: 'direct' | 'online';
  method: string;
  amount: number;
  currency: string;
  reference_number: string | null;
  payment_date: string;
  status: 'pending' | 'verified' | 'failed' | 'reversed';
  customers?: { full_name: string; phone_primary: string };
  quotations?: { quotation_number: string } | null;
  projects?: { project_number: string; project_name: string } | null;
  payment_receipts?: Array<{ receipt_number: string }>;
}

export function PaymentsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotations, setQuotations] = useState<Array<{ id: string; customer_id: string; quotation_number: string }>>([]);
  const [projects, setProjects] = useState<Array<{ id: string; customer_id: string; project_number: string; project_name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [recordOpen, setRecordOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [quotationId, setQuotationId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [paymentType, setPaymentType] = useState<'deposit' | 'partial' | 'final' | 'other'>('deposit');
  const [method, setMethod] = useState<'cash' | 'bank_transfer' | 'cheque' | 'other'>('bank_transfer');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const currency = settings?.currency_code || 'GHS';

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [pRes, cRes, qRes, prRes] = await Promise.all([
      supabase
        .from('payments')
        .select(
          '*, customers(full_name, phone_primary), quotations(quotation_number), projects(project_number, project_name), payment_receipts(receipt_number)',
        )
        .order('payment_date', { ascending: false }),
      supabase.from('customers').select('id, full_name, phone_primary').order('full_name'),
      supabase.from('quotations').select('id, customer_id, quotation_number'),
      supabase.from('projects').select('id, customer_id, project_number, project_name'),
    ]);
    setPayments((pRes.data as PaymentRow[]) || []);
    setCustomers((cRes.data as Customer[]) || []);
    setQuotations(qRes.data || []);
    setProjects(prRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRecordDirectPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !customerId || !amount || Number(amount) <= 0) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('payments').insert({
        customer_id: customerId,
        quotation_id: quotationId || null,
        project_id: projectId || null,
        payment_type: paymentType,
        channel: 'direct',
        method,
        amount: Number(amount),
        currency,
        reference_number: reference.trim() || null,
        status: 'pending',
        notes: notes.trim() || null,
        recorded_by: profile?.id || null,
      });
      if (error) throw error;
      showToast('Direct payment recorded as Pending Verification.', 'success');
      setRecordOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not record payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyDirectPayment = async (p: PaymentRow) => {
    if (!supabase || !profile) return;
    try {
      const { error: verErr } = await supabase.from('payment_verifications').insert({
        payment_id: p.id,
        verification_source: 'staff_direct',
        verified_by: profile.id,
        verification_notes: 'Verified by authorized portal staff',
      });
      if (verErr) throw verErr;

      const { error: updErr } = await supabase
        .from('payments')
        .update({ status: 'verified' })
        .eq('id', p.id);
      if (updErr) throw updErr;

      const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;
      await supabase.from('payment_receipts').insert({
        payment_id: p.id,
        receipt_number: receiptNo,
        issued_by: profile.id,
      });

      if (p.quotation_id || p.project_id) {
        await supabase.from('payment_allocations').insert({
          payment_id: p.id,
          quotation_id: p.quotation_id,
          project_id: p.project_id,
          allocated_amount: p.amount,
        });
      }

      showToast(`Payment verified and receipt ${receiptNo} generated.`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  return (
    <AdminLayout
      title="Payments & Verification"
      actions={
        hasPermission('payment.record_direct') && (
          <Button size="sm" onClick={() => setRecordOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Record Direct Payment</span>
          </Button>
        )
      }
    >
      <div className="space-y-6">
        <div className="border border-slate-200 bg-white rounded-lg p-4 flex items-start gap-3 text-xs text-[#64748B]">
          <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#1E293B]">Online Payment Gateway Status: Not Configured.</strong>{' '}
            The online provider adapter (<code className="text-[11px]">supabase/functions/payment-verify</code>) is prepared for Mobile Money and bank cards but remains disabled until a live gateway is selected and server-verified. Direct payments require authorized staff verification before receipt issuance.
          </div>
        </div>

        <DataTable
          rows={payments}
          loading={loading}
          rowKey={(p) => p.id}
          searchPlaceholder="Search payments by customer, reference, or receipt..."
          searchFilter={(p, q) =>
            (p.customers?.full_name || '').toLowerCase().includes(q) ||
            (p.reference_number || '').toLowerCase().includes(q)
          }
          emptyTitle="No payment records yet"
          emptyDescription="Record customer deposits, partial payments, and final balances here."
          columns={[
            {
              key: 'customer',
              header: 'Customer',
              render: (p) => (
                <div>
                  <p className="font-semibold">{p.customers?.full_name || '—'}</p>
                  <p className="text-xs text-[#64748B] capitalize">
                    {p.payment_type} · {p.method.replace('_', ' ')}
                  </p>
                </div>
              ),
            },
            {
              key: 'target',
              header: 'Linked Record',
              render: (p) => (
                <span className="text-xs text-[#64748B]">
                  {p.projects?.project_number || p.quotations?.quotation_number || 'Unlinked'}
                </span>
              ),
            },
            {
              key: 'amount',
              header: 'Amount',
              align: 'right',
              render: (p) => (
                <span className="font-semibold tabular-nums">
                  {formatCurrency(p.amount, p.currency)}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: (p) => <StatusLabel status={p.status} />,
            },
            {
              key: 'date',
              header: 'Date',
              render: (p) => (
                <span className="text-xs text-[#64748B] tabular-nums">
                  {formatBusinessDateTime(p.payment_date, 'Africa/Accra', false)}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (p) => (
                <div className="inline-flex gap-2">
                  {hasPermission('payment.verify_direct') && p.status === 'pending' && p.channel === 'direct' && (
                    <Button variant="secondary" size="sm" onClick={() => handleVerifyDirectPayment(p)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify</span>
                    </Button>
                  )}
                  {p.status === 'verified' && p.payment_receipts?.[0] && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        generateReceiptPdf({
                          companyName: settings?.company_name?.trim() || 'Company Receipt',
                          companyAddress: settings?.physical_address || '',
                          companyPhone: settings?.primary_phone || '',
                          receiptNumber: p.payment_receipts![0].receipt_number,
                          paymentDate: formatBusinessDateTime(p.payment_date, 'Africa/Accra', false),
                          customerName: p.customers?.full_name || '',
                          projectOrQuotation:
                            p.projects?.project_number || p.quotations?.quotation_number || 'General Account',
                          method: p.method,
                          referenceNumber: p.reference_number || '',
                          amount: p.amount,
                          currencyCode: p.currency,
                        })
                      }
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="Record Direct Payment">
        <form onSubmit={handleRecordDirectPayment} className="space-y-4">
          <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Select customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Quotation (Optional)" value={quotationId} onChange={(e) => setQuotationId(e.target.value)}>
              <option value="">None</option>
              {quotations
                .filter((q) => !customerId || q.customer_id === customerId)
                .map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quotation_number}
                  </option>
                ))}
            </Select>
            <Select label="Project (Optional)" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">None</option>
              {projects
                .filter((pr) => !customerId || pr.customer_id === customerId)
                .map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.project_number} — {pr.project_name}
                  </option>
                ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Payment Type"
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value as typeof paymentType)}
            >
              <option value="deposit">Deposit</option>
              <option value="partial">Partial Payment</option>
              <option value="final">Final Balance</option>
              <option value="other">Other</option>
            </Select>
            <Select
              label="Method"
              value={method}
              onChange={(e) => setMethod(e.target.value as typeof method)}
            >
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other Approved</option>
            </Select>
            <Input
              label={`Amount (${currency})`}
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <Input label="Bank / Receipt Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Textarea label="Verification Notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRecordOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save as Pending Verification
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
