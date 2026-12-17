import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Reveal } from '../../components/ui/Reveal';
import { useBusiness } from '../../contexts/BusinessContext';
import { supabase } from '../../lib/supabase';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';
import type { ServiceItem } from '../../types/database';

const CAPABILITY_GALLERY = [
  {
    code: '01 / FENESTRATION',
    title: 'Aluminium Windows & Sliding Doors',
    detail: 'Precision-mitred framing, multi-point locking hardware, and weather-sealed tracks.',
    image: '/src/assets/images/service_aluminium_windows_1797388287005.jpg',
    systemQuery: 'Aluminium Windows & Sliding Doors',
  },
  {
    code: '02 / INTERIORS',
    title: 'Frameless Glass Office Partitions',
    detail: 'Acoustic tempered glass wall systems with minimal aluminium perimeter channels.',
    image: '/src/assets/images/service_glass_partitions_1797388287504.jpg',
    systemQuery: 'Frameless Glass Office Partitions',
  },
  {
    code: '03 / SAFETY GLAZING',
    title: 'Tempered Glass Railings & Balustrades',
    detail: 'Structural toughened glass panels anchored into heavy-duty base shoes and handrails.',
    image: '/src/assets/images/service_glass_railings_1797388286364.jpg',
    systemQuery: 'Tempered Glass Railings & Balustrades',
  },
] as const;

export function ServicesPage() {
  const { settings } = useBusiness();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [activeCat, setActiveCat] = useState<string>('All');
  const [loading, setLoading] = useState(Boolean(supabase));

  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const servicesTitle = `Aluminium & Glass Services | ${companyName}`;
  const servicesDesc =
    'Explore custom aluminium windows, sliding doors, unitized curtain walls, frameless office partitions, and tempered glass railings built to site measurements.';

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/services',
        pageTitle: servicesTitle,
        pageDescription: servicesDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Services', path: '/services' },
        ],
        services,
      }),
    [servicesTitle, servicesDesc, settings, services],
  );

  usePageSeo({
    title: servicesTitle,
    description: servicesDesc,
    siteName: companyName,
    keywords:
      'aluminium windows, sliding aluminium doors, curtain wall systems, frameless glass office partitions, tempered glass railings, shopfront glazing',
    image: '/src/assets/images/service_aluminium_windows_1797388287005.jpg',
    jsonLd,
  });

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from('services')
      .select('*, service_categories(name)')
      .eq('is_published', true)
      .order('display_order')
      .then(({ data }) => {
        setServices((data as ServiceItem[]) || []);
        setLoading(false);
      });
  }, []);

  const categories = useMemo(() => {
    const names = Array.from(
      new Set(services.map((s) => s.service_categories?.name || 'General Services')),
    );
    return ['All', ...names];
  }, [services]);

  const filtered = useMemo(() => {
    if (activeCat === 'All') return services;
    return services.filter(
      (s) => (s.service_categories?.name || 'General Services') === activeCat,
    );
  }, [services, activeCat]);

  return (
    <PublicLayout>
      {/* Charcoal Architectural Header Band */}
      <section className="relative bg-[#1E293B] text-white border-b border-slate-800 overflow-hidden architectural-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="animate-hero-up max-w-3xl space-y-3.5">
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-8 bg-[#315B7D] animate-line-extend" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-300">
                Systems &amp; Fabrication
              </p>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Fabrication &amp; Installation Catalogue
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Every architectural aluminium and glass system is fabricated to verified on-site
              measurements using company-approved profiles and hardware.
            </p>
          </div>

          {categories.length > 1 && (
            <div
              className="mt-8 flex flex-wrap gap-2 pt-6 border-t border-slate-700/80"
              role="tablist"
              aria-label="Service categories"
            >
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCat === cat}
                  onClick={() => setActiveCat(cat)}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-all duration-200 ${
                    activeCat === cat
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

      {/* Main Catalogue Workspace */}
      <section className="py-12 lg:py-16 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="space-y-8">
              <Reveal direction="scale">
                <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-[0_14px_35px_-24px_rgba(15,23,42,0.18)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#315B7D]">
                      <Layers className="w-4 h-4" aria-hidden="true" />
                      <span>Dynamic Service Directory</span>
                    </div>
                    <h2 className="text-xl font-bold text-[#1E293B]">No services published yet</h2>
                    <p className="text-sm text-[#64748B] leading-relaxed">
                      Individual service offerings will populate here automatically once published
                      from the company Management Portal. Submit a custom project enquiry or book
                      an on-site measurement directly in the meantime.
                    </p>
                  </div>
                  <div className="lg:col-span-5 flex flex-wrap sm:flex-nowrap lg:justify-end gap-3">
                    <Link
                      to="/request-site-visit"
                      className="group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors whitespace-nowrap"
                    >
                      <span>Request a Site Visit</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </Link>
                    <Link
                      to="/enquiry"
                      className="px-5 py-2.5 text-sm font-semibold text-[#1E293B] bg-[#F1F5F9] hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                    >
                      Make an Enquiry
                    </Link>
                  </div>
                </div>
              </Reveal>

              {/* Interactive Architectural System Showcase Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {CAPABILITY_GALLERY.map((cap, idx) => (
                  <Reveal key={cap.title} delayMs={idx * 80}>
                    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_10px_30px_-22px_rgba(15,23,42,0.18)] hover:shadow-[0_20px_45px_-22px_rgba(15,23,42,0.24)] hover:border-[#315B7D]/50 hover:-translate-y-1 transition-all duration-300 flex flex-col h-full">
                      <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                        <img
                          src={cap.image}
                          alt={cap.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      </div>
                      <div className="p-6 flex-1 flex flex-col">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
                          {cap.code}
                        </p>
                        <h3 className="text-base font-bold text-[#1E293B] mt-1.5">{cap.title}</h3>
                        <p className="text-xs text-[#64748B] mt-2 leading-relaxed flex-1">
                          {cap.detail}
                        </p>
                        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                          <Link
                            to={`/request-site-visit?service=${encodeURIComponent(cap.systemQuery)}`}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:text-[#1E293B] transition-colors"
                          >
                            <span>Book Measurement</span>
                            <ArrowRight
                              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          </Link>
                          <Link
                            to={`/enquiry?service=${encodeURIComponent(cap.systemQuery)}`}
                            className="text-xs font-semibold text-[#64748B] hover:text-[#1E293B] transition-colors"
                          >
                            Enquire
                          </Link>
                        </div>
                      </div>
                    </article>
                  </Reveal>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((srv, idx) => (
                <Reveal key={srv.id} delayMs={idx * 65}>
                  <article className="group border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col h-full shadow-[0_10px_30px_-22px_rgba(15,23,42,0.2)] hover:shadow-[0_20px_45px_-22px_rgba(15,23,42,0.25)] hover:border-[#315B7D]/50 hover:-translate-y-1 transition-all duration-300">
                    <div className="aspect-[4/3] bg-[#F1F5F9] overflow-hidden">
                      <img
                        src={
                          srv.image_url ||
                          CAPABILITY_GALLERY[idx % CAPABILITY_GALLERY.length].image
                        }
                        alt={srv.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                        {srv.service_categories?.name || 'General Services'}
                      </p>
                      <h2 className="text-lg font-bold text-[#1E293B] mt-1">{srv.title}</h2>
                      <p className="text-sm text-[#64748B] mt-2 leading-relaxed">
                        {srv.full_description || srv.short_description}
                      </p>
                      {srv.specifications && (
                        <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-[#64748B] whitespace-pre-line">
                          <strong className="text-[#1E293B]">Specifications:</strong>
                          <br />
                          {srv.specifications}
                        </div>
                      )}
                      <div className="mt-auto pt-5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <Link
                          to={`/request-site-visit?service=${encodeURIComponent(srv.title)}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#315B7D] hover:bg-[#254662] rounded-md transition-colors"
                        >
                          <span>Request Site Visit</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                        <Link
                          to={`/enquiry?service=${encodeURIComponent(srv.title)}`}
                          className="px-3.5 py-2 text-xs font-semibold text-[#1E293B] border border-slate-300 hover:bg-[#F1F5F9] rounded-md transition-colors"
                        >
                          Make an Enquiry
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
    </PublicLayout>
  );
}
