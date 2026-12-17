import { Database } from 'lucide-react';

export function SupabaseConfigNotice({ context }: { context: string }) {
  return (
    <div className="border border-slate-200 bg-[#F1F5F9] rounded-lg p-6 flex items-start gap-4">
      <div className="w-10 h-10 rounded-md bg-white border border-slate-200 flex items-center justify-center text-[#315B7D] shrink-0">
        <Database className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-sm font-bold text-[#1E293B]">Supabase Connection Required</h3>
        <p className="text-sm text-[#64748B]">
          {context} Connect your Supabase project by setting{' '}
          <code className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-xs text-[#1E293B]">
            VITE_SUPABASE_URL
          </code>{' '}
          and{' '}
          <code className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-xs text-[#1E293B]">
            VITE_SUPABASE_ANON_KEY
          </code>
          , then apply the migrations in <code className="text-xs">supabase/migrations/</code>.
        </p>
      </div>
    </div>
  );
}
