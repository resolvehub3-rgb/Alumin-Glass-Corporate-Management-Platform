export type QuotationStatus =
  | 'draft'
  | 'under_review'
  | 'approved'
  | 'issued'
  | 'viewed'
  | 'accepted'
  | 'declined'
  | 'revision_requested'
  | 'expired';

const QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  draft: ['under_review'],
  under_review: ['approved', 'draft'],
  approved: ['issued'],
  issued: ['viewed', 'accepted', 'declined', 'revision_requested', 'expired'],
  viewed: ['accepted', 'declined', 'revision_requested', 'expired'],
  accepted: [],
  declined: [],
  revision_requested: ['draft'],
  expired: [],
};

export function canTransitionQuotationStatus(from: QuotationStatus, to: QuotationStatus): boolean {
  return QUOTATION_TRANSITIONS[from]?.includes(to) ?? false;
}

export type InspectionStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'revision_required';

const INSPECTION_TRANSITIONS: Record<InspectionStatus, InspectionStatus[]> = {
  draft: ['submitted'],
  submitted: ['under_review', 'approved', 'revision_required'],
  under_review: ['approved', 'revision_required'],
  approved: [],
  revision_required: ['submitted'],
};

export function canTransitionInspectionStatus(from: InspectionStatus, to: InspectionStatus): boolean {
  return INSPECTION_TRANSITIONS[from]?.includes(to) ?? false;
}

export function interpolateSmsTemplate(
  template: string,
  variables: Record<string, string | null | undefined>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}

export function buildEmployeeAssignmentSms(params: {
  template?: string;
  employeeName: string;
  companyName: string;
  projectName: string;
  location: string;
  reportingDate: string;
  reportingTime: string;
  responsibility: string;
}): string {
  const defaultTemplate =
    'Dear {{employee_name}}, You have officially been assigned to a project by {{company_name}}. Project: {{project_name}}. Location: {{location}}. Reporting Date: {{reporting_date}}. Reporting Time: {{reporting_time}}. Your Responsibility: {{responsibility}}. You are expected to make yourself available and report to the specified location at the stated time. Please take note of this assignment and make the necessary arrangements to attend. For clarification, contact your supervisor. Thank you.';

  return interpolateSmsTemplate(params.template || defaultTemplate, {
    employee_name: params.employeeName,
    company_name: params.companyName,
    project_name: params.projectName,
    location: params.location,
    reporting_date: params.reportingDate,
    reporting_time: params.reportingTime,
    responsibility: params.responsibility,
  });
}

export function formatBusinessDateTime(
  utcIsoString: string | null | undefined,
  timezone = 'Africa/Accra',
  includeTime = true,
): string {
  if (!utcIsoString) return '—';
  const date = new Date(utcIsoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  }).format(date);
}
