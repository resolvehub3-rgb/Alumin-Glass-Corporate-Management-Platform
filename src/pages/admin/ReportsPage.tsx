import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormFields';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { formatCurrency } from '../../lib/calculations';
import { downloadCsv } from '../../lib/csv';
import { generateReportPdf } from '../../lib/pdf';
import { supabase } from '../../lib/supabase';

export function ReportsPage() {
  const { hasPermission, isOwner } = useAuth();
  const { settings } = useBusiness();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState({
    enquiriesBySource: [] as Array<{ source: string; count: number }>,
    quotationsSummary: { total: 0, issued: 0, accepted: 0, declined: 0 },
    projectsSummary: { active: 0, completed: 0, delayed: 0, totalValue: 0 },
    paymentsSummary: { verifiedTotal: 0, pendingTotal: 0, count: 0 },
    smsSummary: { sentOrDelivered: 0, failed: 0, totalAssignments: 0 },
  });

  const currency = settings?.currency_code || 'GHS';
  const canFinancial = isOwner || hasPermission('reports.view_financial');
  const canExport = isOwner || hasPermission('reports.export');

  const loadReports = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);

    let enqQ = supabase.from('enquiries').select('source, created_at');
    let quotQ = supabase.from('quotations').select('status, created_at');
    let projQ = supabase.from('projects').select('status, project_value, created_at');
    let payQ = canFinancial ? supabase.from('payments').select('amount, status, payment_date') : null;
    let assignQ = supabase.from('project_employee_assignments').select('status, created_at');

    if (fromDate) {
      enqQ = enqQ.gte('created_at', `${fromDate}T00:00:00Z`);
      quotQ = quotQ.gte('created_at', `${fromDate}T00:00:00Z`);
      projQ = projQ.gte('created_at', `${fromDate}T00:00:00Z`);
      if (payQ) payQ = payQ.gte('payment_date', `${fromDate}T00:00:00Z`);
      assignQ = assignQ.gte('created_at', `${fromDate}T00:00:00Z`);
    }
    if (toDate) {
      enqQ = enqQ.lte('created_at', `${toDate}T23:59:59Z`);
      quotQ = quotQ.lte('created_at', `${toDate}T23:59:59Z`);
      projQ = projQ.lte('created_at', `${toDate}T23:59:59Z`);
      if (payQ) payQ = payQ.lte('payment_date', `${toDate}T23:59:59Z`);
      assignQ = assignQ.lte('created_at', `${toDate}T23:59:59Z`);
    }

    const [eRes, qRes, pRes, payRes, aRes] = await Promise.all([
      enqQ,
      quotQ,
      projQ,
      payQ || Promise.resolve({ data: [] }),
      assignQ,
    ]);

    const sourceMap = new Map<string, number>();
    (eRes.data || []).forEach((r) => {
      sourceMap.set(r.source, (sourceMap.get(r.source) || 0) + 1);
    });

    const quotes = qRes.data || [];
    const projs = pRes.data || [];
    const pays = (payRes as { data?: Array<{ amount: number; status: string }> }).data || [];
    const assigns = aRes.data || [];

    setReport({
      enquiriesBySource: Array.from(sourceMap.entries()).map(([source, count]) => ({ source, count })),
      quotationsSummary: {
        total: quotes.length,
        issued: quotes.filter((q) => ['issued', 'viewed', 'accepted', 'declined'].includes(q.status)).length,
        accepted: quotes.filter((q) => q.status === 'accepted').length,
        declined: quotes.filter((q) => q.status === 'declined').length,
      },
      projectsSummary: {
        active: projs.filter((p) => p.status === 'active').length,
        completed: projs.filter((p) => p.status === 'completed').length,
        delayed: projs.filter((p) => p.status === 'delayed').length,
        totalValue: projs.reduce((s, p) => s + Number(p.project_value || 0), 0),
      },
      paymentsSummary: {
        verifiedTotal: pays.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0),
        pendingTotal: pays.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0),
        count: pays.length,
      },
      smsSummary: {
        sentOrDelivered: assigns.filter((a) => ['sms_sent', 'delivered'].includes(a.status)).length,
        failed: assigns.filter((a) => a.status === 'failed').length,
        totalAssignments: assigns.length,
      },
    });
    setLoading(false);
  }, [fromDate, toDate, canFinancial]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const exportRows = () => {
    const rows: string[][] = [
      ['Quotations Prepared', String(report.quotationsSummary.total)],
      ['Quotations Issued', String(report.quotationsSummary.issued)],
      ['Quotations Accepted', String(report.quotationsSummary.accepted)],
      ['Active Projects', String(report.projectsSummary.active)],
      ['Completed Projects', String(report.projectsSummary.completed)],
      ['Delayed Projects', String(report.projectsSummary.delayed)],
      ['Employee SMS Assignments', String(report.smsSummary.totalAssignments)],
      ['Employee SMS Sent/Delivered', String(report.smsSummary.sentOrDelivered)],
    ];
    if (canFinancial) {
      rows.push(['Total Project Value', formatCurrency(report.projectsSummary.totalValue, currency)]);
      rows.push(['Verified Payments Collected', formatCurrency(report.paymentsSummary.verifiedTotal, currency)]);
    }
    return rows;
  };

  return (
    <AdminLayout
      title="Business Reports & Analytics"
      actions={
        canExport && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadCsv('company_operations_report', ['Metric', 'Value'], exportRows())}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              size="sm"
              onClick={() =>
                generateReportPdf('Company Operations Report', ['Metric', 'Value'], exportRows())
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <Input label="From Date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input label="To Date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Button variant="outline" onClick={() => { setFromDate(''); setToDate(''); }}>
            Clear Date Filter
          </Button>
        </div>

        {loading ? (
          <p className="text-sm text-[#64748B]">Querying live database metrics...</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <h2 className="text-base font-bold text-[#315B7D]">Enquiries by Source</h2>
              {report.enquiriesBySource.length === 0 ? (
                <p className="text-sm text-[#64748B]">No enquiry data available yet.</p>
              ) : (
                <div className="space-y-2 text-sm">
                  {report.enquiriesBySource.map((item) => (
                    <div key={item.source} className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="capitalize">{item.source.replace('_', ' ')}</span>
                      <span className="font-bold tabular-nums">{item.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-2 text-sm">
              <h2 className="text-base font-bold text-[#315B7D] mb-2">Quotation Conversion</h2>
              <div className="flex justify-between"><span>Prepared</span><strong className="tabular-nums">{report.quotationsSummary.total}</strong></div>
              <div className="flex justify-between"><span>Issued</span><strong className="tabular-nums">{report.quotationsSummary.issued}</strong></div>
              <div className="flex justify-between"><span>Accepted</span><strong className="tabular-nums text-[#16A34A]">{report.quotationsSummary.accepted}</strong></div>
              <div className="flex justify-between"><span>Declined</span><strong className="tabular-nums text-[#DC2626]">{report.quotationsSummary.declined}</strong></div>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-2 text-sm">
              <h2 className="text-base font-bold text-[#315B7D] mb-2">Project &amp; Workforce Assignments</h2>
              <div className="flex justify-between"><span>Active Projects</span><strong className="tabular-nums">{report.projectsSummary.active}</strong></div>
              <div className="flex justify-between"><span>Completed Projects</span><strong className="tabular-nums">{report.projectsSummary.completed}</strong></div>
              <div className="flex justify-between"><span>Delayed Projects</span><strong className="tabular-nums">{report.projectsSummary.delayed}</strong></div>
              <div className="flex justify-between"><span>Employee SMS Assignments</span><strong className="tabular-nums">{report.smsSummary.totalAssignments}</strong></div>
              <div className="flex justify-between"><span>SMS Sent / Delivered</span><strong className="tabular-nums">{report.smsSummary.sentOrDelivered}</strong></div>
            </section>

            {canFinancial && (
              <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-2 text-sm">
                <h2 className="text-base font-bold text-[#315B7D] mb-2">Financial Summary (Authorized Only)</h2>
                <div className="flex justify-between"><span>Total Contract Value</span><strong className="tabular-nums">{formatCurrency(report.projectsSummary.totalValue, currency)}</strong></div>
                <div className="flex justify-between"><span>Verified Payments</span><strong className="tabular-nums text-[#16A34A]">{formatCurrency(report.paymentsSummary.verifiedTotal, currency)}</strong></div>
                <div className="flex justify-between"><span>Pending Verification</span><strong className="tabular-nums text-[#D97706]">{formatCurrency(report.paymentsSummary.pendingTotal, currency)}</strong></div>
              </section>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
