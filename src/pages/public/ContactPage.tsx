import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Clock, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { EnquiryForm } from '../../components/public/EnquiryForm';
import { useBusiness } from '../../contexts/BusinessContext';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';

export function ContactPage() {
  const { settings } = useBusiness();
  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const contactTitle = `Contact Us | ${companyName} Aluminium & Glass Desk`;
  const contactDesc =
    'Contact our architectural aluminium and glass office, check showroom working hours, or submit your project enquiry directly.';

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/contact',
        pageTitle: contactTitle,
        pageDescription: contactDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Contact Us', path: '/contact' },
        ],
      }),
    [contactTitle, contactDesc, settings],
  );

  usePageSeo({
    title: contactTitle,
    description: contactDesc,
    siteName: companyName,
    keywords:
      'contact aluminium fabricator, glazing office hours, architectural glass consultation, request aluminium quote',
    jsonLd,
  });

  const hasCoords = settings?.latitude != null && settings?.longitude != null;

  return (
    <PublicLayout>
      {/* Charcoal Architectural Header Band */}
      <section className="bg-[#1E293B] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="max-w-3xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
              Contact &amp; Office Coordination
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Get in Touch With Our Team
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Speak directly with our office and fabrication desk, check showroom hours, or submit
              your project enquiry below.
            </p>
          </div>
        </div>
      </section>

      {/* Main Split-Canvas Workspace */}
      <section className="bg-[#F8FAFC] py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Office Directory Column */}
            <aside className="order-2 lg:order-1 lg:col-span-5 space-y-6 lg:sticky lg:top-24">
              <div className="bg-white border border-slate-200 rounded-xl shadow-[0_10px_30px_-20px_rgba(15,23,42,0.2)] overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-100">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                    Office &amp; Fabrication Desk
                  </h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    Verified company telephone, showroom location, and operating schedule.
                  </p>
                </div>

                <div className="divide-y divide-slate-100">
                  <div className="px-6 py-4 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                      <Phone className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                        Telephone
                      </h3>
                      {settings?.primary_phone?.trim() ? (
                        <a
                          href={`tel:${settings.primary_phone.trim()}`}
                          className="text-sm font-medium text-[#315B7D] hover:underline tabular-nums mt-0.5 block"
                        >
                          {settings.primary_phone}
                        </a>
                      ) : (
                        <p className="text-xs text-[#64748B] mt-0.5">Pending configuration</p>
                      )}
                      {settings?.secondary_phone?.trim() && (
                        <a
                          href={`tel:${settings.secondary_phone.trim()}`}
                          className="text-xs text-[#64748B] hover:text-[#315B7D] tabular-nums mt-0.5 block"
                        >
                          {settings.secondary_phone}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                        WhatsApp
                      </h3>
                      <p className="text-xs text-[#64748B] tabular-nums mt-0.5">
                        {settings?.whatsapp_number?.trim() || 'Pending configuration'}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                      <Mail className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                        Email
                      </h3>
                      {settings?.email?.trim() ? (
                        <a
                          href={`mailto:${settings.email.trim()}`}
                          className="text-sm font-medium text-[#315B7D] hover:underline mt-0.5 block break-all"
                        >
                          {settings.email}
                        </a>
                      ) : (
                        <p className="text-xs text-[#64748B] mt-0.5">Pending configuration</p>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                        Office &amp; Showroom
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                        {settings?.physical_address?.trim() || 'Pending configuration'}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 flex items-start gap-3.5">
                    <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                        Working Hours
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {settings?.working_hours?.trim() || 'Pending configuration'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Site Visit CTA Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-[#315B7D]">
                  <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                    Need On-Site Aperture Measurements?
                  </h2>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Book a complimentary site visit for technical measurement and hardware
                  assessment at your property.
                </p>
                <Link
                  to="/request-site-visit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:underline"
                >
                  <span>Request a Site Visit</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {hasCoords && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <iframe
                    title="Office Location Map"
                    className="w-full h-56 border-0"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                      Number(settings!.longitude) - 0.01
                    }%2C${Number(settings!.latitude) - 0.01}%2C${
                      Number(settings!.longitude) + 0.01
                    }%2C${Number(settings!.latitude) + 0.01}&layer=mapnik&marker=${
                      settings!.latitude
                    }%2C${settings!.longitude}`}
                  />
                </div>
              )}
            </aside>

            {/* Right Elevated Message Card */}
            <div className="order-1 lg:order-2 lg:col-span-7">
              <div className="bg-white border border-slate-200 rounded-xl shadow-[0_20px_50px_-24px_rgba(30,41,59,0.14)] overflow-hidden">
                <div className="px-6 sm:px-8 py-5 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">Send a Direct Enquiry</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Need an on-site inspection instead?{' '}
                      <Link
                        to="/request-site-visit"
                        className="text-[#315B7D] font-semibold hover:underline"
                      >
                        Request a Site Visit
                      </Link>
                      .
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    Office &amp; Technical Desk
                  </span>
                </div>

                <div className="p-6 sm:p-8">
                  <EnquiryForm variant="structured" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
