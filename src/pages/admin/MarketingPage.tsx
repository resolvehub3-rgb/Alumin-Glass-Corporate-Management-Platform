import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Info, Plus } from 'lucide-react';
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

interface CampaignRow {
  id: string;
  name: string;
  objective: string;
  channel: string;
  budget: number;
  start_date: string;
  end_date: string | null;
  lead_source_tag: string;
  status: string;
  enquiries?: Array<{ id: string }>;
}

export function MarketingPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [objective, setObjective] = useState('');
  const [channel, setChannel] = useState('meta_facebook');
  const [budget, setBudget] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [leadTag, setLeadTag] = useState('');
  const [copy, setCopy] = useState('');
  const [saving, setSaving] = useState(false);

  const currency = settings?.currency_code || 'GHS';

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data } = await supabase
      .from('marketing_campaigns')
      .select('*, enquiries(id)')
      .order('start_date', { ascending: false });
    setCampaigns((data as CampaignRow[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !name.trim() || !objective.trim() || !startDate || !leadTag.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('marketing_campaigns').insert({
        name: name.trim(),
        objective: objective.trim(),
        channel,
        budget: Number(budget || 0),
        start_date: startDate,
        end_date: endDate || null,
        lead_source_tag: leadTag.trim(),
        content_copy: copy.trim() || null,
        status: 'planned',
        created_by: profile?.id || null,
      });
      if (error) throw error;
      showToast('Marketing campaign record saved.', 'success');
      setOpen(false);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save campaign.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Marketing & Advertising Records"
      actions={
        hasPermission('marketing.manage') && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>New Campaign Record</span>
          </Button>
        )
      }
    >
      <div className="space-y-6">
        <div className="border border-slate-200 bg-white rounded-lg p-4 flex items-start gap-3 text-xs text-[#64748B]">
          <Info className="w-4 h-4 text-[#315B7D] shrink-0 mt-0.5" />
          <span>
            This module tracks internal marketing campaigns and linked CRM enquiries. Live Meta, Instagram, Google Ads, and Google Business Profile API integrations require configured ad-account credentials before purchasing or syncing live external ads.
          </span>
        </div>

        <DataTable
          rows={campaigns}
          loading={loading}
          rowKey={(c) => c.id}
          emptyTitle="No marketing campaigns recorded yet"
          emptyDescription="Create internal campaign records to track budgets, creative copy, and leads attributed in the CRM."
          columns={[
            {
              key: 'name',
              header: 'Campaign',
              render: (c) => (
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-[#64748B]">{c.objective}</p>
                </div>
              ),
            },
            {
              key: 'channel',
              header: 'Channel',
              render: (c) => <span className="capitalize text-xs">{c.channel.replace('_', ' ')}</span>,
            },
            {
              key: 'budget',
              header: 'Budget',
              align: 'right',
              render: (c) => <span className="tabular-nums font-medium">{formatCurrency(c.budget, currency)}</span>,
            },
            {
              key: 'leads',
              header: 'Linked Enquiries',
              align: 'right',
              render: (c) => <span className="tabular-nums font-bold">{c.enquiries?.length || 0}</span>,
            },
            {
              key: 'status',
              header: 'Status',
              render: (c) => <StatusLabel status={c.status} />,
            },
          ]}
        />
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Campaign Record">
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Campaign Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Objective" required value={objective} onChange={(e) => setObjective(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)}>
              <option value="meta_facebook">Meta / Facebook</option>
              <option value="instagram">Instagram</option>
              <option value="google_ads">Google Ads</option>
              <option value="google_business">Google Business Profile</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="referral">Referral</option>
              <option value="print_outdoor">Print / Outdoor</option>
              <option value="other">Other</option>
            </Select>
            <Input label={`Budget (${currency})`} type="number" step="0.01" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label="Start Date" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <Input label="Lead Source Tag" required value={leadTag} onChange={(e) => setLeadTag(e.target.value)} />
          </div>
          <Textarea label="Campaign Content / Copy" rows={3} value={copy} onChange={(e) => setCopy(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Campaign
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
