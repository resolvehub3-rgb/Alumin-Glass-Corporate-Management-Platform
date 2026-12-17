import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { History, Plus } from 'lucide-react';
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
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';
import type { MaterialCategory, MaterialItem, MeasurementUnit } from '../../types/database';

export function MaterialsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [categories, setCategories] = useState<MaterialCategory[]>([]);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [loading, setLoading] = useState(true);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [matModalOpen, setMatModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [price, setPrice] = useState('0');
  const [description, setDescription] = useState('');
  const [supplierNotes, setSupplierNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [priceHistoryTarget, setPriceHistoryTarget] = useState<MaterialItem | null>(null);
  const [priceHistory, setPriceHistory] = useState<
    Array<{ id: string; old_price: number; new_price: number; changed_at: string; changer?: { full_name: string } | null }>
  >([]);

  const currency = settings?.currency_code || 'GHS';
  const canManagePrices = hasPermission('material.manage_catalogue_prices');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [mRes, cRes, uRes] = await Promise.all([
      supabase
        .from('materials')
        .select('*, material_categories(name), measurement_units(name, abbreviation)')
        .order('name'),
      supabase.from('material_categories').select('*').order('sort_order'),
      supabase.from('measurement_units').select('*').order('name'),
    ]);
    setMaterials((mRes.data as MaterialItem[]) || []);
    setCategories((cRes.data as MaterialCategory[]) || []);
    setUnits((uRes.data as MeasurementUnit[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !catName.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('material_categories').insert({
        name: catName.trim(),
        description: catDesc.trim() || null,
        created_by: profile?.id || null,
      });
      if (error) throw error;
      showToast('Material category created.', 'success');
      setCatName('');
      setCatDesc('');
      setCatModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openCreateMaterial = () => {
    setEditing(null);
    setName('');
    setCategoryId(categories[0]?.id || '');
    setUnitId(units[0]?.id || '');
    setPrice('0');
    setDescription('');
    setSupplierNotes('');
    setIsActive(true);
    setMatModalOpen(true);
  };

  const openEditMaterial = (m: MaterialItem) => {
    setEditing(m);
    setName(m.name);
    setCategoryId(m.category_id);
    setUnitId(m.unit_id);
    setPrice(String(m.current_price));
    setDescription(m.description || '');
    setSupplierNotes(m.supplier_notes || '');
    setIsActive(m.is_active);
    setMatModalOpen(true);
  };

  const handleSaveMaterial = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !name.trim() || !categoryId || !unitId) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        category_id: categoryId,
        unit_id: unitId,
        description: description.trim() || null,
        supplier_notes: supplierNotes.trim() || null,
        is_active: isActive,
        updated_by: profile?.id || null,
      };
      if (canManagePrices) {
        payload.current_price = Math.max(0, Number(price || 0));
      }

      if (editing) {
        const { error } = await supabase.from('materials').update(payload).eq('id', editing.id);
        if (error) throw error;
        showToast('Material updated.', 'success');
      } else {
        const { error } = await supabase.from('materials').insert({
          ...payload,
          current_price: canManagePrices ? Math.max(0, Number(price || 0)) : 0,
          created_by: profile?.id || null,
        });
        if (error) throw error;
        showToast('Material added to catalogue.', 'success');
      }
      setMatModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save material.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPriceHistory = async (m: MaterialItem) => {
    setPriceHistoryTarget(m);
    if (!supabase) return;
    const { data } = await supabase
      .from('material_price_history')
      .select('id, old_price, new_price, changed_at, changer:profiles!material_price_history_changed_by_fkey(full_name)')
      .eq('material_id', m.id)
      .order('changed_at', { ascending: false });
    setPriceHistory((data as unknown as typeof priceHistory) || []);
  };

  return (
    <AdminLayout
      title="Materials & Catalogue Pricing"
      actions={
        <div className="flex items-center gap-2">
          {hasPermission('material.manage_categories') && (
            <Button variant="outline" size="sm" onClick={() => setCatModalOpen(true)}>
              New Category
            </Button>
          )}
          {hasPermission('material.create') && (
            <Button size="sm" onClick={openCreateMaterial}>
              <Plus className="w-4 h-4" />
              <span>Add Material</span>
            </Button>
          )}
        </div>
      }
    >
      <DataTable
        rows={materials}
        loading={loading}
        rowKey={(m) => m.id}
        searchPlaceholder="Search materials or categories..."
        searchFilter={(m, q) =>
          m.name.toLowerCase().includes(q) ||
          (m.material_categories?.name || '').toLowerCase().includes(q)
        }
        emptyTitle="No materials in catalogue yet"
        emptyDescription="Create material categories and add aluminium profiles, glass sheets, accessories, and labour items at current company prices."
        columns={[
          {
            key: 'name',
            header: 'Material',
            sortValue: (m) => m.name,
            render: (m) => (
              <div>
                <p className="font-semibold text-[#1E293B]">{m.name}</p>
                <p className="text-xs text-[#64748B]">{m.material_categories?.name || '—'}</p>
              </div>
            ),
          },
          {
            key: 'unit',
            header: 'Unit',
            render: (m) => (
              <span className="text-xs text-[#64748B]">
                {m.measurement_units?.name} ({m.measurement_units?.abbreviation})
              </span>
            ),
          },
          {
            key: 'price',
            header: 'Catalogue Price',
            align: 'right',
            sortValue: (m) => m.current_price,
            render: (m) => (
              <span className="font-semibold tabular-nums">
                {formatCurrency(m.current_price, currency)}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (m) => <StatusLabel status={m.is_active ? 'active' : 'inactive'} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (m) => (
              <div className="inline-flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => openPriceHistory(m)}>
                  <History className="w-3.5 h-3.5" />
                  <span>Price Log</span>
                </Button>
                {(hasPermission('material.edit') || canManagePrices) && (
                  <Button variant="outline" size="sm" onClick={() => openEditMaterial(m)}>
                    Edit
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Material Category" maxWidthClass="max-w-md">
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label="Category Name"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="e.g. Aluminium Materials, Glass Materials, Accessories"
          />
          <Textarea label="Description" rows={2} value={catDesc} onChange={(e) => setCatDesc(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={matModalOpen} onClose={() => setMatModalOpen(false)} title={editing ? 'Edit Material' : 'Add Material'}>
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <Input label="Material Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Category" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select label="Unit of Measurement" required value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="">Select unit...</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.abbreviation})
                </option>
              ))}
            </Select>
          </div>
          <Input
            label={`Current Catalogue Price (${currency})`}
            type="number"
            step="0.01"
            min="0"
            disabled={!canManagePrices}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            hint={
              canManagePrices
                ? 'Price updates are logged automatically in Material Price History.'
                : 'Requires material.manage_catalogue_prices permission to change prices.'
            }
          />
          <Textarea label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <Input label="Supplier Reference / Notes" value={supplierNotes} onChange={(e) => setSupplierNotes(e.target.value)} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>Active in catalogue</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Material
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(priceHistoryTarget)}
        onClose={() => setPriceHistoryTarget(null)}
        title={`Price History: ${priceHistoryTarget?.name || ''}`}
      >
        {priceHistory.length === 0 ? (
          <p className="text-sm text-[#64748B]">No catalogue price changes recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 text-sm">
            {priceHistory.map((h) => (
              <div key={h.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold tabular-nums">
                    {formatCurrency(h.old_price, currency)} → {formatCurrency(h.new_price, currency)}
                  </p>
                  <p className="text-xs text-[#64748B]">Updated by {h.changer?.full_name || 'Authorized User'}</p>
                </div>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {formatBusinessDateTime(h.changed_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
