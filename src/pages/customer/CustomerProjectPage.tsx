import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Lock, ShieldAlert } from 'lucide-react';
import { Lightbox, type LightboxImage } from '../../components/ui/Lightbox';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { SupabaseConfigNotice } from '../../components/ui/SupabaseConfigNotice';
import { usePageSeo } from '../../lib/seo';
import { invokeEdgeFunction, isSupabaseConfigured } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';

interface CustomerProjectResponse {
  business: { company_name: string; primary_phone: string; email: string } | null;
  project: {
    project_number: string;
    project_name: string;
    project_description: string;
    project_location: string;
    current_stage: string;
    status: string;
    start_date: string | null;
    expected_completion_date: string | null;
    actual_completion_date: string | null;
    customers: { full_name: string };
  };
  milestones: Array<{
    id: string;
    title: string;
    stage_name: string;
    due_date: string | null;
    completed_at: string | null;
    is_completed: boolean;
  }>;
  updates: Array<{
    id: string;
    update_type: string;
    title: string;
    body: string;
    created_at: string;
  }>;
  photos: Array<{
    id: string;
    caption: string | null;
    url: string | null;
  }>;
}

export function CustomerProjectPage() {
  const { secureToken = '' } = useParams();
  const [data, setData] = useState<CustomerProjectResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  usePageSeo({
    title: 'Project Progress Tracking',
    description: 'Customer project progress portal.',
    noIndex: true,
  });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    invokeEdgeFunction<CustomerProjectResponse>('customer-portal', {
      token: secureToken,
      action: 'view',
    })
      .then((res) => setData(res))
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : 'Unable to verify project link.'))
      .finally(() => setLoading(false));
  }, [secureToken]);

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] p-6 flex items-center justify-center">
        <div className="max-w-xl w-full space-y-4">
          <SupabaseConfigNotice context="Customer project tracking links verify secure tokens via Supabase Edge Functions." />
          <div className="text-center">
            <a href="/" className="text-xs font-medium text-[#315B7D] hover:underline">
              Return to Public Website
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-[#64748B]">Loading project tracking portal...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" />
          <h1 className="text-lg font-bold text-[#1E293B]">Access Unavailable</h1>
          <p className="text-sm text-[#64748B]">{errorMsg}</p>
          <div className="pt-2">
            <a href="/" className="text-xs font-semibold text-[#315B7D] hover:underline">
              Return to Public Website
            </a>
          </div>
        </div>
      </div>
    );
  }

  const { business, project, milestones, updates, photos } = data;
  const lightboxImages: LightboxImage[] = photos
    .filter((p) => p.url)
    .map((p) => ({ url: p.url!, title: project.project_name, caption: p.caption }));

  return (
    <div className="min-h-screen bg-[#F1F5F9] py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Customer Project Tracking
              </p>
              <h1 className="text-2xl font-bold text-[#1E293B] mt-1">{project.project_name}</h1>
              <p className="text-xs text-[#64748B] mt-1">
                {project.project_number} · {project.project_location} · Client:{' '}
                {project.customers.full_name}
              </p>
            </div>
            <div className="sm:text-right space-y-1">
              <StatusLabel status={project.status} />
              <p className="text-sm font-semibold text-[#315B7D]">{project.current_stage}</p>
            </div>
          </div>

          <p className="text-sm text-[#64748B]">{project.project_description}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
            <div className="border border-slate-200 rounded-md p-3 bg-[#F1F5F9]/40">
              <p className="text-xs text-[#64748B]">Start Date</p>
              <p className="font-semibold tabular-nums mt-0.5">{project.start_date || 'Pending'}</p>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-[#F1F5F9]/40">
              <p className="text-xs text-[#64748B]">Expected Completion</p>
              <p className="font-semibold tabular-nums mt-0.5">
                {project.expected_completion_date || 'Scheduled'}
              </p>
            </div>
            <div className="border border-slate-200 rounded-md p-3 bg-[#F1F5F9]/40">
              <p className="text-xs text-[#64748B]">Contractor Contact</p>
              <p className="font-semibold tabular-nums mt-0.5">
                {business?.primary_phone || business?.company_name || '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E293B]">Project Milestones</h2>
            {milestones.length === 0 ? (
              <p className="text-sm text-[#64748B]">No customer-visible milestones published yet.</p>
            ) : (
              <ul className="space-y-3">
                {milestones.map((m) => (
                  <li key={m.id} className="flex items-start gap-3 text-sm">
                    {m.is_completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className="font-semibold text-[#1E293B]">{m.title}</p>
                      <p className="text-xs text-[#64748B]">
                        {m.stage_name}
                        {m.due_date ? ` · Target: ${m.due_date}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E293B]">Progress Updates</h2>
            {updates.length === 0 ? (
              <p className="text-sm text-[#64748B]">No progress updates published yet.</p>
            ) : (
              <div className="space-y-4">
                {updates.map((u) => (
                  <div key={u.id} className="border-b border-slate-100 pb-3 last:border-b-0">
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {formatBusinessDateTime(u.created_at)}
                    </p>
                    <p className="text-sm font-semibold text-[#1E293B] mt-0.5">{u.title}</p>
                    <p className="text-sm text-[#64748B] mt-1">{u.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {lightboxImages.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1E293B]">Approved Site Photographs</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {lightboxImages.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setLightboxIdx(i)}
                  className="aspect-[4/3] rounded-md overflow-hidden border border-slate-200 bg-[#F1F5F9]"
                >
                  <img
                    src={img.url}
                    alt={img.caption || project.project_name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-105 transition-transform"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <Lightbox
        images={lightboxImages}
        activeIndex={lightboxIdx}
        onChangeIndex={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />
    </div>
  );
}
