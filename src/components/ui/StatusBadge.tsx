import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';

const STATUS_STYLE: Record<string, { textClass: string; icon: 'success' | 'warning' | 'error' | 'neutral' }> = {
  active: { textClass: 'text-[#16A34A]', icon: 'success' },
  approved: { textClass: 'text-[#16A34A]', icon: 'success' },
  accepted: { textClass: 'text-[#16A34A]', icon: 'success' },
  confirmed: { textClass: 'text-[#16A34A]', icon: 'success' },
  completed: { textClass: 'text-[#16A34A]', icon: 'success' },
  verified: { textClass: 'text-[#16A34A]', icon: 'success' },
  delivered: { textClass: 'text-[#16A34A]', icon: 'success' },
  converted: { textClass: 'text-[#16A34A]', icon: 'success' },
  published: { textClass: 'text-[#16A34A]', icon: 'success' },

  pending: { textClass: 'text-[#D97706]', icon: 'warning' },
  pending_review: { textClass: 'text-[#D97706]', icon: 'warning' },
  under_review: { textClass: 'text-[#D97706]', icon: 'warning' },
  followup_required: { textClass: 'text-[#D97706]', icon: 'warning' },
  rescheduled: { textClass: 'text-[#D97706]', icon: 'warning' },
  revision_required: { textClass: 'text-[#D97706]', icon: 'warning' },
  revision_requested: { textClass: 'text-[#D97706]', icon: 'warning' },
  delayed: { textClass: 'text-[#D97706]', icon: 'warning' },
  queued: { textClass: 'text-[#D97706]', icon: 'warning' },
  sms_queued: { textClass: 'text-[#D97706]', icon: 'warning' },

  rejected: { textClass: 'text-[#DC2626]', icon: 'error' },
  cancelled: { textClass: 'text-[#DC2626]', icon: 'error' },
  declined: { textClass: 'text-[#DC2626]', icon: 'error' },
  failed: { textClass: 'text-[#DC2626]', icon: 'error' },
  expired: { textClass: 'text-[#DC2626]', icon: 'error' },
  reversed: { textClass: 'text-[#DC2626]', icon: 'error' },
  terminated: { textClass: 'text-[#DC2626]', icon: 'error' },
};

export function StatusLabel({ status }: { status: string }) {
  const key = status.toLowerCase();
  const cfg = STATUS_STYLE[key] || { textClass: 'text-[#315B7D]', icon: 'neutral' };
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const Icon =
    cfg.icon === 'success'
      ? CheckCircle2
      : cfg.icon === 'warning'
        ? Clock
        : cfg.icon === 'error'
          ? XCircle
          : AlertCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.textClass} whitespace-nowrap`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
