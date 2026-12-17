import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, Compass, Eye, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Reveal } from '../../components/ui/Reveal';
import { Lightbox, type LightboxImage } from '../../components/ui/Lightbox';
import { Modal } from '../../components/ui/Modal';
import { useBusiness } from '../../contexts/BusinessContext';
import { supabase } from '../../lib/supabase';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';
import type { PortfolioProject } from '../../types/database';

const INSPECTION_STAGES = [
  {
    code: '01',
    title: 'Pre-Cut Site Verification',
    summary:
      'Every project archive record begins with verified structural opening checks, laser plumb measurements, and wind-load or glazing clearance notes prior to material cutting.',
    checks: [
      'Laser-verified masonry and steel opening dimensions',
      'Sill level and drainage slope validation',
      'Profile gauge and glass thickness confirmation',
    ],
    icon: Compass,
  },
  {
    code: '02',
    title: 'Frame Alignment & Glazing Fit',
    summary:
      'Workshop-fabricated sections are dry-fitted, anchored plumb and square on-site, and fitted with structural gaskets, thermal breaks, and multi-point hardware.',
    checks: [
      'Plumb and square corner joint alignment checks',
      'EPDM gasket compression and perimeter weathering seal',
      'Smooth sliding track, hinge, and lock actuation testing',
    ],
    icon: ShieldCheck,
  },
  {
    code: '03',
    title: 'Before & After Handover Audit',
    summary:
      'Completed installations are photographed alongside pre-installation opening states and published with customer sign-off and milestone clearance records.',
    checks: [
      'Before-and-after site elevation photographic comparison',
      'Glass clarity, surface finish, and protective film removal',
      'Client handover walk-through and maintenance briefing',
    ],
    icon: CheckCircle2,
  },
] as const;

export function ProjectsPage() {
  const { settings } = useBusiness();
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [category, setCategory] = useState('All');
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const projectsTitle = `Completed Aluminium & Glass Projects | ${companyName}`;
  const projectsDesc =
    'Browse completed commercial and residential curtain wall, aluminium window, door, partition, and tempered glass railing installations.';

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/projects',
        pageTitle: projectsTitle,
        pageDescription: projectsDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Completed Projects', path: '/projects' },
        ],
        projects,
      }),
    [projectsTitle, projectsDesc, settings, projects],
  );

  usePageSeo({
    title: projectsTitle,
    description: projectsDesc,
    siteName: companyName,
    keywords:
      'aluminium installation portfolio, curtain wall projects, glass partition projects, commercial glazing portfolio, completed glass railings',
    image: projects[0]?.main_image_url || '/src/assets/images/hero_curtain_wall_1797388285861.jpg',
    jsonLd,
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from('portfolio_projects')
      .select('*, portfolio_images(*)')
      .eq('is_published', true)
      .order('display_order')
      .then(({ data }) => {
        setProjects((data as PortfolioProject[]) || []);
        setLoading(false);
      });
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(projects.map((p) => p.category)))],
    [projects],
  );

  const filtered = useMemo(
    () => (category === 'All' ? projects : projects.filter((p) => p.category === category)),
    [projects, category],
  );

  const activeStage = INSPECTION_STAGES[activeStageIdx] || INSPECTION_STAGES[0];
  const ActiveStageIcon = activeStage.icon;

  const openProjectGallery = (proj: PortfolioProject) => {
    const imgs: LightboxImage[] = [];
    if (proj.main_image_url) {
      imgs.push({ url: proj.main_image_url, title: proj.title, caption: 'Main Project View' });
    }
    if (proj.before_image_url) {
      imgs.push({ url: proj.before_image_url, title: proj.title, caption: 'Before Installation' });
    }
    if (proj.after_image_url) {
      imgs.push({ url: proj.after_image_url, title: proj.title, caption: 'After Installation' });
    }
    (proj.portfolio_images || []).forEach((pi) => {
      imgs.push({ url: pi.image_url, title: proj.title, caption: pi.caption });
    });

    if (imgs.length > 0) {
      setLightboxImages(imgs);
      setLightboxIdx(0);
    } else {
      setSelectedProject(proj);
    }
  };

  return (
    <PublicLayout>
      {/* Charcoal Architectural Split Header Band */}
      <section className="relative bg-[#1E293B] text-white border-b border-slate-800 overflow-hidden architectural-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 animate-hero-up space-y-4">
              <div className="flex items-center gap-3">
                <span className="h-[2px] w-8 bg-[#315B7D] animate-line-extend" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-300">
                  Built Work &amp; Portfolio
                </p>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
                Completed Aluminium &amp; Glass Projects
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Inspect verified framing tolerances, glazing clarity, and architectural detailing
                across our completed commercial and residential installations.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  to="/request-site-visit"
                  className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors"
                >
                  <span>Request a Site Visit</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/services"
                  className="px-5 py-2.5 text-sm font-semibold text-white border border-slate-600 hover:bg-slate-800 rounded-md transition-colors"
                >
                  Explore Systems
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative rounded-xl overflow-hidden border border-slate-700/80 shadow-2xl aspect-[16/10] bg-slate-900">
                <img
                  src="/src/assets/images/hero_curtain_wall_1797388285861.jpg"
                  alt="Architectural aluminium curtain wall and glazing installation"
                  className="w-full h-full object-cover animate-ken-burns"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">
                    Curtain Wall &amp; Facade Glazing
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">
                    Verified Architectural Alignment &amp; Handover
                  </p>
                </div>
              </div>
            </div>
          </div>

          {categories.length > 1 && (
            <div className="mt-10 flex flex-wrap gap-2 pt-6 border-t border-slate-700/80">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-all duration-200 ${
                    category === cat
                      ? 'bg-[#315B7D] text-white shadow-sm'
                      : 'bg-slate-800/80 text-slate-300 border border-slate-700 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Main Portfolio Grid */}
      <section className="py-12 lg:py-16 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <Reveal direction="scale">
              <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-[0_14px_35px_-24px_rgba(15,23,42,0.18)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#315B7D]">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                    <span>Project Archive</span>
                  </div>
                  <h2 className="text-xl font-bold text-[#1E293B]">
                    No portfolio projects published yet
                  </h2>
                  <p className="text-sm text-[#64748B] leading-relaxed">
                    Completed project photographs, before-and-after comparisons, and installation
                    summaries will appear here once uploaded and published from the company
                    Management Portal.
                  </p>
                </div>
                <div className="lg:col-span-5 flex flex-wrap sm:flex-nowrap lg:justify-end gap-3">
                  <Link
                    to="/request-site-visit"
                    className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors whitespace-nowrap"
                  >
                    <span>Request Site Visit</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    to="/services"
                    className="px-5 py-2.5 text-sm font-semibold text-[#1E293B] bg-[#F1F5F9] hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                  >
                    View Services
                  </Link>
                </div>
              </div>
            </Reveal>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((proj, idx) => (
                <Reveal key={proj.id} delayMs={idx * 65}>
                  <article className="group border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col h-full shadow-[0_10px_30px_-22px_rgba(15,23,42,0.2)] hover:shadow-[0_20px_45px_-22px_rgba(15,23,42,0.25)] hover:-translate-y-1 transition-all duration-300">
                    <div className="relative aspect-[4/3] bg-[#F1F5F9] overflow-hidden">
                      {proj.main_image_url ? (
                        <img
                          src={proj.main_image_url}
                          alt={proj.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#64748B]">
                          No photograph uploaded
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => openProjectGallery(proj)}
                        aria-label={`Inspect ${proj.title}`}
                        className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/60 transition-colors duration-300 flex flex-col justify-end p-5 text-left opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <span className="text-xs text-slate-200">{proj.category}</span>
                        <span className="text-base font-bold text-white mt-0.5">{proj.title}</span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white mt-2">
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" /> View Project Gallery
                        </span>
                      </button>
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <p className="text-xs text-[#64748B]">
                        {proj.category}
                        {proj.location ? ` · ${proj.location}` : ''}
                        {proj.completion_date ? ` · ${proj.completion_date}` : ''}
                      </p>
                      <h2 className="text-base font-bold text-[#1E293B] mt-1">{proj.title}</h2>
                      <p className="text-sm text-[#64748B] mt-2 line-clamp-3 flex-1 leading-relaxed">
                        {proj.description}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedProject(proj)}
                        className="mt-4 pt-3 border-t border-slate-100 text-left text-xs font-semibold text-[#315B7D] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Read project details</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Installation Quality & Handover Protocol */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="max-w-2xl mb-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                Quality Assurance
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] tracking-tight mt-2">
                Three-Stage Site &amp; Handover Verification
              </h2>
              <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                Every commercial facade, curtain wall, and residential installation follows the
                same controlled verification standard from physical measurement to handover.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <Reveal direction="left" className="lg:col-span-5 space-y-2.5">
              {INSPECTION_STAGES.map((stage, idx) => {
                const isActive = idx === activeStageIdx;
                return (
                  <button
                    key={stage.code}
                    type="button"
                    onClick={() => setActiveStageIdx(idx)}
                    className={`w-full text-left px-5 py-4 rounded-lg border transition-all duration-200 flex items-center justify-between gap-4 ${
                      isActive
                        ? 'bg-[#1E293B] text-white border-[#1E293B] shadow-md'
                        : 'bg-[#F8FAFC] text-[#1E293B] border-slate-200 hover:border-[#315B7D]/50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`text-xs font-bold tracking-wider ${
                          isActive ? 'text-[#7DD3FC]' : 'text-[#315B7D]'
                        }`}
                      >
                        {stage.code}
                      </span>
                      <span className="text-sm font-bold truncate">{stage.title}</span>
                    </div>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                        isActive ? 'text-white translate-x-0.5' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </Reveal>

            <Reveal direction="right" className="lg:col-span-7">
              <div
                key={activeStage.code}
                className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-8 sm:p-10 shadow-[0_14px_35px_-24px_rgba(15,23,42,0.16)] animate-hero-up"
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                  <ActiveStageIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Stage {activeStage.code} Protocol</span>
                </div>
                <h3 className="text-2xl font-extrabold text-[#1E293B] mt-3">
                  {activeStage.title}
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed mt-3">
                  {activeStage.summary}
                </p>
                <ul className="mt-6 pt-6 border-t border-slate-200 space-y-3">
                  {activeStage.checks.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                      <CheckCircle2
                        className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(selectedProject)}
        onClose={() => setSelectedProject(null)}
        title={selectedProject?.title || ''}
        subtitle={[selectedProject?.category, selectedProject?.location].filter(Boolean).join(' · ')}
      >
        {selectedProject && (
          <div className="space-y-4">
            <p className="text-sm text-[#1E293B] leading-relaxed">{selectedProject.description}</p>
            {(selectedProject.before_image_url || selectedProject.after_image_url) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedProject.before_image_url && (
                  <div>
                    <p className="text-xs font-semibold text-[#64748B] mb-1">Before</p>
                    <img
                      src={selectedProject.before_image_url}
                      alt="Before installation"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover rounded-md border border-slate-200"
                    />
                  </div>
                )}
                {selectedProject.after_image_url && (
                  <div>
                    <p className="text-xs font-semibold text-[#64748B] mb-1">After</p>
                    <img
                      src={selectedProject.after_image_url}
                      alt="After installation"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover rounded-md border border-slate-200"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Lightbox
        images={lightboxImages}
        activeIndex={lightboxIdx}
        onChangeIndex={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />
    </PublicLayout>
  );
}
