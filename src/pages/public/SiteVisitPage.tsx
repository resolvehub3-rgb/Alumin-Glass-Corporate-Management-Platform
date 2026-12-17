import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Clock,
  Info,
  MapPin,
  MessageSquare,
  Phone,
  Ruler,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Button } from '../../components/ui/Button';
import { SupabaseConfigNotice } from '../../components/ui/SupabaseConfigNotice';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { invokeEdgeFunction, isSupabaseConfigured, supabase } from '../../lib/supabase';
import { usePageSeo } from '../../lib/seo';
import { buildPageSeoSchema } from '../../lib/seoSchemas';
import type { ServiceItem } from '../../types/database';

const SITE_VISIT_IMAGE = '/src/assets/images/service_aluminium_windows_1797388287005.jpg';

const TIME_WINDOWS = [
  {
    value: 'Morning (8:00 AM - 11:00 AM)',
    label: 'Morning',
    hours: '08:00 – 11:00',
  },
  {
    value: 'Midday (11:00 AM - 2:00 PM)',
    label: 'Midday',
    hours: '11:00 – 14:00',
  },
  {
    value: 'Afternoon (2:00 PM - 5:00 PM)',
    label: 'Afternoon',
    hours: '14:00 – 17:00',
  },
] as const;

export function SiteVisitPage() {
  const { settings } = useBusiness();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceRequired, setServiceRequired] = useState(searchParams.get('service') || '');
  const [projectLocation, setProjectLocation] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ referenceCode: string; status: string } | null>(null);

  const companyName = settings?.company_name?.trim() || 'Architectural Aluminium & Glass';

  const siteVisitTitle = `Request a Free Site Visit | ${companyName}`;
  const siteVisitDesc =
    'Book an on-site aluminium & glass aperture measurement and technical inspection appointment with our engineering team today.';

  const jsonLd = useMemo(
    () =>
      buildPageSeoSchema({
        origin: typeof window !== 'undefined' ? window.location.origin : '',
        pathname: '/request-site-visit',
        pageTitle: siteVisitTitle,
        pageDescription: siteVisitDesc,
        settings,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Request a Site Visit', path: '/request-site-visit' },
        ],
        services,
      }),
    [siteVisitTitle, siteVisitDesc, settings, services],
  );

  usePageSeo({
    title: siteVisitTitle,
    description: siteVisitDesc,
    siteName: companyName,
    keywords:
      'request site visit aluminium glass, free aperture measurement, site inspection booking, aluminium window measurement, curtain wall survey',
    image: SITE_VISIT_IMAGE,
    jsonLd,
  });

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('services')
      .select('id, title')
      .eq('is_published', true)
      .order('display_order')
      .then(({ data }) => {
        setServices((data as ServiceItem[]) || []);
      });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return;

    if (
      !fullName.trim() ||
      !phone.trim() ||
      !serviceRequired.trim() ||
      !projectLocation.trim() ||
      !preferredDate ||
      !preferredTime.trim() ||
      !description.trim()
    ) {
      showToast('Please complete all required site visit fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const matched = services.find((s) => s.title === serviceRequired);
      const res = await invokeEdgeFunction<{ referenceCode: string; status: string }>(
        'submit-public-request',
        {
          requestType: 'site_visit',
          fullName,
          phone,
          email,
          serviceRequired,
          serviceId: matched?.id || null,
          projectLocation,
          preferredDate,
          preferredTime,
          description,
          honeypot,
        },
      );
      setReceipt(res);
      showToast('Site visit request submitted for admin review.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit site visit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      {/* Top Architectural Header Band */}
      <section className="bg-[#1E293B] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="max-w-3xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
              Technical Site Inspection &amp; Measurement
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Request a Site Visit
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Book an on-site aperture survey with our technical team. Initial measurements are
              complimentary by default with zero hidden transport fees, and preferred dates are
              reviewed before confirmation.
            </p>
          </div>
        </div>
      </section>

      {/* Main Split-Canvas Workspace */}
      <section className="bg-[#F8FAFC] py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Architectural Brief Column */}
            <aside className="order-2 lg:order-1 lg:col-span-5 space-y-6 lg:sticky lg:top-24">
              {/* Architectural Visual Panel */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_10px_30px_-20px_rgba(15,23,42,0.2)]">
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={SITE_VISIT_IMAGE}
                    alt="Architectural aluminium window and glazing frame inspection"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 border-t border-slate-100 space-y-5">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E293B]">
                      Inspection Protocol
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                      Every fabrication order begins with verified physical measurements on site.
                    </p>
                  </div>

                  <ol className="space-y-4">
                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                        <Ruler className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          01. Exact Aperture Measurement
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          Width, height, structural plumb, sill tolerances, and hardware clearance
                          documented accurately.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#315B7D] flex items-center justify-center shrink-0 mt-0.5">
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          02. Administrator Review &amp; SMS Confirmation
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          Requests enter Pending Review until our coordinator confirms your exact
                          visit window via SMS.
                        </p>
                      </div>
                    </li>

                    <li className="flex items-start gap-3.5">
                      <div className="w-8 h-8 rounded-md bg-[#F1F5F9] border border-slate-200 text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#1E293B]">
                          03. Itemized Private Quotation
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          Receive a transparent quotation link with downloadable PDF and
                          OTP-verified approval.
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>
              </div>

              {/* Direct Office Assistance Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                  Direct Coordination
                </h2>
                <div className="space-y-2.5 text-xs text-[#64748B]">
                  {settings?.primary_phone?.trim() && (
                    <div className="flex items-center gap-2.5">
                      <Phone className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <span className="font-medium text-[#1E293B] tabular-nums">
                        {settings.primary_phone}
                      </span>
                    </div>
                  )}
                  {settings?.physical_address?.trim() && (
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <span>{settings.physical_address}</span>
                    </div>
                  )}
                  {settings?.working_hours?.trim() && (
                    <div className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <span>{settings.working_hours}</span>
                    </div>
                  )}
                  {!settings?.primary_phone?.trim() &&
                    !settings?.physical_address?.trim() &&
                    !settings?.working_hours?.trim() && (
                      <p>
                        Need general advice before booking?{' '}
                        <Link to="/enquiry" className="text-[#315B7D] font-semibold hover:underline">
                          Send an enquiry instead
                        </Link>
                        .
                      </p>
                    )}
                </div>
              </div>
            </aside>

            {/* Right Elevated Form Surface */}
            <div className="order-1 lg:order-2 lg:col-span-7">
              {receipt ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 shadow-[0_20px_50px_-24px_rgba(30,41,59,0.14)] space-y-6">
                  <div className="w-12 h-12 rounded-lg bg-emerald-50 border border-[#16A34A]/30 text-[#16A34A] flex items-center justify-center">
                    <CalendarCheck2 className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
                      Status: Pending Review
                    </p>
                    <h2 className="text-2xl font-bold text-[#1E293B]">
                      Site Visit Request Received
                    </h2>
                    <p className="text-sm text-[#64748B] leading-relaxed">
                      Reference Code:{' '}
                      <strong className="font-mono text-[#1E293B] bg-[#F1F5F9] px-2 py-0.5 rounded border border-slate-200">
                        {receipt.referenceCode}
                      </strong>
                    </p>
                    <p className="text-sm text-[#64748B] leading-relaxed pt-1">
                      Our operations team has received your site visit details and will review
                      technician availability before confirming your final appointment by SMS.
                    </p>
                  </div>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <Button variant="outline" onClick={() => setReceipt(null)}>
                      Submit Another Request
                    </Button>
                    <Link
                      to="/"
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#315B7D] hover:underline"
                    >
                      <span>Return Home</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl shadow-[0_20px_50px_-24px_rgba(30,41,59,0.14)] overflow-hidden">
                  {/* Form Card Header */}
                  <div className="px-6 sm:px-8 py-5 border-b border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#1E293B]">
                        Appointment Request Form
                      </h2>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Fields marked with <span className="text-[#DC2626]">*</span> are required
                        to schedule an inspection.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                      Free Site Measurement
                    </span>
                  </div>

                  {!isSupabaseConfigured && (
                    <div className="px-6 sm:px-8 pt-6">
                      <SupabaseConfigNotice context="Live submissions save directly to Supabase PostgreSQL and queue SMS alerts." />
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
                    <div className="hidden" aria-hidden="true">
                      <label htmlFor="sv-hp">Leave empty</label>
                      <input
                        id="sv-hp"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    {/* Section 1: Contact Information */}
                    <fieldset className="space-y-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full flex items-center justify-between">
                        <span>01 / Contact Details</span>
                      </legend>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <Input
                          label="Full Name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your full name"
                        />
                        <Input
                          label="Phone Number (SMS Updates)"
                          required
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Mobile number with country code"
                        />
                      </div>
                      <Input
                        label="Email Address"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Optional — for digital quotation copies"
                      />
                    </fieldset>

                    {/* Section 2: Project Scope & Site Location */}
                    <fieldset className="space-y-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
                        02 / Site Location &amp; Scope
                      </legend>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        {services.length > 0 ? (
                          <Select
                            label="Service Required"
                            required
                            value={serviceRequired}
                            onChange={(e) => setServiceRequired(e.target.value)}
                          >
                            <option value="">Select a service...</option>
                            {services.map((s) => (
                              <option key={s.id} value={s.title}>
                                {s.title}
                              </option>
                            ))}
                            <option value="Custom Aluminium & Glass Measurement">
                              Custom Aluminium &amp; Glass Measurement
                            </option>
                          </Select>
                        ) : (
                          <Input
                            label="Service Required"
                            required
                            value={serviceRequired}
                            onChange={(e) => setServiceRequired(e.target.value)}
                            placeholder="Windows, doors, curtain wall..."
                          />
                        )}

                        <Input
                          label="Project Location"
                          required
                          value={projectLocation}
                          onChange={(e) => setProjectLocation(e.target.value)}
                          placeholder="City, neighborhood, street or landmark"
                        />
                      </div>
                    </fieldset>

                    {/* Section 3: Preferred Schedule */}
                    <fieldset className="space-y-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
                        03 / Preferred Date &amp; Time Window
                      </legend>

                      <div className="pt-1 space-y-4">
                        <Input
                          label="Preferred Inspection Date"
                          required
                          type="date"
                          min={new Date().toISOString().split('T')[0]}
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          hint="Requested date is reviewed by our coordinator before confirmation."
                        />

                        <div className="space-y-2">
                          <span className="block text-sm font-medium text-[#1E293B]">
                            Preferred Time Window <span className="text-[#DC2626]">*</span>
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {TIME_WINDOWS.map((slot) => {
                              const selected = preferredTime === slot.value;
                              return (
                                <button
                                  key={slot.value}
                                  type="button"
                                  onClick={() => setPreferredTime(slot.value)}
                                  aria-pressed={selected}
                                  className={`text-left rounded-lg border p-3.5 transition-all min-h-[68px] flex flex-col justify-between ${
                                    selected
                                      ? 'border-[#315B7D] bg-[#315B7D]/5 ring-1 ring-[#315B7D]'
                                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-[#F8FAFC]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-sm font-semibold ${
                                        selected ? 'text-[#315B7D]' : 'text-[#1E293B]'
                                      }`}
                                    >
                                      {slot.label}
                                    </span>
                                    <span
                                      className={`w-4 h-4 rounded-sm border flex items-center justify-center ${
                                        selected
                                          ? 'bg-[#315B7D] border-[#315B7D] text-white'
                                          : 'border-slate-300 bg-white'
                                      }`}
                                    >
                                      {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                                    </span>
                                  </div>
                                  <span className="text-xs text-[#64748B] tabular-nums mt-1">
                                    {slot.hours}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </fieldset>

                    {/* Section 4: Technical Notes */}
                    <fieldset className="space-y-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
                        04 / Project Notes
                      </legend>
                      <div className="pt-1">
                        <Textarea
                          label="Openings & Measurement Details"
                          required
                          rows={4}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Describe the type of openings, building stage (e.g., plastered/blockwork), approximate count, or special access notes..."
                        />
                      </div>
                    </fieldset>

                    {/* Transparency Notice + Submit */}
                    <div className="pt-2 space-y-4 border-t border-slate-100">
                      <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 flex items-start gap-3 text-xs text-[#64748B] leading-relaxed">
                        <Info className="w-4 h-4 text-[#315B7D] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Submitting sends a request with status <strong>Pending Review</strong>. It
                          does not auto-confirm the time slot and carries zero hidden inspection or
                          transport fees.
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <Button
                          type="submit"
                          size="lg"
                          loading={submitting}
                          disabled={!isSupabaseConfigured}
                          className="w-full sm:w-auto px-7"
                        >
                          <span>
                            {isSupabaseConfigured
                              ? 'Submit Site Visit Request'
                              : 'Connect Supabase to Enable Submission'}
                          </span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Button>
                        <Link
                          to="/enquiry"
                          className="text-xs font-medium text-[#64748B] hover:text-[#315B7D] text-center sm:text-right"
                        >
                          Prefer a general enquiry first?
                        </Link>
                      </div>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
