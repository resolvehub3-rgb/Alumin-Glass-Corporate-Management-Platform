import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, ClipboardCheck, Compass, FileText, Mail, Phone } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { EnquiryForm } from '../../components/public/EnquiryForm';
import { useBusiness } from '../../contexts/BusinessContext';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';

const ENQUIRY_IMAGE = '/src/assets/images/service_glass_partitions_1797388287504.jpg';

export function EnquiryPage() {
  const { settings } = useBusiness();
  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const enquiryTitle = `Make an Enquiry | ${companyName}`;
  const enquiryDesc =
    'Submit an enquiry for custom aluminium windows, sliding doors, curtain walls, glass partitions, or tempered railings and receive expert consultation.';

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/enquiry',
        pageTitle: enquiryTitle,
        pageDescription: enquiryDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Make an Enquiry', path: '/enquiry' },
        ],
      }),
    [enquiryTitle, enquiryDesc, settings],
  );

  usePageSeo({
    title: enquiryTitle,
    description: enquiryDesc,
    siteName: companyName,
    keywords:
      'aluminium fabrication enquiry, custom glass quote, glazing drawings consultation, windows and doors pricing enquiry',
    image: ENQUIRY_IMAGE,
    jsonLd,
  });

  return (
    <PublicLayout>
      {/* Charcoal Architectural Header Band */}
      <section className="bg-[#1E293B] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="max-w-3xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
              Project Consultation &amp; Technical Enquiry
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Make an Enquiry
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Share your architectural drawings, aperture dimensions, or fabrication questions. Our
              technical team reviews every enquiry directly and advises on next steps.
            </p>
          </div>
        </div>
      </section>

      {/* Main Split-Canvas Workspace */}
      <section className="bg-[#F8FAFC] py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Architectural Brief Sidebar */}
            <aside className="order-2 lg:order-1 lg:col-span-5 space-y-6 lg:sticky lg:top-24">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_10px_30px_-20px_rgba(15,23,42,0.2)]">
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={ENQUIRY_IMAGE}
                    alt="Frameless architectural glass partition and aluminium framing system"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 border-t border-slate-100 space-y-5">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                      How Enquiries Are Handled
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                      Every submission routes straight to our authorized coordinator and engineering
                      desk.
                    </p>
                  </div>

                  <ol className="space-y-4">
                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          01. Scope &amp; Profile Review
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          We assess glazing thickness, aluminium series, and structural constraints
                          from your brief.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                        <Compass className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          02. Technical Follow-Up
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          A coordinator contacts you by phone or email to clarify details or schedule
                          an aperture survey.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          03. Formal Quotation Workflow
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          Approved scopes proceed to itemized costing and official quotation
                          delivery via a secure customer link.
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>
              </div>

              {/* Site Visit Switch Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-2.5 text-[#315B7D]">
                  <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                    Site Ready for Measurement?
                  </h2>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  If openings are ready for physical inspection, request a complimentary site visit
                  directly with your preferred date.
                </p>
                <Link
                  to="/request-site-visit"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:underline"
                >
                  <span>Request a Site Visit</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Optional Configured Contact Details */}
              {(settings?.primary_phone?.trim() || settings?.email?.trim()) && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                    Office Contact
                  </h2>
                  {settings?.primary_phone?.trim() && (
                    <div className="flex items-center gap-2.5 text-xs text-[#64748B]">
                      <Phone className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <span className="font-medium text-[#1E293B] tabular-nums">
                        {settings.primary_phone}
                      </span>
                    </div>
                  )}
                  {settings?.email?.trim() && (
                    <div className="flex items-center gap-2.5 text-xs text-[#64748B]">
                      <Mail className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <span>{settings.email}</span>
                    </div>
                  )}
                </div>
              )}
            </aside>

            {/* Right Elevated Enquiry Form Card */}
            <div className="order-1 lg:order-2 lg:col-span-7">
              <div className="bg-white border border-slate-200 rounded-xl shadow-[0_20px_50px_-24px_rgba(30,41,59,0.14)] overflow-hidden">
                <div className="px-6 sm:px-8 py-5 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">Project Enquiry Brief</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Fields marked with <span className="text-[#DC2626]">*</span> are required for
                      follow-up.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                    Direct Team Review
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
