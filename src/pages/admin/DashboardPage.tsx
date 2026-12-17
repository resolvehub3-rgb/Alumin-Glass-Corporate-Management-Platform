import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  FileSpreadsheet,
  FolderKanban,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { Reveal } from '../../components/ui/Reveal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { formatCurrency } from '../../lib/calculations';
import { computeDashboardMetrics, safePercent, type DashboardMetrics } from '../../lib/dashboardMetrics';
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';

interface CardTheme {
  topBar: string;
  cardBg: string;
  border: string;
  iconBg: string;
  eyebrowText: string;
  actionText: string;
}

interface DashboardCardItem {
  id: string;
  label: string;
  value: string;
  hint: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  theme: CardTheme;
  alertPulse?: boolean;
}

const THEMES = {
  emerald: {
    topBar: 'from-emerald-500 via-emerald-500 to-teal-500',
    cardBg: 'from-emerald-50/90 via-white to-teal-50/40',
    border: 'border-emerald-200/80 hover:border-emerald-300',
    iconBg: 'bg-emerald-600 text-white shadow-emerald-600/25',
    eyebrowText: 'text-emerald-700',
    actionText: 'text-emerald-700',
  },
  amber: {
    topBar: 'from-amber-500 via-orange-400 to-amber-500',
    cardBg: 'from-amber-50/90 via-white to-orange-50/40',
    border: 'border-amber-200/80 hover:border-amber-300',
    iconBg: 'bg-amber-500 text-white shadow-amber-500/25',
    eyebrowText: 'text-amber-800',
    actionText: 'text-amber-800',
  },
  steel: {
    topBar: 'from-[#315B7D] via-sky-500 to-blue-600',
    cardBg: 'from-sky-50/90 via-white to-blue-50/40',
    border: 'border-sky-200/80 hover:border-sky-300',
    iconBg: 'bg-[#315B7D] text-white shadow-[#315B7D]/25',
    eyebrowText: 'text-[#254662]',
    actionText: 'text-[#315B7D]',
  },
  teal: {
    topBar: 'from-[#0F766E] via-teal-500 to-cyan-500',
    cardBg: 'from-teal-50/90 via-white to-cyan-50/40',
    border: 'border-teal-200/80 hover:border-teal-300',
    iconBg: 'bg-[#0F766E] text-white shadow-teal-700/25',
    eyebrowText: 'text-[#0F766E]',
    actionText: 'text-[#0F766E]',
  },
  indigo: {
    topBar: 'from-indigo-500 via-blue-500 to-indigo-600',
    cardBg: 'from-indigo-50/90 via-white to-blue-50/40',
    border: 'border-indigo-200/80 hover:border-indigo-300',
    iconBg: 'bg-indigo-600 text-white shadow-indigo-600/25',
    eyebrowText: 'text-indigo-700',
    actionText: 'text-indigo-700',
  },
  violet: {
    topBar: 'from-violet-500 via-purple-500 to-fuchsia-500',
    cardBg: 'from-violet-50/90 via-white to-purple-50/40',
    border: 'border-violet-200/80 hover:border-violet-300',
    iconBg: 'bg-violet-600 text-white shadow-violet-600/25',
    eyebrowText: 'text-violet-700',
    actionText: 'text-violet-700',
  },
  cyan: {
    topBar: 'from-cyan-600 via-sky-500 to-blue-500',
    cardBg: 'from-cyan-50/85 via-white to-sky-50/40',
    border: 'border-cyan-200/80 hover:border-cyan-300',
    iconBg: 'bg-cyan-700 text-white shadow-cyan-700/25',
    eyebrowText: 'text-cyan-800',
    actionText: 'text-cyan-800',
  },
  rose: {
    topBar: 'from-rose-500 via-red-500 to-orange-500',
    cardBg: 'from-rose-50/95 via-white to-red-50/50',
    border: 'border-rose-200/90 hover:border-rose-300',
    iconBg: 'bg-rose-600 text-white shadow-rose-600/25',
    eyebrowText: 'text-rose-700',
    actionText: 'text-rose-700',
  },
} as const;

export function DashboardPage() {
  const { profile, isOwner, hasPermission } = useAuth();
  const { settings } = useBusiness();

  const [metrics, setMetrics] = useState<DashboardMetrics>(() =>
    computeDashboardMetrics({
      totalCustomers: 0,
      openEnquiries: 0,
      pendingSiteVisits: 0,
      failedSmsCount: 0,
      totalSmsSentCount: 0,
      projects: [],
      quotations: [],
      payments: [],
    }),
  );
  const [recentVisits, setRecentVisits] = useState<
    Array<{ id: string; reference_code: string; service_required: string; status: string; created_at: string }>
  >([]);
  const [recentAudit, setRecentAudit] = useState<
    Array<{ id: string; action: string; entity_type: string; created_at: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const currency = settings?.currency_code || 'GHS';
  const timezone = settings?.timezone || 'Africa/Accra';

  const loadDashboard = useCallback(
    async (isManualRefresh = false) => {
      if (!supabase) return;
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [
        custRes,
        enqRes,
        svRes,
        projRes,
        quotRes,
        payRes,
        smsFailedRes,
        smsSentRes,
        recentSvRes,
        auditRes,
      ] = await Promise.all([
        hasPermission('customer.view')
          ? supabase.from('customers').select('id', { count: 'exact', head: true })
          : Promise.resolve({ count: 0 }),
        hasPermission('enquiry.view')
          ? supabase
              .from('enquiries')
              .select('id', { count: 'exact', head: true })
              .in('status', ['new', 'contacted', 'followup_required'])
          : Promise.resolve({ count: 0 }),
        hasPermission('site_visit.view')
          ? supabase
              .from('site_visit_requests')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'pending_review')
          : Promise.resolve({ count: 0 }),
        hasPermission('project.view')
          ? supabase.from('projects').select('id, status, project_value')
          : Promise.resolve({ data: [] }),
        hasPermission('quotation.view')
          ? supabase.from('quotations').select('id, status')
          : Promise.resolve({ data: [] }),
        isOwner || hasPermission('payment.view')
          ? supabase.from('payments').select('amount, status')
          : Promise.resolve({ data: [] }),
        isOwner || hasPermission('notifications.view_logs')
          ? supabase
              .from('notification_outbox')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'failed')
          : Promise.resolve({ count: 0 }),
        isOwner || hasPermission('notifications.view_logs')
          ? supabase
              .from('notification_outbox')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'sent')
          : Promise.resolve({ count: 0 }),
        hasPermission('site_visit.view')
          ? supabase
              .from('site_visit_requests')
              .select('id, reference_code, service_required, status, created_at')
              .order('created_at', { ascending: false })
              .limit(5)
          : Promise.resolve({ data: [] }),
        isOwner
          ? supabase
              .from('audit_logs')
              .select('id, action, entity_type, created_at')
              .order('created_at', { ascending: false })
              .limit(6)
          : Promise.resolve({ data: [] }),
      ]);

      setMetrics(
        computeDashboardMetrics({
          totalCustomers: (custRes as { count?: number | null }).count || 0,
          openEnquiries: (enqRes as { count?: number | null }).count || 0,
          pendingSiteVisits: (svRes as { count?: number | null }).count || 0,
          failedSmsCount: (smsFailedRes as { count?: number | null }).count || 0,
          totalSmsSentCount: (smsSentRes as { count?: number | null }).count || 0,
          projects:
            (projRes as { data?: Array<{ status: string; project_value: number }> }).data || [],
          quotations: (quotRes as { data?: Array<{ status: string }> }).data || [],
          payments: (payRes as { data?: Array<{ amount: number; status: string }> }).data || [],
        }),
      );
      setRecentVisits((recentSvRes as { data?: typeof recentVisits }).data || []);
      setRecentAudit((auditRes as { data?: typeof recentAudit }).data || []);
      setLoading(false);
      setRefreshing(false);
    },
    [hasPermission, isOwner],
  );

  useEffect(() => {
    loadDashboard();
    if (!supabase) return;
    const channel = supabase
      .channel('dashboard-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_visit_requests' }, () =>
        loadDashboard(),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, () =>
        loadDashboard(),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () =>
        loadDashboard(),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () =>
        loadDashboard(),
      )
      .subscribe();
    return () => {
      supabase?.removeChannel(channel);
    };
  }, [loadDashboard]);

  const collectionRate = safePercent(metrics.verifiedPaymentsTotal, metrics.totalContractValue);
  const totalLiveProjects = metrics.activeProjects + metrics.completedProjects;
  const completionRate = safePercent(metrics.completedProjects, totalLiveProjects);
  const quotationAcceptanceRate = safePercent(metrics.acceptedQuotations, metrics.totalQuotations);

  const ownerCards: DashboardCardItem[] = [
    {
      id: 'verified-payments',
      label: 'Verified Payments Collected',
      value: formatCurrency(metrics.verifiedPaymentsTotal, currency),
      hint:
        metrics.totalContractValue > 0
          ? `${collectionRate}% of contract value collected`
          : 'No contract payments yet',
      to: '/admin/payments',
      icon: Wallet,
      theme: THEMES.emerald,
    },
    {
      id: 'outstanding-balances',
      label: 'Outstanding Project Balances',
      value: formatCurrency(metrics.outstandingTotal, currency),
      hint:
        metrics.pendingPaymentsTotal > 0
          ? `${formatCurrency(metrics.pendingPaymentsTotal, currency)} pending review`
          : 'Balance across active contracts',
      to: '/admin/payments',
      icon: CircleDollarSign,
      theme: THEMES.amber,
    },
    {
      id: 'active-projects',
      label: 'Active Projects',
      value: String(metrics.activeProjects),
      hint:
        metrics.activeProjects === 1
          ? '1 job in workshop or site'
          : `${metrics.activeProjects} ongoing workshop & site jobs`,
      to: '/admin/projects',
      icon: FolderKanban,
      theme: THEMES.steel,
    },
    {
      id: 'completed-projects',
      label: 'Completed Projects',
      value: String(metrics.completedProjects),
      hint:
        totalLiveProjects > 0
          ? `${completionRate}% completion rate`
          : 'Signed-off installations',
      to: '/admin/projects',
      icon: CheckCircle2,
      theme: THEMES.teal,
    },
    {
      id: 'pending-visits',
      label: 'Pending Site Visit Reviews',
      value: String(metrics.pendingSiteVisits),
      hint:
        metrics.pendingSiteVisits > 0
          ? 'Awaiting date confirmation'
          : 'All visit requests reviewed',
      to: '/admin/site-visits',
      icon: CalendarClock,
      theme: THEMES.indigo,
      alertPulse: metrics.pendingSiteVisits > 0,
    },
    {
      id: 'open-enquiries',
      label: 'Open Enquiries',
      value: String(metrics.openEnquiries),
      hint:
        metrics.openEnquiries > 0
          ? 'Leads awaiting follow-up'
          : 'Inbox clear — 0 open leads',
      to: '/admin/enquiries',
      icon: MessageSquare,
      theme: THEMES.violet,
    },
    {
      id: 'registered-customers',
      label: 'Registered Customers',
      value: String(metrics.totalCustomers),
      hint: 'Verified client records',
      to: '/admin/customers',
      icon: Users,
      theme: THEMES.cyan,
    },
    {
      id: 'sms-deliveries',
      label: 'Failed SMS Deliveries',
      value: String(metrics.failedSmsCount),
      hint:
        metrics.failedSmsCount > 0
          ? 'Check SasuSync outbox logs'
          : `${metrics.totalSmsSentCount} SMS dispatches healthy`,
      to: '/admin/notifications',
      icon: BellRing,
      theme: metrics.failedSmsCount > 0 ? THEMES.rose : THEMES.emerald,
      alertPulse: metrics.failedSmsCount > 0,
    },
  ];

  const seniorCards: DashboardCardItem[] = [
    hasPermission('enquiry.view') && {
      id: 'open-enquiries',
      label: 'Open Enquiries',
      value: String(metrics.openEnquiries),
      hint: 'New or follow-up enquiries',
      to: '/admin/enquiries',
      icon: MessageSquare,
      theme: THEMES.violet,
    },
    hasPermission('site_visit.view') && {
      id: 'pending-visits',
      label: 'Pending Site Visit Reviews',
      value: String(metrics.pendingSiteVisits),
      hint: 'Visits awaiting confirmation',
      to: '/admin/site-visits',
      icon: CalendarClock,
      theme: THEMES.indigo,
      alertPulse: metrics.pendingSiteVisits > 0,
    },
    hasPermission('quotation.view') && {
      id: 'issued-quotations',
      label: 'Issued Quotations',
      value: String(metrics.issuedQuotations),
      hint: `${metrics.acceptedQuotations} client-accepted quote(s)`,
      to: '/admin/quotations',
      icon: FileSpreadsheet,
      theme: THEMES.cyan,
    },
    hasPermission('project.view') && {
      id: 'active-projects',
      label: 'Active Projects',
      value: String(metrics.activeProjects),
      hint: `${metrics.completedProjects} completed job(s)`,
      to: '/admin/projects',
      icon: FolderKanban,
      theme: THEMES.steel,
    },
    hasPermission('customer.view') && {
      id: 'registered-customers',
      label: 'Registered Customers',
      value: String(metrics.totalCustomers),
      hint: 'Authorized client records',
      to: '/admin/customers',
      icon: Users,
      theme: THEMES.teal,
    },
    hasPermission('payment.view') && {
      id: 'verified-payments',
      label: 'Verified Payments',
      value: formatCurrency(metrics.verifiedPaymentsTotal, currency),
      hint: 'Recorded & verified receipts',
      to: '/admin/payments',
      icon: Wallet,
      theme: THEMES.emerald,
    },
  ].filter(Boolean) as DashboardCardItem[];

  const cards = isOwner ? ownerCards : seniorCards;

  const quickActions = [
    hasPermission('site_visit.view') && {
      label: 'Site Visits',
      to: '/admin/site-visits',
      icon: CalendarClock,
    },
    hasPermission('enquiry.view') && {
      label: 'Enquiries',
      to: '/admin/enquiries',
      icon: MessageSquare,
    },
    hasPermission('quotation.view') && {
      label: 'Quotations',
      to: '/admin/quotations',
      icon: FileSpreadsheet,
    },
    hasPermission('project.view') && {
      label: 'Projects',
      to: '/admin/projects',
      icon: FolderKanban,
    },
    (isOwner || hasPermission('reports.view_operational') || hasPermission('reports.view_financial')) && {
      label: 'Reports',
      to: '/admin/reports',
      icon: TrendingUp,
    },
  ].filter(Boolean) as Array<{ label: string; to: string; icon: ComponentType<{ className?: string }> }>;

  const showPipelineCard =
    isOwner || hasPermission('project.view') || hasPermission('quotation.view') || hasPermission('payment.view');
  const showOperationsCard =
    isOwner || hasPermission('site_visit.view') || hasPermission('enquiry.view') || hasPermission('customer.view');

  return (
    <AdminLayout
      title={isOwner ? 'Owner Dashboard' : 'Operational Dashboard'}
      actions={
        <button
          type="button"
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1E293B] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-xs transition-all disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#315B7D] ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Refresh Live Data'}</span>
          <span className="sm:hidden">{refreshing ? 'Syncing' : 'Refresh'}</span>
        </button>
      }
    >
      <div className="space-y-8">
        {/* Executive Architectural Command Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-[#1E293B] text-white p-6 sm:p-8 shadow-[0_20px_45px_-24px_rgba(15,23,42,0.55)] animate-hero-up">
          <div
            className="pointer-events-none absolute inset-0 architectural-grid-bg"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-20 -top-24 w-80 h-80 rounded-full bg-[#315B7D]/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -left-16 -bottom-24 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live Database Sync
                </span>
                <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-200">
                  {isOwner ? 'Owner Executive Suite' : 'Operational Workspace'}
                </span>
                <span className="text-[11px] font-medium text-slate-300">
                  Timezone: {timezone}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {profile?.full_name ? `Welcome back, ${profile.full_name}` : 'Operations Overview'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {isOwner
                  ? 'Real-time commercial performance, active glazing fabrication, payment collections, and security telemetry sourced live from PostgreSQL.'
                  : 'Real-time operational metrics scoped strictly to your individually granted module permissions.'}
              </p>
            </div>

            {quickActions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.to}
                      to={act.to}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5"
                    >
                      <Icon className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                      <span>{act.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Colorful Animated KPI Grid */}
        {cards.length === 0 ? (
          <EmptyState
            title="No dashboard modules assigned"
            description="Your portal account is active, but no operational modules have been granted yet."
          />
        ) : (
          <section aria-label="Key business metrics">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {cards.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.id}
                    to={card.to}
                    style={{ animationDelay: `${idx * 55}ms` }}
                    className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br ${card.theme.cardBg} ${card.theme.border} shadow-[0_10px_28px_-20px_rgba(15,23,42,0.22)] hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,0.28)] hover:-translate-y-1 transition-all duration-300 flex flex-col animate-hero-up`}
                  >
                    {/* Top vibrant gradient accent stripe */}
                    <div className={`h-1.5 w-full bg-gradient-to-r ${card.theme.topBar}`} />

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="space-y-1 min-w-0">
                          <p
                            className={`text-[11px] font-bold uppercase tracking-wider leading-snug ${card.theme.eyebrowText}`}
                          >
                            {card.label}
                          </p>
                          <p className="text-xl xl:text-[21px] font-extrabold tracking-tight text-[#0F172A] tabular-nums whitespace-nowrap pt-1">
                            {loading ? (
                              <span className="inline-block h-7 w-24 rounded-md bg-slate-200/80 animate-pulse" />
                            ) : (
                              card.value
                            )}
                          </p>
                        </div>

                        <div
                          className={`relative w-10 h-10 rounded-xl ${card.theme.iconBg} shadow-md flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}
                        >
                          <Icon className="w-5 h-5" aria-hidden="true" />
                          {card.alertPulse && !loading && (
                            <span
                              className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border-2 border-white animate-ping"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#475569] truncate">{card.hint}</p>
                        <ArrowUpRight
                          className={`w-4 h-4 shrink-0 ${card.theme.actionText} transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Real-Data Visual Analytics Strip */}
        {(showPipelineCard || showOperationsCard) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {showPipelineCard && (
              <Reveal direction="left">
                <section className="h-full bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.18)] space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#315B7D] to-sky-500 text-white flex items-center justify-center shadow-sm">
                        <TrendingUp className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1E293B]">
                          Project &amp; Financial Pipeline
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Calculated directly from active contracts, quotes, and payments
                        </p>
                      </div>
                    </div>
                    {hasPermission('project.view') && (
                      <Link
                        to="/admin/projects"
                        className="text-xs font-semibold text-[#315B7D] hover:underline whitespace-nowrap"
                      >
                        Open projects
                      </Link>
                    )}
                  </div>

                  <div className="space-y-4">
                    {(isOwner || hasPermission('payment.view')) && (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-50/80 via-white to-teal-50/60 border border-emerald-200/70 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[#1E293B]">Verified Payment Collection Ratio</span>
                          <span className="text-emerald-700 tabular-nums font-bold">
                            {loading ? '—' : `${collectionRate}%`}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700 ease-out"
                            style={{ width: `${loading ? 0 : collectionRate}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] tabular-nums">
                          <span>
                            Collected: <strong className="text-[#0F172A]">{formatCurrency(metrics.verifiedPaymentsTotal, currency)}</strong>
                          </span>
                          <span>
                            Contract Total: <strong className="text-[#0F172A]">{formatCurrency(metrics.totalContractValue, currency)}</strong>
                          </span>
                        </div>
                      </div>
                    )}

                    {hasPermission('project.view') && (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-sky-50/80 via-white to-indigo-50/50 border border-sky-200/70 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[#1E293B]">Installation Handover Progress</span>
                          <span className="text-[#315B7D] tabular-nums font-bold">
                            {loading ? '—' : `${metrics.completedProjects} / ${totalLiveProjects} completed`}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#315B7D] to-cyan-500 transition-all duration-700 ease-out"
                            style={{ width: `${loading ? 0 : completionRate}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#475569] tabular-nums">
                          <span>Active: {metrics.activeProjects}</span>
                          <span>Completed: {metrics.completedProjects}</span>
                          <span>Cancelled: {metrics.cancelledProjects}</span>
                        </div>
                      </div>
                    )}

                    {hasPermission('quotation.view') && (
                      <div className="p-4 rounded-xl bg-gradient-to-r from-violet-50/75 via-white to-indigo-50/50 border border-violet-200/70 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[#1E293B]">Quotation Acceptance Rate</span>
                          <span className="text-violet-700 tabular-nums font-bold">
                            {loading ? '—' : `${quotationAcceptanceRate}%`}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-700 ease-out"
                            style={{ width: `${loading ? 0 : quotationAcceptanceRate}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#475569] tabular-nums">
                          <span>Issued / Viewed: {metrics.issuedQuotations}</span>
                          <span>Accepted: {metrics.acceptedQuotations}</span>
                          <span>Total Quotes: {metrics.totalQuotations}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </Reveal>
            )}

            {showOperationsCard && (
              <Reveal direction="right">
                <section className="h-full bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.18)] flex flex-col justify-between gap-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
                        <Activity className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1E293B]">
                          Customer Intake &amp; Operations Queue
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Live summary of customer enquiries, visits, and SMS alerts
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    {hasPermission('site_visit.view') && (
                      <Link
                        to="/admin/site-visits"
                        className="p-4 rounded-xl bg-indigo-50/80 border border-indigo-200/80 hover:border-indigo-300 transition-all hover:-translate-y-0.5"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          Site Visits Pending
                        </p>
                        <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                          {loading ? '—' : metrics.pendingSiteVisits}
                        </p>
                      </Link>
                    )}

                    {hasPermission('enquiry.view') && (
                      <Link
                        to="/admin/enquiries"
                        className="p-4 rounded-xl bg-violet-50/80 border border-violet-200/80 hover:border-violet-300 transition-all hover:-translate-y-0.5"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                          Open Enquiries
                        </p>
                        <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                          {loading ? '—' : metrics.openEnquiries}
                        </p>
                      </Link>
                    )}

                    {hasPermission('customer.view') && (
                      <Link
                        to="/admin/customers"
                        className="p-4 rounded-xl bg-cyan-50/80 border border-cyan-200/80 hover:border-cyan-300 transition-all hover:-translate-y-0.5"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-800">
                          Clients Registered
                        </p>
                        <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                          {loading ? '—' : metrics.totalCustomers}
                        </p>
                      </Link>
                    )}

                    {(isOwner || hasPermission('notifications.view_logs')) && (
                      <Link
                        to="/admin/notifications"
                        className={`p-4 rounded-xl border transition-all hover:-translate-y-0.5 ${
                          metrics.failedSmsCount > 0
                            ? 'bg-rose-50/90 border-rose-200 hover:border-rose-300'
                            : 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-300'
                        }`}
                      >
                        <p
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            metrics.failedSmsCount > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          SasuSync Sent / Failed
                        </p>
                        <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                          {loading
                            ? '—'
                            : `${metrics.totalSmsSentCount} / ${metrics.failedSmsCount}`}
                        </p>
                      </Link>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#475569]">
                      Realtime subscriptions active for enquiries, visits, projects &amp; payments.
                    </p>
                    {hasPermission('site_visit.view') && (
                      <Link
                        to="/admin/site-visits"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:underline"
                      >
                        <span>Review Schedule</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </section>
              </Reveal>
            )}
          </div>
        )}

        {/* Recent Site Visits & Owner Security Audit Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {hasPermission('site_visit.view') && (
            <Reveal delayMs={80}>
              <section className="h-full bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.18)] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                      <CalendarClock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-bold text-[#1E293B]">Recent Site Visit Requests</h2>
                  </div>
                  <Link
                    to="/admin/site-visits"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#315B7D] hover:underline"
                  >
                    <span>Manage all</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : recentVisits.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center space-y-2">
                    <CalendarClock className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[#1E293B]">
                      No site visit requests recorded yet
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Incoming public measurement bookings will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {recentVisits.map((sv) => (
                      <Link
                        key={sv.id}
                        to="/admin/site-visits"
                        className="p-3.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] hover:bg-white hover:border-indigo-300 transition-all flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E293B] truncate">
                            <span className="font-mono text-xs text-indigo-700 mr-1.5">
                              {sv.reference_code}
                            </span>
                            {sv.service_required}
                          </p>
                          <p className="text-xs text-[#64748B] tabular-nums mt-0.5">
                            {formatBusinessDateTime(sv.created_at)}
                          </p>
                        </div>
                        <StatusLabel status={sv.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </Reveal>
          )}

          {isOwner && (
            <Reveal delayMs={140}>
              <section className="h-full bg-white border border-slate-200 rounded-2xl p-6 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.18)] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#1E293B] text-white flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h2 className="text-base font-bold text-[#1E293B]">Owner Security Audit Feed</h2>
                  </div>
                  <Link
                    to="/admin/settings"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#315B7D] hover:underline"
                  >
                    <span>Full audit log</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {loading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : recentAudit.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center space-y-2">
                    <ShieldCheck className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[#1E293B]">
                      No security audit events logged yet
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Account actions, role grants, and critical updates are audited here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentAudit.map((a) => (
                      <div
                        key={a.id}
                        className="p-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded bg-[#1E293B] text-white font-mono text-[10px] uppercase shrink-0">
                            {a.entity_type}
                          </span>
                          <span className="font-semibold text-[#1E293B] truncate">{a.action}</span>
                        </div>
                        <span className="text-[#64748B] tabular-nums shrink-0">
                          {formatBusinessDateTime(a.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </Reveal>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
