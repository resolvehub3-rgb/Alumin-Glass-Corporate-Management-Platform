import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Layers, Ruler, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Reveal } from '../../components/ui/Reveal';
import { useBusiness } from '../../contexts/BusinessContext';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';

const WORKSHOP_IMG = '/src/assets/images/about_fabrication_workshop_1797388288040.jpg';

const STANDARDS = [
  {
    icon: Ruler,
    title: 'Measured On-Site First',
    body: 'Every door, window, curtain wall, and glass partition begins with verified physical site measurements before material cutting.',
  },
  {
    icon: Layers,
    title: 'Controlled Specifications',
    body: 'Aluminium profiles, glazing thicknesses, and hardware tolerances are standardized through company-controlled material catalogues.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent Handover',
    body: 'Customers track verified milestones, direct quotation approvals, and recorded payments from consultation through installation.',
  },
] as const;

export function AboutPage() {
  const { settings } = useBusiness();
  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const aboutTitle = `About ${companyName} | Architectural Aluminium & Glass Specialists`;
  const aboutDesc = `Discover ${companyName}'s fabrication workshop, architectural engineering standards, mission, and custom aluminium & glazing capabilities.`;

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/about',
        pageTitle: aboutTitle,
        pageDescription: aboutDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'About Us', path: '/about' },
        ],
      }),
    [aboutTitle, aboutDesc, settings],
  );

  usePageSeo({
    title: aboutTitle,
    description: aboutDesc,
    siteName: companyName,
    keywords:
      'about aluminium fabrication company, glass installation specialists, architectural glazing workshop, custom aluminium engineering',
    image: WORKSHOP_IMG,
    jsonLd,
  });

  const sections = [
    { num: '01', title: 'Company Background', content: settings?.about_background },
    { num: '02', title: 'Our Mission', content: settings?.about_mission },
    { num: '03', title: 'Our Vision', content: settings?.about_vision },
    { num: '04', title: 'Core Values', content: settings?.about_values },
    { num: '05', title: 'Technical Capabilities', content: settings?.about_capabilities },
  ];

  const [activeIdx, setActiveIdx] = useState(0);
  const activeSection = sections[activeIdx];

  return (
    <PublicLayout>
      {/* Editorial Charcoal Split Hero */}
      <section className="relative bg-[#1E293B] text-white border-b border-slate-800 overflow-hidden architectural-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="animate-hero-up space-y-4">
                <div className="flex items-center gap-3">
                  <span className="h-[2px] w-8 bg-[#315B7D] animate-line-extend" />
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-300">
                    About the Company
                  </p>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.95rem] font-extrabold text-white tracking-tight leading-[1.1]">
                  {companyName}
                </h1>

                <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                  {settings?.about_intro?.trim() ||
                    'Precision fabrication and installation of architectural aluminium framing, structural glazing, and bespoke interior glass systems engineered for residential and commercial buildings.'}
                </p>
              </div>

              <div
                style={{ animationDelay: '130ms' }}
                className="animate-hero-up flex flex-wrap items-center gap-3.5 pt-1"
              >
                <Link
                  to="/request-site-visit"
                  className="group inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-all min-h-[46px]"
                >
                  <span>Request a Site Visit</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center px-6 py-3.5 text-sm font-semibold text-white border border-slate-500/70 hover:border-slate-300 hover:bg-white/5 rounded-md transition-colors min-h-[46px]"
                >
                  Contact Our Team
                </Link>
              </div>
            </div>

            <div
              style={{ animationDelay: '160ms' }}
              className="lg:col-span-6 animate-hero-up"
            >
              <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-slate-900 shadow-[0_28px_60px_-24px_rgba(0,0,0,0.65)]">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <img
                    src={WORKSHOP_IMG}
                    alt="Aluminium fabrication workshop"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover animate-ken-burns"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-300">
                      Workshop &amp; Quality Control
                    </p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      Custom Cutting, Assembly &amp; Glazing Inspection
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Company Dossier Section */}
      <section className="py-16 lg:py-22 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                  01 / Company Profile
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1.5">
                  Identity, Values &amp; Capabilities
                </h2>
              </div>
              <p className="text-sm text-[#64748B] max-w-md">
                Explore each section of our company profile below. Content updates directly from
                authorized management settings.
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Interactive Selector Rail */}
              <div className="lg:col-span-4 space-y-2">
                {sections.map((sec, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={sec.title}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      aria-pressed={active}
                      className={`w-full text-left px-5 py-4 rounded-xl border transition-all duration-300 flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-[#1E293B] text-white border-[#1E293B] shadow-[0_12px_28px_-16px_rgba(30,41,59,0.5)] translate-x-1'
                          : 'bg-white text-[#1E293B] border-slate-200 hover:border-[#315B7D]/50 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            active ? 'text-slate-300' : 'text-[#315B7D]'
                          }`}
                        >
                          {sec.num}
                        </span>
                        <span className="text-sm font-bold truncate">{sec.title}</span>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                          active ? 'text-white translate-x-0.5' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Active Dossier Reader */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-7 sm:p-10 shadow-[0_18px_45px_-26px_rgba(15,23,42,0.2)] min-h-[280px] flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    <span>Section {activeSection.num}</span>
                  </div>
                  <h3 className="text-2xl font-extrabold text-[#1E293B]">
                    {activeSection.title}
                  </h3>
                  <p className="text-sm sm:text-base text-[#64748B] leading-relaxed whitespace-pre-line">
                    {activeSection.content?.trim() ||
                      'Company profile information for this section has not yet been published.'}
                  </p>
                </div>

                <div className="pt-8 mt-8 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-[#64748B]">
                    Looking for specific technical capabilities?
                  </span>
                  <Link
                    to="/services"
                    className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:underline"
                  >
                    <span>Explore Fabrication Services</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Operating Standards Strip */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="mb-10 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0F766E]">
                02 / Fabrication Standards
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] mt-1.5">
                Built on Disciplined Engineering
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STANDARDS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delayMs={idx * 80}>
                  <div className="border border-slate-200 rounded-xl p-6 bg-[#F8FAFC] h-full hover:bg-white hover:border-[#315B7D]/50 hover:-translate-y-1 transition-all duration-300">
                    <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 text-[#315B7D] flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-[#1E293B] mt-4">{item.title}</h3>
                    <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{item.body}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
