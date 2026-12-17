import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { calculateEstimateTotals, formatCurrency } from '../../lib/calculations';
import { supabase } from '../../lib/supabase';
import type { Customer, MaterialItem, QuotationSettings } from '../../types/database';

interface EstimateSummary {
  id: string;
  customer_id: string;
  inspection_id: string | null;
  title: string;
  project_location: string | null;
  current_version_number: number;
  created_at: string;
  customers?: { full_name: string };
  estimate_versions?: Array<{
    id: string;
    version_number: number;
    status: string;
    grand_total: number;
  }>;
}

interface LineDraft {
  material_id: string;
  material_name: string;
  category_name: string;
  unit_name: string;
  quantity: string;
  catalogue_unit_price: number;
  unit_price: string;
  is_price_overridden: boolean;
}

export function EstimationsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [estimates, setEstimates] = useState<EstimateSummary[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [inspections, setInspections] = useState<Array<{ id: string; customer_id: string; service_type: string; project_location: string }>>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [qSettings, setQSettings] = useState<QuotationSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [inspectionId, setInspectionId] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [labourCost, setLabourCost] = useState('0');
  const [fabricationCost, setFabricationCost] = useState('0');
  const [installationCost, setInstallationCost] = useState('0');
  const [otherCosts, setOtherCosts] = useState('0');
  const [otherDesc, setOtherDesc] = useState('');
  const [discount, setDiscount] = useState('0');
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [saving, setSaving] = useState(false);

  const currency = settings?.currency_code || 'GHS';
  const canAdjustPrice = hasPermission('estimate.adjust_project_price');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [estRes, custRes, insRes, matRes, qsRes] = await Promise.all([
      supabase
        .from('estimates')
        .select('*, customers(full_name), estimate_versions(id, version_number, status, grand_total)')
        .order('created_at', { ascending: false }),
      supabase.from('customers').select('id, full_name, phone_primary').order('full_name'),
      supabase.from('inspections').select('id, customer_id, service_type, project_location').eq('status', 'approved'),
      supabase
        .from('materials')
        .select('*, material_categories(name), measurement_units(name, abbreviation)')
        .eq('is_active', true)
        .order('name'),
      supabase.from('quotation_settings').select('*').eq('id', 1).maybeSingle(),
    ]);
    setEstimates((estRes.data as EstimateSummary[]) || []);
    setCustomers((custRes.data as Customer[]) || []);
    setInspections(insRes.data || []);
    setMaterials((matRes.data as MaterialItem[]) || []);
    setQSettings((qsRes.data as QuotationSettings) || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = calculateEstimateTotals({
    items: lines.map((l) => ({ quantity: Number(l.quantity || 0), unitPrice: Number(l.unit_price || 0) })),
    labourCost: Number(labourCost || 0),
    fabricationCost: Number(fabricationCost || 0),
    installationCost: Number(installationCost || 0),
    otherCosts: Number(otherCosts || 0),
    discountAmount: Number(discount || 0),
    enableTax: qSettings?.enable_tax ?? false,
    taxRatePercent: qSettings?.default_tax_rate ?? 0,
  });

  const addMaterialLine = () => {
    const first = materials[0];
    setLines((prev) => [
      ...prev,
      first
        ? {
            material_id: first.id,
            material_name: first.name,
            category_name: first.material_categories?.name || 'General',
            unit_name: first.measurement_units?.abbreviation || 'units',
            quantity: '1',
            catalogue_unit_price: first.current_price,
            unit_price: String(first.current_price),
            is_price_overridden: false,
          }
        : {
            material_id: '',
            material_name: '',
            category_name: 'Custom Item',
            unit_name: 'units',
            quantity: '1',
            catalogue_unit_price: 0,
            unit_price: '0',
            is_price_overridden: false,
          },
    ]);
  };

  const handleSaveEstimate = async (e: FormEvent, submitForApproval = false) => {
    e.preventDefault();
    if (!supabase || !customerId || !title.trim() || lines.length === 0) {
      showToast('Select a customer, title, and at least one material line item.', 'error');
      return;
    }
    setSaving(true);
    try {
      const { data: est, error: estErr } = await supabase
        .from('estimates')
        .insert({
          customer_id: customerId,
          inspection_id: inspectionId || null,
          title: title.trim(),
          project_location: location.trim() || null,
          current_version_number: 1,
          created_by: profile?.id || null,
        })
        .select('id')
        .single();
      if (estErr) throw estErr;

      const { data: ver, error: verErr } = await supabase
        .from('estimate_versions')
        .insert({
          estimate_id: est.id,
          version_number: 1,
          status: submitForApproval ? 'submitted' : 'draft',
          materials_subtotal: totals.materialsSubtotal,
          labour_cost: Number(labourCost || 0),
          fabrication_cost: Number(fabricationCost || 0),
          installation_cost: Number(installationCost || 0),
          other_costs: Number(otherCosts || 0),
          other_costs_description: otherDesc.trim() || null,
          discount_amount: totals.discountAmount,
          tax_amount: totals.taxAmount,
          grand_total: totals.grandTotal,
          prepared_by: profile?.id || null,
          submitted_at: submitForApproval ? new Date().toISOString() : null,
        })
        .select('id')
        .single();
      if (verErr) throw verErr;

      const itemRows = lines.map((l, idx) => ({
        estimate_version_id: ver.id,
        material_id: l.material_id || null,
        material_name_snapshot: l.material_name.trim(),
        category_snapshot: l.category_name,
        unit_snapshot: l.unit_name,
        quantity: Number(l.quantity || 1),
        catalogue_unit_price: l.catalogue_unit_price,
        unit_price: Number(l.unit_price || 0),
        is_price_overridden: l.is_price_overridden,
        sort_order: idx,
      }));
      const { error: itemsErr } = await supabase.from('estimate_items').insert(itemRows);
      if (itemsErr) throw itemsErr;

      showToast(
        submitForApproval ? 'Estimate snapshot saved and submitted for review.' : 'Estimate draft saved.',
        'success',
      );
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save estimate.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveEstimate = async (versionId: string, decision: 'approved' | 'revision_required') => {
    if (!supabase || !profile) return;
    const { error } = await supabase
      .from('estimate_versions')
      .update({
        status: decision,
        reviewed_by: profile.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', versionId);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase.from('estimate_approvals').insert({
      estimate_version_id: versionId,
      reviewer_id: profile.id,
      decision,
    });
    showToast(`Estimate ${decision.replace('_', ' ')}.`, 'success');
    load();
  };

  return (
    <AdminLayout
      title="Project Estimation & Cost Calculator"
      actions={
        hasPermission('estimate.prepare') && (
          <Button
            size="sm"
            onClick={() => {
              setCustomerId('');
              setInspectionId('');
              setTitle('');
              setLocation('');
              setLines([]);
              setLabourCost('0');
              setFabricationCost('0');
              setInstallationCost('0');
              setOtherCosts('0');
              setDiscount('0');
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>New Estimate</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={estimates}
        loading={loading}
        rowKey={(e) => e.id}
        searchPlaceholder="Search estimates by project or customer..."
        searchFilter={(e, q) =>
          e.title.toLowerCase().includes(q) || (e.customers?.full_name || '').toLowerCase().includes(q)
        }
        emptyTitle="No estimates created yet"
        emptyDescription="Prepare itemized project estimates using live company material prices while preserving immutable historical snapshots."
        columns={[
          {
            key: 'title',
            header: 'Estimate Title',
            render: (e) => (
              <div>
                <p className="font-semibold text-[#1E293B]">{e.title}</p>
                <p className="text-xs text-[#64748B]">{e.customers?.full_name || '—'}</p>
              </div>
            ),
          },
          {
            key: 'total',
            header: 'Estimated Total',
            align: 'right',
            render: (e) => {
              const v = e.estimate_versions?.[0];
              return (
                <span className="font-semibold tabular-nums">
                  {formatCurrency(v?.grand_total || 0, currency)}
                </span>
              );
            },
          },
          {
            key: 'status',
            header: 'Latest Version Status',
            render: (e) => {
              const v = e.estimate_versions?.[0];
              return <StatusLabel status={v?.status || 'draft'} />;
            },
          },
          {
            key: 'actions',
            header: 'Review Actions',
            align: 'right',
            render: (e) => {
              const v = e.estimate_versions?.[0];
              if (!v || !hasPermission('estimate.review') || v.status !== 'submitted') return null;
              return (
                <div className="inline-flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleApproveEstimate(v.id, 'approved')}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleApproveEstimate(v.id, 'revision_required')}
                  >
                    Revision
                  </Button>
                </div>
              );
            },
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Prepare Project Estimate"
        subtitle="Preserves immutable snapshot of material names and unit prices at save time."
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={(e) => handleSaveEstimate(e, false)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                </option>
              ))}
            </Select>
            <Select
              label="Approved Inspection (Optional)"
              value={inspectionId}
              onChange={(e) => {
                setInspectionId(e.target.value);
                const ins = inspections.find((i) => i.id === e.target.value);
                if (ins) {
                  setCustomerId(ins.customer_id);
                  setTitle(ins.service_type);
                  setLocation(ins.project_location);
                }
              }}
            >
              <option value="">None / Manual Estimate</option>
              {inspections.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.service_type} — {i.project_location}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Project Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input label="Project Location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1E293B]">Material Line Items</h3>
              <Button variant="outline" size="sm" onClick={addMaterialLine}>
                <Plus className="w-3.5 h-3.5" />
                <span>Add Material Item</span>
              </Button>
            </div>

            {lines.length === 0 ? (
              <p className="text-xs text-[#64748B]">Click “Add Material Item” to add materials from the company catalogue.</p>
            ) : (
              lines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end border border-slate-200 rounded-md p-3 bg-[#F1F5F9]/40">
                  <div className="sm:col-span-5">
                    <Select
                      label="Catalogue Material"
                      value={l.material_id}
                      onChange={(e) => {
                        const mat = materials.find((m) => m.id === e.target.value);
                        if (!mat) return;
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  material_id: mat.id,
                                  material_name: mat.name,
                                  category_name: mat.material_categories?.name || 'General',
                                  unit_name: mat.measurement_units?.abbreviation || 'units',
                                  catalogue_unit_price: mat.current_price,
                                  unit_price: String(mat.current_price),
                                  is_price_overridden: false,
                                }
                              : row,
                          ),
                        );
                      }}
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({formatCurrency(m.current_price, currency)})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label={`Qty (${l.unit_name})`}
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={l.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row)),
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Unit Price"
                      type="number"
                      step="0.01"
                      min="0"
                      disabled={!canAdjustPrice}
                      value={l.unit_price}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  unit_price: e.target.value,
                                  is_price_overridden: Number(e.target.value) !== row.catalogue_unit_price,
                                }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2 text-right pb-2.5 text-sm font-semibold tabular-nums">
                    {formatCurrency(Number(l.quantity || 0) * Number(l.unit_price || 0), currency)}
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2.5 text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 border-t border-slate-200 pt-4">
            <Input label="Labour Cost" type="number" step="0.01" min="0" value={labourCost} onChange={(e) => setLabourCost(e.target.value)} />
            <Input label="Fabrication Cost" type="number" step="0.01" min="0" value={fabricationCost} onChange={(e) => setFabricationCost(e.target.value)} />
            <Input label="Installation Cost" type="number" step="0.01" min="0" value={installationCost} onChange={(e) => setInstallationCost(e.target.value)} />
            <Input label="Discount" type="number" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Other Explicit Project Cost" type="number" step="0.01" min="0" value={otherCosts} onChange={(e) => setOtherCosts(e.target.value)} />
            <Textarea label="Other Cost Description" rows={1} value={otherDesc} onChange={(e) => setOtherDesc(e.target.value)} />
          </div>

          <div className="bg-[#F1F5F9] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="space-y-1 text-xs text-[#64748B]">
              <p>Materials Subtotal: <strong className="text-[#1E293B] tabular-nums">{formatCurrency(totals.materialsSubtotal, currency)}</strong></p>
              <p>Tax ({qSettings?.enable_tax ? `${qSettings.default_tax_rate}%` : 'Disabled'}): <strong className="text-[#1E293B] tabular-nums">{formatCurrency(totals.taxAmount, currency)}</strong></p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#64748B]">Grand Total</p>
              <p className="text-xl font-bold text-[#315B7D] tabular-nums">
                {formatCurrency(totals.grandTotal, currency)}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="outline" loading={saving}>
              Save Draft
            </Button>
            {hasPermission('estimate.submit') && (
              <Button loading={saving} onClick={(e) => handleSaveEstimate(e, true)}>
                Save &amp; Submit for Approval
              </Button>
            )}
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
