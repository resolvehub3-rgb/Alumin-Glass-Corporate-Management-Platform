export interface DashboardMetrics {
  totalCustomers: number;
  openEnquiries: number;
  pendingSiteVisits: number;
  activeProjects: number;
  completedProjects: number;
  cancelledProjects: number;
  issuedQuotations: number;
  acceptedQuotations: number;
  totalQuotations: number;
  verifiedPaymentsTotal: number;
  pendingPaymentsTotal: number;
  totalContractValue: number;
  outstandingTotal: number;
  failedSmsCount: number;
  totalSmsSentCount: number;
}

export interface ProjectSummaryRow {
  status: string;
  project_value: number;
}

export interface QuotationSummaryRow {
  status: string;
}

export interface PaymentSummaryRow {
  amount: number;
  status: string;
}

export interface DashboardCountsInput {
  totalCustomers: number;
  openEnquiries: number;
  pendingSiteVisits: number;
  failedSmsCount: number;
  totalSmsSentCount: number;
  projects: ProjectSummaryRow[];
  quotations: QuotationSummaryRow[];
  payments: PaymentSummaryRow[];
}

export function computeDashboardMetrics(input: DashboardCountsInput): DashboardMetrics {
  const activeProjects = input.projects.filter((p) => p.status === 'active').length;
  const completedProjects = input.projects.filter((p) => p.status === 'completed').length;
  const cancelledProjects = input.projects.filter((p) => p.status === 'cancelled').length;
  const totalContractValue = input.projects
    .filter((p) => p.status !== 'cancelled')
    .reduce((sum, p) => sum + Math.max(0, Number(p.project_value || 0)), 0);

  const issuedQuotations = input.quotations.filter((q) =>
    ['issued', 'viewed'].includes(q.status),
  ).length;
  const acceptedQuotations = input.quotations.filter((q) => q.status === 'accepted').length;

  const verifiedPaymentsTotal = input.payments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + Math.max(0, Number(p.amount || 0)), 0);

  const pendingPaymentsTotal = input.payments
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + Math.max(0, Number(p.amount || 0)), 0);

  const outstandingTotal = Math.max(0, totalContractValue - verifiedPaymentsTotal);

  return {
    totalCustomers: Math.max(0, input.totalCustomers),
    openEnquiries: Math.max(0, input.openEnquiries),
    pendingSiteVisits: Math.max(0, input.pendingSiteVisits),
    activeProjects,
    completedProjects,
    cancelledProjects,
    issuedQuotations,
    acceptedQuotations,
    totalQuotations: input.quotations.length,
    verifiedPaymentsTotal,
    pendingPaymentsTotal,
    totalContractValue,
    outstandingTotal,
    failedSmsCount: Math.max(0, input.failedSmsCount),
    totalSmsSentCount: Math.max(0, input.totalSmsSentCount),
  };
}

export function safePercent(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0 || part <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((part / whole) * 100));
}
