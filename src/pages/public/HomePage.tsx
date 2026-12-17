import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  Eye,
  FileCheck2,
  Hammer,
  Ruler,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Reveal } from '../../components/ui/Reveal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Lightbox, type LightboxImage } from '../../components/ui/Lightbox';
import { useBusiness } from '../../contexts/BusinessContext';
import { supabase } from '../../lib/supabase';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';
import type { FaqItem, PortfolioProject, ServiceItem, Testimonial } from '../../types/database';

const HERO_SHOWCASE = [
  {
    id: 'curtain-wall',
    label: 'Curtain Walls',
    caption: 'Unitized architectural aluminium curtain walling and facade glazing.',
    image: '/src/assets/images/hero_curtain_wall_1797388285861.jpg',
  },
  {
    id: 'windows',
    label: 'Windows & Doors',
    caption: 'Thermal-break sliding, casement, and multi-track aluminium frames.',
    image: '/src/assets/images/service_aluminium_windows_1797388287005.jpg',
  },
  {
    id: 'partitions',
    label: 'Office Partitions',
    caption: 'Frameless and slimline framed tempered glass interior divisions.',
    image: '/src/assets/images/service_glass_partitions_1797388287504.jpg',
  },
  {
    id: 'railings',
    label: 'Glass Railings',
    caption: 'Laminated tempered glass balustrades and stainless-steel handrail assemblies.',
    image: '/src/assets/images/service_glass_railings_1797388286364.jpg',
  },
] as const;

const SHOWCASE_INTERVAL_MS = 4200;

const WORKSHOP_IMG = '/src/assets/images/about_fabrication_workshop_1797388288040.jpg';

const FALLBACK_SERVICE_IMGS = [
  '/src/assets/images/service_aluminium_windows_1797388287005.jpg',
  '/src/assets/images/service_glass_partitions_1797388287504.jpg',
  '/src/assets/images/service_glass_railings_1797388286364.jpg',
];

const DELIVERY_STEPS = [
  {
    num: '01',
    title: 'Request a Site Visit',
    summary: 'Free initial aperture survey request with zero hidden transport charges.',
    detail:
      'Submit your preferred date, location, and scope online. Requests enter Pending Review until our operations coordinator confirms your exact appointment slot via SMS.',
    outcome: 'SMS confirmation of technician schedule',
    icon: CalendarClock,
  },
  {
    num: '02',
    title: 'Technical Site Inspection',
    summary: 'Verified on-site measurements, plumb checks, and glass specifications.',
    detail:
      'An assigned inspection officer records exact opening dimensions, sill clearances, wall tolerances, and hardware requirements before any material costing begins.',
    outcome: 'Approved physical measurement sheet',
    icon: Ruler,
  },
  {
    num: '03',
    title: 'Itemized Official Quotation',
    summary: 'Versioned pricing delivered via an encrypted private customer link.',
    detail:
      'Review itemized quantities, download your official quotation PDF, request revisions if required, and confirm digital acceptance securely with OTP verification.',
    outcome: 'OTP-verified digital approval & PDF record',
    icon: FileCheck2,
  },
  {
    num: '04',
    title: 'Fabrication & Installation',
    summary: 'Workshop cutting, assembly, site installation, and milestone tracking.',
    detail:
      'Follow real fabrication and installation progress milestones alongside verified site photographs through to final quality sign-off.',
    outcome: 'Completed installation & milestone history',
    icon: Hammer,
  },
] as const;

export function HomePage() {
  const { settings } = useBusiness();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [activeShowcaseIdx, setActiveShowcaseIdx] = useState(0);
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [loading, setLoading] = useState(Boolean(supabase));

  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const homeTitle =
    settings?.seo_title_default?.trim() ||
    `${companyName} | Aluminium & Glass Fabrication, Curtain Walls & Windows`;
  const homeDesc =
    settings?.seo_description_default?.trim() ||
    `${companyName} fabricates custom aluminium windows, doors, curtain walling, frameless office partitions, and glass railings. Book a site visit today.`;

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/',
        pageTitle: homeTitle,
        pageDescription: homeDesc,
        settings,
        breadcrumbs: [{ name: 'Home', path: '/' }],
        services,
        faqs,
      }),
    [homeTitle, homeDesc, settings, services, faqs],
  );

  usePageSeo({
    title: homeTitle,
    description: homeDesc,
    siteName: companyName,
    keywords:
      'aluminium fabrication, architectural glass, curtain walls, aluminium sliding windows, aluminium doors, frameless office partitions, tempered glass railings, structural glazing, request site visit',
    image: '/src/assets/images/hero_curtain_wall_1797388285861.jpg',
    jsonLd,
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    Promise.all([
      supabase
        .from('services')
        .select('*, service_categories(name)')
        .eq('is_published', true)
        .order('display_order')
        .limit(6),
      supabase
        .from('portfolio_projects')
        .select('*')
        .eq('is_published', true)
        .order('display_order')
        .limit(6),
      supabase
        .from('testimonials')
        .select('*')
        .eq('is_published', true)
        .order('display_order')
        .limit(4),
      supabase.from('faqs').select('*').eq('is_published', true).order('display_order').limit(8),
    ]).then(([srvRes, prjRes, testRes, faqRes]) => {
      if (!mounted) return;
      setServices((srvRes.data as ServiceItem[]) || []);
      setProjects((prjRes.data as PortfolioProject[]) || []);
      setTestimonials((testRes.data as Testimonial[]) || []);
      setFaqs((faqRes.data as FaqItem[]) || []);
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isShowcasePaused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveShowcaseIdx((prev) => (prev + 1) % HERO_SHOWCASE.length);
    }, SHOWCASE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [activeShowcaseIdx, isShowcasePaused]);

  const lightboxImages: LightboxImage[] = projects
    .filter((p) => p.main_image_url)
    .map((p) => ({
      url: p.main_image_url!,
      title: p.title,
      caption: [p.category, p.location].filter(Boolean).join(' · '),
    }));

  const currentShowcase = HERO_SHOWCASE[activeShowcaseIdx];
  const currentStep = DELIVERY_STEPS[activeStepIdx];

  return (
    <PublicLayout>
      {/* Editorial Charcoal Architectural Hero */}
      <section className="relative bg-[#1E293B] text-white border-b border-slate-800 overflow-hidden architectural-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Editorial Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="animate-hero-up space-y-4">
                <div className="flex items-center gap-3">
                  <span className="h-[2px] w-8 bg-[#315B7D] animate-line-extend" />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-300">
                    {settings?.tagline?.trim() || 'Precision Glazing & Metalwork'}
                  </p>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[3.25rem] font-extrabold text-white tracking-tight leading-[1.08]">
                  Architectural Aluminium &amp; Structural Glass Engineering
                </h1>

                <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                  {settings?.about_intro?.trim() ||
                    'Custom fabrication and installation of aluminium windows, doors, curtain wall facades, office partitions, and structural glass systems built to verified site measurements.'}
                </p>
              </div>

              <div
                style={{ animationDelay: '120ms' }}
                className="animate-hero-up flex flex-wrap items-center gap-3.5 pt-1"
              >
                <Link
                  to="/request-site-visit"
                  className="group inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-all min-h-[46px] shadow-[0_10px_25px_-12px_rgba(49,91,125,0.85)]"
                >
                  <span>Request a Site Visit</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/projects"
                  className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold text-white border border-slate-500/70 hover:border-slate-300 hover:bg-white/5 rounded-md transition-colors min-h-[46px]"
                >
                  Explore Projects
                </Link>
              </div>

              {/* Grounded Process Commitments */}
              <div
                style={{ animationDelay: '220ms' }}
                className="animate-hero-up grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-slate-700/80"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white">
                    Free Site Survey
                  </p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Zero hidden transport or initial inspection charges.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white">
                    OTP Approval
                  </p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Encrypted quotation links with PDF breakdown.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-white">
                    Verified Milestones
                  </p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Live project stage tracking from workshop to handover.
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Interactive Architectural Showcase */}
            <div
              style={{ animationDelay: '160ms' }}
              className="lg:col-span-6 animate-hero-up space-y-3"
              onMouseEnter={() => setIsShowcasePaused(true)}
              onMouseLeave={() => setIsShowcasePaused(false)}
            >
              <div className="relative rounded-xl overflow-hidden border border-slate-700/80 bg-slate-900 shadow-[0_28px_60px_-24px_rgba(0,0,0,0.65)]">
                <div className="relative aspect-[4/3] sm:aspect-[16/11] overflow-hidden">
                  {HERO_SHOWCASE.map((item, idx) => (
                    <img
                      key={item.id}
                      src={item.image}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                        idx === activeShowcaseIdx
                          ? 'opacity-100 animate-ken-burns'
                          : 'opacity-0 pointer-events-none'
                      }`}
                    />
                  ))}
                  <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent pointer-events-none" />
                  <div
                    key={currentShowcase.id}
                    className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4 animate-hero-up"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">
                        Architectural System Preview
                      </p>
                      <p className="text-base sm:text-lg font-bold text-white mt-0.5">
                        {currentShowcase.label}
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5 max-w-md">
                        {currentShowcase.caption}
                      </p>
                    </div>
                  </div>
                </div>

                {/* System Switcher Strip */}
                <div className="grid grid-cols-4 border-t border-slate-700/80 bg-slate-900/95">
                  {HERO_SHOWCASE.map((item, idx) => {
                    const active = idx === activeShowcaseIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveShowcaseIdx(idx)}
                        aria-pressed={active}
                        className={`px-2.5 py-3 text-left border-r last:border-r-0 border-slate-800 transition-colors ${
                          active
                            ? 'bg-[#315B7D]/30 text-white'
                            : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                        }`}
                      >
                        <span className="relative block h-0.5 w-full mb-2 bg-slate-800 overflow-hidden rounded-full">
                          {active && (
                            <span
                              key={`${item.id}-${isShowcasePaused ? 'paused' : 'run'}`}
                              className={`block h-full w-full bg-gradient-to-r from-[#315B7D] to-sky-400 ${
                                isShowcasePaused ? '' : 'animate-showcase-progress'
                              }`}
                            />
                          )}
                        </span>
                        <span className="block text-[11px] font-semibold truncate">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services Section */}
      <section className="py-16 lg:py-22 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                  01 / Systems &amp; Fabrication
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1.5">
                  Core Services
                </h2>
                <p className="text-sm text-[#64748B] mt-1 max-w-xl">
                  Custom fabrication and site installation offerings managed directly by our
                  engineering desk.
                </p>
              </div>
              <Link
                to="/services"
                className="group text-sm font-semibold text-[#315B7D] hover:text-[#254662] inline-flex items-center gap-1.5 shrink-0"
              >
                <span>View all services</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Reveal>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : services.length === 0 ? (
            <Reveal direction="scale">
              <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-[0_14px_35px_-24px_rgba(15,23,42,0.18)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#315B7D]">
                    Service Catalogue
                  </p>
                  <h3 className="text-lg font-bold text-[#1E293B]">
                    No published services yet
                  </h3>
                  <p className="text-sm text-[#64748B] leading-relaxed">
                    Service offerings appear here automatically once created and published in the
                    company Management Portal. You can still submit a custom enquiry or request a
                    free site measurement right away.
                  </p>
                </div>
                <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                  <Link
                    to="/enquiry"
                    className="px-4 py-2.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors"
                  >
                    Make an Enquiry
                  </Link>
                  <Link
                    to="/request-site-visit"
                    className="px-4 py-2.5 text-sm font-semibold text-[#1E293B] bg-[#F1F5F9] hover:bg-slate-200 rounded-md transition-colors"
                  >
                    Request Site Visit
                  </Link>
                </div>
              </div>
            </Reveal>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((srv, idx) => (
                <Reveal key={srv.id} delayMs={idx * 70}>
                  <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col h-full shadow-[0_10px_30px_-22px_rgba(15,23,42,0.2)] hover:shadow-[0_20px_45px_-22px_rgba(15,23,42,0.25)] hover:border-[#315B7D]/50 hover:-translate-y-1 transition-all duration-300">
                    <div className="aspect-[4/3] bg-[#F1F5F9] overflow-hidden">
                      <img
                        src={srv.image_url || FALLBACK_SERVICE_IMGS[idx % FALLBACK_SERVICE_IMGS.length]}
                        alt={srv.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                        {srv.service_categories?.name || 'Architectural Systems'}
                      </p>
                      <h3 className="text-lg font-bold text-[#1E293B] mt-1">{srv.title}</h3>
                      <p className="text-sm text-[#64748B] mt-2 flex-1 leading-relaxed">
                        {srv.short_description}
                      </p>
                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <Link
                          to={`/enquiry?service=${encodeURIComponent(srv.title)}`}
                          className="text-xs font-semibold text-[#315B7D] hover:underline"
                        >
                          Make an Enquiry
                        </Link>
                        <Link
                          to={`/request-site-visit?service=${encodeURIComponent(srv.title)}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E293B] hover:text-[#315B7D]"
                        >
                          <span>Request Site Visit</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Delivery Process Section */}
      <section className="py-16 lg:py-22 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <Reveal direction="left" className="lg:col-span-5 space-y-5">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#F1F5F9] shadow-[0_20px_50px_-26px_rgba(15,23,42,0.28)] group">
                <div className="aspect-[16/11] overflow-hidden">
                  <img
                    src={WORKSHOP_IMG}
                    alt="Precision aluminium fabrication workshop"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 bg-white border-t border-slate-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    Active Stage Focus · {currentStep.num}
                  </p>
                  <p className="text-sm font-bold text-[#1E293B] mt-1">{currentStep.title}</p>
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                    {currentStep.detail}
                  </p>
                  <p className="text-xs font-semibold text-[#315B7D] mt-3 inline-flex items-center gap-1.5">
                    <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Deliverable: {currentStep.outcome}</span>
                  </p>
                </div>
              </div>
            </Reveal>

            <Reveal direction="right" className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                  02 / Execution Discipline
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1.5">
                  How We Deliver Every Project
                </h2>
                <p className="text-sm text-[#64748B] mt-2 max-w-xl">
                  Select any workflow stage below to inspect how measurements, pricing, and
                  fabrication progress smoothly from enquiry to sign-off.
                </p>
              </div>

              <div className="space-y-3">
                {DELIVERY_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeStepIdx;
                  return (
                    <button
                      key={item.num}
                      type="button"
                      onClick={() => setActiveStepIdx(idx)}
                      aria-pressed={active}
                      className={`w-full text-left rounded-xl border p-4 sm:p-5 transition-all duration-300 flex items-start gap-4 ${
                        active
                          ? 'bg-[#1E293B] text-white border-[#1E293B] shadow-[0_14px_30px_-18px_rgba(30,41,59,0.55)] translate-x-1'
                          : 'bg-[#F8FAFC] text-[#1E293B] border-slate-200 hover:bg-white hover:border-[#315B7D]/50'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? 'bg-[#315B7D] text-white'
                            : 'bg-white border border-slate-200 text-[#315B7D]'
                        }`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold">
                            {item.num}. {item.title}
                          </h3>
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wider ${
                              active ? 'text-slate-300' : 'text-[#64748B]'
                            }`}
                          >
                            {active ? 'Selected' : 'Inspect'}
                          </span>
                        </div>
                        <p
                          className={`text-xs mt-1 leading-relaxed ${
                            active ? 'text-slate-300' : 'text-[#64748B]'
                          }`}
                        >
                          {item.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Completed Projects Gallery */}
      <section className="py-16 lg:py-22 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                  03 / Built Work
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1.5">
                  Completed Projects
                </h2>
                <p className="text-sm text-[#64748B] mt-1">
                  Verified installations delivered for residential, commercial, and institutional
                  clients.
                </p>
              </div>
              <Link
                to="/projects"
                className="group text-sm font-semibold text-[#315B7D] hover:text-[#254662] inline-flex items-center gap-1.5 shrink-0"
              >
                <span>View full portfolio</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Reveal>

          {projects.length === 0 ? (
            <Reveal direction="scale">
              <EmptyState
                title="No completed projects published yet"
                description="Verified project photographs and installation summaries will appear here once published by management."
                action={
                  <Link
                    to="/request-site-visit"
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#315B7D] rounded-md hover:bg-[#254662] transition-colors"
                  >
                    <span>Book a Site Measurement</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                }
              />
            </Reveal>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((proj, idx) => {
                const imgIdx = lightboxImages.findIndex((i) => i.title === proj.title);
                return (
                  <Reveal key={proj.id} delayMs={idx * 70}>
                    <div className="group border border-slate-200 rounded-xl overflow-hidden bg-white shadow-[0_10px_30px_-22px_rgba(15,23,42,0.2)] hover:shadow-[0_20px_45px_-22px_rgba(15,23,42,0.25)] transition-all duration-300 hover:-translate-y-1">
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
                        {proj.main_image_url && (
                          <button
                            type="button"
                            onClick={() => setLightboxIdx(imgIdx >= 0 ? imgIdx : 0)}
                            aria-label={`View ${proj.title} photograph`}
                            className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/60 transition-colors duration-300 flex flex-col justify-end p-5 text-left opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                          >
                            <span className="text-xs font-medium text-slate-200">
                              {proj.category}
                            </span>
                            <span className="text-base font-bold text-white mt-0.5">
                              {proj.title}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white mt-2">
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" /> View Project
                            </span>
                          </button>
                        )}
                      </div>
                      <div className="p-5">
                        <p className="text-xs text-[#64748B]">
                          {proj.category}
                          {proj.location ? ` · ${proj.location}` : ''}
                        </p>
                        <h3 className="text-base font-bold text-[#1E293B] mt-1">{proj.title}</h3>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Client Testimonials & Animated FAQ Section */}
      <section className="py-16 lg:py-22 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <Reveal>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
              04 / Client Trust
            </p>
            <h2 className="text-2xl font-extrabold text-[#1E293B] mt-1.5 mb-6">
              Client Testimonials
            </h2>
            {testimonials.length === 0 ? (
              <EmptyState
                title="No client testimonials published yet"
                description="Verified customer feedback will be displayed here once approved and published."
              />
            ) : (
              <div className="space-y-4">
                {testimonials.map((t) => (
                  <blockquote
                    key={t.id}
                    className="border border-slate-200 rounded-xl p-6 bg-[#F8FAFC] hover:border-[#315B7D]/40 transition-colors"
                  >
                    <p className="text-sm text-[#1E293B] leading-relaxed">“{t.quote}”</p>
                    <footer className="mt-3 text-xs text-[#64748B]">
                      <strong className="text-[#1E293B]">{t.client_name}</strong>
                      {t.client_role ? ` · ${t.client_role}` : ''}
                      {t.organization ? ` · ${t.organization}` : ''}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </Reveal>

          <Reveal delayMs={80}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
              05 / Answers
            </p>
            <h2 className="text-2xl font-extrabold text-[#1E293B] mt-1.5 mb-6">
              Frequently Asked Questions
            </h2>
            {faqs.length === 0 ? (
              <EmptyState
                title="No FAQs published yet"
                description="Answers to common customer questions will appear here once published in Website Settings."
              />
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <span className="text-sm font-semibold text-[#1E293B]">{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-300 ${
                            isOpen ? 'rotate-180 text-[#315B7D]' : ''
                          }`}
                        />
                      </button>
                      <div
                        className={`grid transition-all duration-300 ease-out ${
                          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="px-5 pb-4 text-sm text-[#64748B] leading-relaxed">
                            {faq.answer}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Reveal>
        </div>
      </section>

      {/* Architectural Closing CTA Band */}
      <section className="py-16 bg-[#315B7D] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-slate-200">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Transparent Site Measurements &amp; Quotations</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Ready to discuss your aluminium or glass project?
              </h2>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                to="/request-site-visit"
                className="group px-6 py-3.5 text-sm font-semibold bg-white text-[#315B7D] hover:bg-slate-100 rounded-md transition-all min-h-[46px] inline-flex items-center gap-2"
              >
                <span>Request a Site Visit</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/enquiry"
                className="px-6 py-3.5 text-sm font-semibold border border-white/40 text-white hover:bg-white/10 rounded-md transition-colors min-h-[46px] inline-flex items-center"
              >
                Make an Enquiry
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <Lightbox
        images={lightboxImages}
        activeIndex={lightboxIdx}
        onChangeIndex={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />
    </PublicLayout>
  );
}
