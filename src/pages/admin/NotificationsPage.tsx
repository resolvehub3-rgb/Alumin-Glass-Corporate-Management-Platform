import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { invokeEdgeFunction, supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';

interface OutboxRow {
  id: string;
  event_type: string;
  audience: string;
  recipient_phone: string;
  recipient_name: string | null;
  message_body: string;
  status: string;
  retry_count: number;
  provider_message_id: string | null;
  last_error: string | null;
  created_at: string;
}

interface TemplateRow {
  id: string;
  template_key: string;
  audience: string;
  title: string;
  body_template: string;
  is_active: boolean;
}

export function NotificationsPage() {
  const { hasPermission, profile } = useAuth();
  const { showToast } = useToast();

  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const [editingTpl, setEditingTpl] = useState<TemplateRow | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [oRes, tRes] = await Promise.all([
      hasPermission('notifications.view_logs')
        ? supabase.from('notification_outbox').select('*').order('created_at', { ascending: false }).limit(100)
        : Promise.resolve({ data: [] }),
      supabase.from('notification_templates').select('*').order('audience'),
    ]);
    setOutbox((oRes.data as OutboxRow[]) || []);
    setTemplates((tRes.data as TemplateRow[]) || []);
    setLoading(false);
  }, [hasPermission]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDispatchQueue = async (outboxId?: string) => {
    setDispatching(true);
    try {
      const res = await invokeEdgeFunction<{ processed: number }>('sms-dispatcher', {
        ...(outboxId ? { outboxId } : {}),
      });
      showToast(`Processed ${res.processed} queued SMS item(s).`, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'SasuSync dispatch failed.', 'error');
    } finally {
      setDispatching(false);
    }
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !editingTpl) return;
    const { error } = await supabase
      .from('notification_templates')
      .update({
        body_template: editingTpl.body_template,
        is_active: editingTpl.is_active,
        updated_by: profile?.id || null,
      })
      .eq('id', editingTpl.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast('Notification template updated.', 'success');
    setEditingTpl(null);
    load();
  };

  return (
    <AdminLayout
      title="SasuSync SMS Outbox & Templates"
      actions={
        hasPermission('notifications.view_logs') && (
          <Button size="sm" loading={dispatching} onClick={() => handleDispatchQueue()}>
            <RefreshCw className="w-4 h-4" />
            <span>Process SMS Outbox</span>
          </Button>
        )
      }
    >
      <div className="space-y-8">
        {hasPermission('notifications.view_logs') && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#1E293B]">SMS Notification Outbox &amp; Logs</h2>
            <DataTable
              rows={outbox}
              loading={loading}
              rowKey={(o) => o.id}
              searchPlaceholder="Search SMS logs by recipient, event, or status..."
              searchFilter={(o, q) =>
                o.recipient_phone.toLowerCase().includes(q) ||
                (o.recipient_name || '').toLowerCase().includes(q) ||
                o.event_type.toLowerCase().includes(q)
              }
              emptyTitle="No SMS notifications queued yet"
              emptyDescription="Site visits, quotations, OTP challenges, and ordinary employee work assignments queue durable SMS records here."
              columns={[
                {
                  key: 'recipient',
                  header: 'Recipient',
                  render: (o) => (
                    <div>
                      <p className="font-semibold">{o.recipient_name || '—'}</p>
                      <p className="text-xs text-[#64748B] tabular-nums">{o.recipient_phone}</p>
                    </div>
                  ),
                },
                {
                  key: 'event',
                  header: 'Event & Message',
                  render: (o) => (
                    <div className="max-w-md">
                      <p className="text-xs font-semibold text-[#315B7D]">{o.event_type}</p>
                      <p className="text-xs text-[#64748B] line-clamp-2">{o.message_body}</p>
                      {o.last_error && <p className="text-xs text-[#DC2626] mt-0.5">{o.last_error}</p>}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Delivery Status',
                  render: (o) => <StatusLabel status={o.status} />,
                },
                {
                  key: 'date',
                  header: 'Created',
                  render: (o) => (
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {formatBusinessDateTime(o.created_at)}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  render: (o) =>
                    ['queued', 'failed'].includes(o.status) ? (
                      <Button variant="outline" size="sm" onClick={() => handleDispatchQueue(o.id)}>
                        Retry Send
                      </Button>
                    ) : null,
                },
              ]}
            />
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#1E293B]">Approved Notification Templates</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((t) => (
              <div key={t.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase font-semibold text-[#0F766E]">{t.audience}</p>
                    <h3 className="text-sm font-bold text-[#1E293B]">{t.title}</h3>
                  </div>
                  {hasPermission('notifications.manage_templates') && (
                    <Button variant="outline" size="sm" onClick={() => setEditingTpl(t)}>
                      Edit
                    </Button>
                  )}
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">{t.body_template}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(editingTpl)}
        onClose={() => setEditingTpl(null)}
        title={`Edit Template: ${editingTpl?.title || ''}`}
      >
        {editingTpl && (
          <form onSubmit={handleSaveTemplate} className="space-y-4">
            <Textarea
              label="Message Template (Keep {{placeholders}} intact)"
              rows={5}
              required
              value={editingTpl.body_template}
              onChange={(e) => setEditingTpl({ ...editingTpl, body_template: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editingTpl.is_active}
                onChange={(e) => setEditingTpl({ ...editingTpl, is_active: e.target.checked })}
              />
              <span>Template Active</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingTpl(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Template</Button>
            </div>
          </form>
        )}
      </Modal>
    </AdminLayout>
  );
}
