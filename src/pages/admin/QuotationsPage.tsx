import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Download, Link2, Plus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency, formatQuotationVersionLabel } from '../../lib/calculations';
import { generateQuotationPdf } from '../../lib/pdf';
import { invokeEdgeFunction, supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';

interface QuotationVersionRow {
  id: string;
  version_number: number;
  version_label: string;
  status: string;
  materials_subtotal: number;
  labour_cost: number;
  fabrication_cost: number;
  installation_cost: number;
  other_costs: number;
  other_costs_description: string | null;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  payment_terms: string;
  validity_date: string;
  terms_conditions: string;
  issued_at: string | null;
  quotation_items?: Array<{
    item_name: string;
    category_name: string;
    unit_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
}

interface QuotationRow {
  id: string;
  quotation_number: string;
  customer_id: string;
  project_title: string;
  project_description: string;
  current_version_number: number;
  status: string;
  created_at: string;
  customers?: { full_name: string; phone_primary: string; email: string | null; address: string | null };
  quotation_versions?: QuotationVersionRow[];
}

export function QuotationsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [quotations, setQuotations] = useState<QuotationRow[]>([]);
  const [approvedEstimates, setApprovedEstimates] = useState<
    Array<{
      id: string;
      estimate_id: string;
      version_number: number;
      materials_subtotal: number;
      labour_cost: number;
      fabrication_cost: number;
      installation_cost: number;
      other_costs: number;
      other_costs_description: string | null;
      discount_amount: number;
      tax_amount: number;
      grand_total: number;
      estimates: { customer_id: string; title: string; project_location: string | null; customers: { full_name: string } };
      estimate_items: Array<{
        material_name_snapshot: string;
        category_snapshot: string;
        unit_snapshot: string;
        quantity: number;
        unit_price: number;
        line_total: number;
      }>;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEstimateVersionId, setSelectedEstimateVersionId] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('50% deposit before fabrication, 50% upon installation completion.');
  const [validityDate, setValidityDate] = useState(
    new Date(Date.now() + 14 * 86400_000).toISOString().split('T')[0],
  );
  const [termsCond, setTermsCond] = useState('');
  const [saving, setSaving] = useState(false);

  const [issuedLinkUrl, setIssuedLinkUrl] = useState<string | null>(null);

  const currency = settings?.currency_code || 'GHS';

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [qRes, estRes] = await Promise.all([
      supabase
        .from('quotations')
        .select(
          '*, customers(full_name, phone_primary, email, address), quotation_versions(*, quotation_items(*))',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('estimate_versions')
        .select('*, estimates!inner(customer_id, title, project_location, customers!inner(full_name)), estimate_items(*)')
        .eq('status', 'approved'),
    ]);
    setQuotations((qRes.data as QuotationRow[]) || []);
    setApprovedEstimates((estRes.data as unknown as typeof approvedEstimates) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return;
    const ch = supabase
      .channel('quotations-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quotations' }, load)
      .subscribe();
    return () => {
      supabase?.removeChannel(ch);
    };
  }, [load]);

  const handleCreateQuotation = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !selectedEstimateVersionId || !projectDesc.trim()) return;
    const ev = approvedEstimates.find((x) => x.id === selectedEstimateVersionId);
    if (!ev) return;

    setSaving(true);
    try {
      const { data: qSet } = await supabase.from('quotation_settings').select('*').eq('id', 1).maybeSingle();
      const seq = qSet?.next_quotation_seq ?? 1;
      const prefix = qSet?.quotation_prefix || 'QT-';
      const quotationNumber = `${prefix}${String(seq).padStart(3, '0')}`;
      const versionLabel = formatQuotationVersionLabel(quotationNumber, 1);

      const { data: qRow, error: qErr } = await supabase
        .from('quotations')
        .insert({
          quotation_number: quotationNumber,
          customer_id: ev.estimates.customer_id,
          estimate_id: ev.estimate_id,
          project_title: ev.estimates.title,
          project_description: projectDesc.trim(),
          current_version_number: 1,
          status: 'under_review',
          created_by: profile?.id || null,
        })
        .select('id')
        .single();
      if (qErr) throw qErr;

      const { data: qvRow, error: qvErr } = await supabase
        .from('quotation_versions')
        .insert({
          quotation_id: qRow.id,
          estimate_version_id: ev.id,
          version_number: 1,
          version_label: versionLabel,
          status: 'under_review',
          materials_subtotal: ev.materials_subtotal,
          labour_cost: ev.labour_cost,
          fabrication_cost: ev.fabrication_cost,
          installation_cost: ev.installation_cost,
          other_costs: ev.other_costs,
          other_costs_description: ev.other_costs_description,
          discount_amount: ev.discount_amount,
          tax_amount: ev.tax_amount,
          total_amount: ev.grand_total,
          payment_terms: paymentTerms.trim(),
          validity_date: validityDate,
          terms_conditions: termsCond.trim(),
          created_by: profile?.id || null,
        })
        .select('id')
        .single();
      if (qvErr) throw qvErr;

      const items = ev.estimate_items.map((item, idx) => ({
        quotation_version_id: qvRow.id,
        item_name: item.material_name_snapshot,
        category_name: item.category_snapshot,
        unit_name: item.unit_snapshot,
        quantity: item.quantity,
        unit_price: item.unit_price,
        line_total: item.line_total,
        sort_order: idx,
      }));
      const { error: qiErr } = await supabase.from('quotation_items').insert(items);
      if (qiErr) throw qiErr;

      await supabase
        .from('quotation_settings')
        .update({ next_quotation_seq: seq + 1 })
        .eq('id', 1);

      showToast(`Quotation ${versionLabel} created for approval.`, 'success');
      setCreateOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create quotation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (q: QuotationRow, qv: QuotationVersionRow) => {
    if (!supabase || !profile) return;
    await supabase
      .from('quotation_versions')
      .update({ status: 'approved', approved_by: profile.id, approved_at: new Date().toISOString() })
      .eq('id', qv.id);
    await supabase.from('quotations').update({ status: 'approved' }).eq('id', q.id);
    await supabase.from('quotation_approvals').insert({
      quotation_version_id: qv.id,
      approver_id: profile.id,
      decision: 'approved',
    });
    showToast(`${qv.version_label} approved.`, 'success');
    load();
  };

  const handleIssueAndCreateLink = async (q: QuotationRow, qv: QuotationVersionRow) => {
    if (!supabase || !profile) return;
    try {
      const linkRes = await invokeEdgeFunction<{ secureUrl: string }>('admin-users', {
        action: 'issue_customer_link',
        payload: {
          tokenType: 'quotation',
          customerId: q.customer_id,
          quotationVersionId: qv.id,
          appBaseUrl: window.location.origin,
        },
      });

      const nowIso = new Date().toISOString();
      await supabase
        .from('quotation_versions')
        .update({ status: 'issued', issued_by: profile.id, issued_at: nowIso })
        .eq('id', qv.id);
      await supabase.from('quotations').update({ status: 'issued' }).eq('id', q.id);

      if (q.customers?.phone_primary) {
        await supabase.from('notification_outbox').insert({
          idempotency_key: `quot_issued:${qv.id}:${Date.now()}`,
          event_type: 'quotation_issued_customer',
          audience: 'customer',
          recipient_phone: q.customers.phone_primary,
          recipient_name: q.customers.full_name,
          message_body: `Dear ${q.customers.full_name}, ${
            settings?.company_name?.trim() || 'Our Company'
          } has issued quotation ${q.quotation_number} (${qv.version_label}). View securely: ${
            linkRes.secureUrl
          }`,
          related_entity_type: 'quotation_versions',
          related_entity_id: qv.id,
          created_by: profile.id,
        });
      }

      setIssuedLinkUrl(linkRes.secureUrl);
      showToast(`${qv.version_label} issued with secure customer link.`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to issue quotation.', 'error');
    }
  };

  const handleCreateNewVersion = async (q: QuotationRow, prevQv: QuotationVersionRow) => {
    if (!supabase || !profile) return;
    const nextNum = q.current_version_number + 1;
    const label = formatQuotationVersionLabel(q.quotation_number, nextNum);

    const { data: newQv, error } = await supabase
      .from('quotation_versions')
      .insert({
        quotation_id: q.id,
        estimate_version_id: null,
        version_number: nextNum,
        version_label: label,
        status: 'under_review',
        materials_subtotal: prevQv.materials_subtotal,
        labour_cost: prevQv.labour_cost,
        fabrication_cost: prevQv.fabrication_cost,
        installation_cost: prevQv.installation_cost,
        other_costs: prevQv.other_costs,
        other_costs_description: prevQv.other_costs_description,
        discount_amount: prevQv.discount_amount,
        tax_amount: prevQv.tax_amount,
        total_amount: prevQv.total_amount,
        payment_terms: prevQv.payment_terms,
        validity_date: prevQv.validity_date,
        terms_conditions: prevQv.terms_conditions,
        created_by: profile.id,
      })
      .select('id')
      .single();
    if (error) {
      showToast(error.message, 'error');
      return;
    }

    if (prevQv.quotation_items && prevQv.quotation_items.length > 0) {
      await supabase.from('quotation_items').insert(
        prevQv.quotation_items.map((i, idx) => ({
          quotation_version_id: newQv.id,
          item_name: i.item_name,
          category_name: i.category_name,
          unit_name: i.unit_name,
          quantity: i.quantity,
          unit_price: i.unit_price,
          line_total: i.line_total,
          sort_order: idx,
        })),
      );
    }

    await supabase
      .from('quotations')
      .update({ current_version_number: nextNum, status: 'under_review' })
      .eq('id', q.id);

    showToast(`Created ${label} while preserving previous versions.`, 'success');
    load();
  };

  const handleDownloadPdf = (q: QuotationRow, qv: QuotationVersionRow) => {
    generateQuotationPdf({
      companyName: settings?.company_name?.trim() || 'Company Quotation',
      companyAddress: settings?.physical_address || '',
      companyPhone: settings?.primary_phone || '',
      companyEmail: settings?.email || '',
      quotationNumber: q.quotation_number,
      versionLabel: qv.version_label,
      issuedDate: formatBusinessDateTime(qv.issued_at || q.created_at, 'Africa/Accra', false),
      validityDate: qv.validity_date,
      customerName: q.customers?.full_name || '',
      customerPhone: q.customers?.phone_primary || '',
      customerEmail: q.customers?.email,
      customerAddress: q.customers?.address,
      projectTitle: q.project_title,
      projectDescription: q.project_description,
      currencyCode: currency,
      items: qv.quotation_items || [],
      materialsSubtotal: qv.materials_subtotal,
      labourCost: qv.labour_cost,
      fabricationCost: qv.fabrication_cost,
      installationCost: qv.installation_cost,
      otherCosts: qv.other_costs,
      otherCostsDescription: qv.other_costs_description,
      discountAmount: qv.discount_amount,
      taxAmount: qv.tax_amount,
      totalAmount: qv.total_amount,
      paymentTerms: qv.payment_terms,
      termsConditions: qv.terms_conditions,
    });
  };

  return (
    <AdminLayout
      title="Quotations & Version Control"
      actions={
        hasPermission('quotation.create') && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Create Quotation</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={quotations}
        loading={loading}
        rowKey={(q) => q.id}
        searchPlaceholder="Search quotations by number, customer, or title..."
        searchFilter={(q, s) =>
          q.quotation_number.toLowerCase().includes(s) ||
          q.project_title.toLowerCase().includes(s) ||
          (q.customers?.full_name || '').toLowerCase().includes(s)
        }
        emptyTitle="No quotations created yet"
        emptyDescription="Approve an estimate first, then generate official versioned quotations with secure customer access links."
        columns={[
          {
            key: 'number',
            header: 'Quotation & Version',
            render: (q) => {
              const latest = q.quotation_versions?.find(
                (v) => v.version_number === q.current_version_number,
              );
              return (
                <div>
                  <p className="font-mono text-xs font-bold text-[#315B7D]">
                    {latest?.version_label || q.quotation_number}
                  </p>
                  <p className="text-xs text-[#64748B]">{q.project_title}</p>
                </div>
              );
            },
          },
          {
            key: 'customer',
            header: 'Customer',
            render: (q) => <span className="font-medium">{q.customers?.full_name || '—'}</span>,
          },
          {
            key: 'total',
            header: 'Total',
            align: 'right',
            render: (q) => {
              const latest = q.quotation_versions?.find(
                (v) => v.version_number === q.current_version_number,
              );
              return (
                <span className="font-semibold tabular-nums">
                  {formatCurrency(latest?.total_amount || 0, currency)}
                </span>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            render: (q) => <StatusLabel status={q.status} />,
          },
          {
            key: 'actions',
            header: 'Workflow Actions',
            align: 'right',
            render: (q) => {
              const latest = q.quotation_versions?.find(
                (v) => v.version_number === q.current_version_number,
              );
              if (!latest) return null;
              return (
                <div className="inline-flex flex-wrap justify-end gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(q, latest)}>
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </Button>
                  {hasPermission('quotation.approve') &&
                    ['draft', 'under_review'].includes(latest.status) && (
                      <Button variant="secondary" size="sm" onClick={() => handleApprove(q, latest)}>
                        Approve
                      </Button>
                    )}
                  {hasPermission('quotation.issue') && latest.status === 'approved' && (
                    <Button size="sm" onClick={() => handleIssueAndCreateLink(q, latest)}>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Issue &amp; Send Link</span>
                    </Button>
                  )}
                  {hasPermission('quotation.revise') &&
                    ['revision_requested', 'declined', 'expired'].includes(latest.status) && (
                      <Button variant="outline" size="sm" onClick={() => handleCreateNewVersion(q, latest)}>
                        New Version (V{q.current_version_number + 1})
                      </Button>
                    )}
                </div>
              );
            },
          },
        ]}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Official Quotation from Approved Estimate">
        <form onSubmit={handleCreateQuotation} className="space-y-4">
          <Select
            label="Approved Estimate"
            required
            value={selectedEstimateVersionId}
            onChange={(e) => setSelectedEstimateVersionId(e.target.value)}
          >
            <option value="">Select approved estimate...</option>
            {approvedEstimates.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.estimates.customers.full_name} — {ev.estimates.title} (V{ev.version_number} ·{' '}
                {formatCurrency(ev.grand_total, currency)})
              </option>
            ))}
          </Select>
          <Textarea
            label="Customer-Facing Project Description"
            required
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Validity Date"
              type="date"
              required
              value={validityDate}
              onChange={(e) => setValidityDate(e.target.value)}
            />
            <Input
              label="Payment Terms"
              required
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
            />
          </div>
          <Textarea
            label="Terms & Conditions"
            rows={3}
            value={termsCond}
            onChange={(e) => setTermsCond(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Quotation (Under Review)
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(issuedLinkUrl)}
        onClose={() => setIssuedLinkUrl(null)}
        title="Secure Customer Quotation Link Issued"
      >
        {issuedLinkUrl && (
          <div className="space-y-4">
            <p className="text-sm text-[#64748B]">
              This cryptographically random access link has been generated and queued for SMS delivery. Copy it below if needed:
            </p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={issuedLinkUrl}
                className="flex-1 px-3 py-2 text-xs font-mono bg-[#F1F5F9] border border-slate-300 rounded-md"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(issuedLinkUrl);
                  showToast('Secure URL copied.', 'success');
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
