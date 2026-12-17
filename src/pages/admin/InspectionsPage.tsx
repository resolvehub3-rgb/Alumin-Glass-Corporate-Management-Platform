import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { canTransitionInspectionStatus, formatBusinessDateTime, type InspectionStatus } from '../../lib/workflows';
import type { Customer, Profile } from '../../types/database';

interface InspectionRow {
  id: string;
  customer_id: string;
  site_visit_request_id: string | null;
  project_location: string;
  inspection_date: string;
  officer_id: string;
  service_type: string;
  site_conditions: string | null;
  requirements_summary: string | null;
  glass_specifications: string | null;
  aluminium_specifications: string | null;
  accessories_fittings: string | null;
  installation_requirements: string | null;
  special_instructions: string | null;
  status: InspectionStatus;
  version_number: number;
  review_notes: string | null;
  customers?: { full_name: string };
  officer?: { full_name: string };
  inspection_measurements?: MeasurementDraft[];
}

interface MeasurementDraft {
  id?: string;
  item_description: string;
  width: string;
  height: string;
  quantity: string;
  measurement_unit: string;
  material_specification: string;
  notes: string;
}

export function InspectionsPage() {
  const { hasPermission, profile } = useAuth();
  const { showToast } = useToast();

  const [inspections, setInspections] = useState<InspectionRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [officers, setOfficers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<InspectionStatus>('draft');

  // Form fields
  const [customerId, setCustomerId] = useState('');
  const [officerId, setOfficerId] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [siteConditions, setSiteConditions] = useState('');
  const [requirements, setRequirements] = useState('');
  const [glassSpec, setGlassSpec] = useState('');
  const [aluminiumSpec, setAluminiumSpec] = useState('');
  const [accessories, setAccessories] = useState('');
  const [installReqs, setInstallReqs] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [measurements, setMeasurements] = useState<MeasurementDraft[]>([
    {
      item_description: '',
      width: '',
      height: '',
      quantity: '1',
      measurement_unit: 'mm',
      material_specification: '',
      notes: '',
    },
  ]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [insRes, custRes, offRes] = await Promise.all([
      supabase
        .from('inspections')
        .select(
          '*, customers(full_name), officer:profiles!inspections_officer_id_fkey(full_name), inspection_measurements(*)',
        )
        .order('created_at', { ascending: false }),
      supabase.from('customers').select('id, full_name, phone_primary').order('full_name'),
      supabase.from('profiles').select('id, full_name, role').eq('is_active', true),
    ]);
    setInspections((insRes.data as InspectionRow[]) || []);
    setCustomers((custRes.data as Customer[]) || []);
    setOfficers((offRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setEditingStatus('draft');
    setCustomerId('');
    setOfficerId(profile?.id || '');
    setProjectLocation('');
    setServiceType('');
    setSiteConditions('');
    setRequirements('');
    setGlassSpec('');
    setAluminiumSpec('');
    setAccessories('');
    setInstallReqs('');
    setSpecialInstructions('');
    setReviewNotes('');
    setPhotoFile(null);
    setMeasurements([
      {
        item_description: '',
        width: '',
        height: '',
        quantity: '1',
        measurement_unit: 'mm',
        material_specification: '',
        notes: '',
      },
    ]);
    setModalOpen(true);
  };

  const openEdit = (row: InspectionRow) => {
    setEditingId(row.id);
    setEditingStatus(row.status);
    setCustomerId(row.customer_id);
    setOfficerId(row.officer_id);
    setProjectLocation(row.project_location);
    setServiceType(row.service_type);
    setSiteConditions(row.site_conditions || '');
    setRequirements(row.requirements_summary || '');
    setGlassSpec(row.glass_specifications || '');
    setAluminiumSpec(row.aluminium_specifications || '');
    setAccessories(row.accessories_fittings || '');
    setInstallReqs(row.installation_requirements || '');
    setSpecialInstructions(row.special_instructions || '');
    setReviewNotes(row.review_notes || '');
    setPhotoFile(null);
    setMeasurements(
      row.inspection_measurements && row.inspection_measurements.length > 0
        ? row.inspection_measurements.map((m) => ({
            id: m.id,
            item_description: m.item_description,
            width: m.width != null ? String(m.width) : '',
            height: m.height != null ? String(m.height) : '',
            quantity: String(m.quantity),
            measurement_unit: m.measurement_unit,
            material_specification: m.material_specification || '',
            notes: m.notes || '',
          }))
        : [
            {
              item_description: '',
              width: '',
              height: '',
              quantity: '1',
              measurement_unit: 'mm',
              material_specification: '',
              notes: '',
            },
          ],
    );
    setModalOpen(true);
  };

  const saveInspection = async (e: FormEvent, targetStatus?: InspectionStatus) => {
    e.preventDefault();
    if (!supabase || !customerId || !officerId || !projectLocation.trim() || !serviceType.trim()) {
      showToast('Customer, officer, location, and service type are required.', 'error');
      return;
    }

    const validMeasurements = measurements.filter((m) => m.item_description.trim().length > 0);
    if (validMeasurements.length === 0) {
      showToast('Add at least one measurement line item.', 'error');
      return;
    }

    const nextStatus = targetStatus || editingStatus;
    if (editingId && targetStatus && targetStatus !== editingStatus) {
      if (!canTransitionInspectionStatus(editingStatus, targetStatus)) {
        showToast(`Cannot transition inspection from ${editingStatus} to ${targetStatus}.`, 'error');
        return;
      }
    }

    setSaving(true);
    try {
      let inspectionId = editingId;
      const basePayload = {
        customer_id: customerId,
        officer_id: officerId,
        project_location: projectLocation.trim(),
        service_type: serviceType.trim(),
        site_conditions: siteConditions.trim() || null,
        requirements_summary: requirements.trim() || null,
        glass_specifications: glassSpec.trim() || null,
        aluminium_specifications: aluminiumSpec.trim() || null,
        accessories_fittings: accessories.trim() || null,
        installation_requirements: installReqs.trim() || null,
        special_instructions: specialInstructions.trim() || null,
        status: nextStatus,
        review_notes: reviewNotes.trim() || null,
        ...(nextStatus === 'approved' || nextStatus === 'revision_required'
          ? { reviewed_by: profile?.id || null, reviewed_at: new Date().toISOString() }
          : {}),
      };

      // If creating a new revision after revision_required or preserving submitted snapshots
      if (editingId && editingStatus === 'revision_required' && nextStatus === 'submitted') {
        const prev = inspections.find((i) => i.id === editingId);
        const { data: created, error } = await supabase
          .from('inspections')
          .insert({
            ...basePayload,
            version_number: (prev?.version_number || 1) + 1,
            parent_inspection_id: editingId,
          })
          .select('id')
          .single();
        if (error) throw error;
        inspectionId = created.id;
      } else if (editingId) {
        const { error } = await supabase.from('inspections').update(basePayload).eq('id', editingId);
        if (error) throw error;
        await supabase.from('inspection_measurements').delete().eq('inspection_id', editingId);
      } else {
        const { data: created, error } = await supabase
          .from('inspections')
          .insert(basePayload)
          .select('id')
          .single();
        if (error) throw error;
        inspectionId = created.id;
      }

      if (inspectionId) {
        const rows = validMeasurements.map((m, idx) => ({
          inspection_id: inspectionId,
          item_description: m.item_description.trim(),
          width: m.width ? Number(m.width) : null,
          height: m.height ? Number(m.height) : null,
          quantity: Number(m.quantity || 1),
          measurement_unit: m.measurement_unit,
          material_specification: m.material_specification.trim() || null,
          notes: m.notes.trim() || null,
          sort_order: idx,
        }));
        const { error: mErr } = await supabase.from('inspection_measurements').insert(rows);
        if (mErr) throw mErr;

        if (photoFile) {
          const path = `${inspectionId}/${Date.now()}-${photoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          const { error: upErr } = await supabase.storage
            .from('inspection-media')
            .upload(path, photoFile);
          if (upErr) throw upErr;
          await supabase.from('inspection_photos').insert({
            inspection_id: inspectionId,
            storage_path: path,
            uploaded_by: profile?.id || null,
          });
        }
      }

      showToast('Inspection report saved.', 'success');
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save inspection.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Site Inspections & Measurements"
      actions={
        hasPermission('inspection.create') && (
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            <span>New Inspection Report</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={inspections}
        loading={loading}
        rowKey={(i) => i.id}
        searchPlaceholder="Search inspections by customer, location, or service..."
        searchFilter={(i, q) =>
          (i.customers?.full_name || '').toLowerCase().includes(q) ||
          i.project_location.toLowerCase().includes(q) ||
          i.service_type.toLowerCase().includes(q)
        }
        emptyTitle="No inspection reports yet"
        emptyDescription="Assigned portal officers can record site measurements, glass/aluminium specifications, and site photos here."
        columns={[
          {
            key: 'customer',
            header: 'Customer & Location',
            render: (i) => (
              <div>
                <p className="font-semibold">{i.customers?.full_name || '—'}</p>
                <p className="text-xs text-[#64748B]">{i.project_location}</p>
              </div>
            ),
          },
          {
            key: 'service',
            header: 'Service & Version',
            render: (i) => (
              <div>
                <p className="font-medium">{i.service_type}</p>
                <p className="text-xs text-[#64748B] tabular-nums">
                  Rev V{i.version_number} · {i.inspection_measurements?.length || 0} measurement(s)
                </p>
              </div>
            ),
          },
          {
            key: 'officer',
            header: 'Inspection Officer',
            render: (i) => <span className="text-xs">{i.officer?.full_name || '—'}</span>,
          },
          {
            key: 'status',
            header: 'Status',
            render: (i) => <StatusLabel status={i.status} />,
          },
          {
            key: 'date',
            header: 'Date',
            render: (i) => (
              <span className="text-xs text-[#64748B] tabular-nums">
                {formatBusinessDateTime(i.inspection_date, 'Africa/Accra', false)}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (i) => (
              <Button variant="outline" size="sm" onClick={() => openEdit(i)}>
                {i.status === 'approved' ? 'View' : 'Open'}
              </Button>
            ),
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Inspection Report (V${inspections.find((x) => x.id === editingId)?.version_number || 1})` : 'New Site Inspection Report'}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={(e) => saveInspection(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.phone_primary})
                </option>
              ))}
            </Select>
            <Select label="Inspection Officer" required value={officerId} onChange={(e) => setOfficerId(e.target.value)}>
              <option value="">Select officer...</option>
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Project Location" required value={projectLocation} onChange={(e) => setProjectLocation(e.target.value)} />
            <Input label="Service Type" required value={serviceType} onChange={(e) => setServiceType(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Textarea label="Site Conditions" rows={2} value={siteConditions} onChange={(e) => setSiteConditions(e.target.value)} />
            <Textarea label="Requirements Summary" rows={2} value={requirements} onChange={(e) => setRequirements(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Glass Specifications" value={glassSpec} onChange={(e) => setGlassSpec(e.target.value)} placeholder="e.g. 10mm Tempered Clear" />
            <Input label="Aluminium Specifications" value={aluminiumSpec} onChange={(e) => setAluminiumSpec(e.target.value)} placeholder="e.g. Heavy Duty Powder-Coated" />
            <Input label="Accessories & Fittings" value={accessories} onChange={(e) => setAccessories(e.target.value)} placeholder="e.g. Locks, rollers, hinges" />
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1E293B]">Measurement Line Items</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setMeasurements((m) => [
                    ...m,
                    {
                      item_description: '',
                      width: '',
                      height: '',
                      quantity: '1',
                      measurement_unit: 'mm',
                      material_specification: '',
                      notes: '',
                    },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Line</span>
              </Button>
            </div>

            {measurements.map((m, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end border border-slate-200 rounded-md p-3 bg-[#F1F5F9]/40">
                <div className="sm:col-span-3">
                  <Input
                    label="Item / Opening"
                    value={m.item_description}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) => (i === idx ? { ...row, item_description: e.target.value } : row)),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="Width"
                    type="number"
                    step="0.001"
                    value={m.width}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) => (i === idx ? { ...row, width: e.target.value } : row)),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="Height"
                    type="number"
                    step="0.001"
                    value={m.height}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) => (i === idx ? { ...row, height: e.target.value } : row)),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-1">
                  <Input
                    label="Qty"
                    type="number"
                    step="0.01"
                    value={m.quantity}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) => (i === idx ? { ...row, quantity: e.target.value } : row)),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-1">
                  <Select
                    label="Unit"
                    value={m.measurement_unit}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) => (i === idx ? { ...row, measurement_unit: e.target.value } : row)),
                      )
                    }
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="m">m</option>
                    <option value="ft">ft</option>
                    <option value="sqm">sqm</option>
                    <option value="pcs">pcs</option>
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="Spec"
                    value={m.material_specification}
                    onChange={(e) =>
                      setMeasurements((list) =>
                        list.map((row, i) =>
                          i === idx ? { ...row, material_specification: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    aria-label="Remove line"
                    disabled={measurements.length <= 1}
                    onClick={() => setMeasurements((list) => list.filter((_, i) => i !== idx))}
                    className="p-2.5 text-[#DC2626] disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Textarea label="Installation Requirements" rows={2} value={installReqs} onChange={(e) => setInstallReqs(e.target.value)} />
            <Textarea label="Special Instructions" rows={2} value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-[#1E293B]">Upload Site Photograph (Private Storage)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="text-xs text-[#64748B]"
            />
          </div>

          {hasPermission('inspection.review') && editingId && ['submitted', 'under_review'].includes(editingStatus) && (
            <Textarea
              label="Reviewer Notes"
              rows={2}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
            />
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            {editingStatus !== 'approved' && (
              <>
                {(hasPermission('inspection.create') || hasPermission('inspection.edit')) && (
                  <Button type="submit" variant="outline" loading={saving}>
                    Save Draft
                  </Button>
                )}
                {hasPermission('inspection.submit') &&
                  ['draft', 'revision_required'].includes(editingStatus) && (
                    <Button loading={saving} onClick={(e) => saveInspection(e, 'submitted')}>
                      Submit for Review
                    </Button>
                  )}
                {hasPermission('inspection.review') &&
                  ['submitted', 'under_review'].includes(editingStatus) && (
                    <>
                      <Button
                        variant="danger"
                        loading={saving}
                        onClick={(e) => saveInspection(e, 'revision_required')}
                      >
                        Request Revision
                      </Button>
                      <Button
                        variant="secondary"
                        loading={saving}
                        onClick={(e) => saveInspection(e, 'approved')}
                      >
                        Approve Inspection
                      </Button>
                    </>
                  )}
              </>
            )}
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
