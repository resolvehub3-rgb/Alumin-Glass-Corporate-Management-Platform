import type { ReactNode } from 'react';
import { FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="border border-slate-200 bg-[#F1F5F9]/60 rounded-lg px-6 py-12 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-md bg-white border border-slate-200 flex items-center justify-center text-[#315B7D]">
        <FolderOpen className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-[#1E293B]">{title}</h3>
      <p className="text-sm text-[#64748B] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
