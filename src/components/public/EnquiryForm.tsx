import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Shield } from 'lucide-react';
import { Input, Select, Textarea } from '../ui/FormFields';
import { Button } from '../ui/Button';
import { SupabaseConfigNotice } from '../ui/SupabaseConfigNotice';
import { invokeEdgeFunction, isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useToast } from '../../contexts/ToastContext';
import type { ServiceItem } from '../../types/database';

interface EnquiryFormProps {
  variant?: 'default' | 'structured';
}

export function EnquiryForm({ variant = 'default' }: EnquiryFormProps) {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceRequired, setServiceRequired] = useState(searchParams.get('service') || '');
  const [projectLocation, setProjectLocation] = useState('');
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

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

  if (submittedId) {
    return (
      <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="w-11 h-11 rounded-lg bg-white border border-[#16A34A]/30 text-[#16A34A] flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
            Enquiry Recorded
          </p>
          <h3 className="text-xl font-bold text-[#1E293B]">
            Thank You — Your Enquiry Is With Our Team
          </h3>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Reference ID:{' '}
            <span className="font-mono text-xs text-[#1E293B] bg-white px-2 py-0.5 rounded border border-slate-200">
              {submittedId}
            </span>
          </p>
          <p className="text-sm text-[#64748B] leading-relaxed">
            An authorized coordinator will review your requirements and follow up by phone or email.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button variant="outline" size="sm" onClick={() => setSubmittedId(null)}>
            Submit Another Enquiry
          </Button>
          <Link
            to="/request-site-visit"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#315B7D] hover:underline"
          >
            <span>Need an on-site measurement too? Request a Site Visit</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) return;

    if (!fullName.trim() || !phone.trim() || !serviceRequired.trim() || !description.trim()) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const matched = services.find((s) => s.title === serviceRequired);
      const res = await invokeEdgeFunction<{ enquiryId: string }>('submit-public-request', {
        requestType: 'enquiry',
        fullName,
        phone,
        email,
        serviceRequired,
        serviceId: matched?.id || null,
        projectLocation,
        description,
        honeypot,
        source: 'website',
      });
      setSubmittedId(res.enquiryId);
      setFullName('');
      setPhone('');
      setEmail('');
      setProjectLocation('');
      setDescription('');
      showToast('Your enquiry has been submitted.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit enquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const isStructured = variant === 'structured';

  return (
    <form onSubmit={handleSubmit} className={isStructured ? 'space-y-8' : 'space-y-5'}>
      {!isSupabaseConfigured && (
        <SupabaseConfigNotice context="Enquiry submissions are saved directly to Supabase PostgreSQL." />
      )}

      <div className="hidden" aria-hidden="true">
        <label htmlFor="enq-website-hp">Leave blank</label>
        <input
          id="enq-website-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {/* Section 1: Contact Details */}
      <fieldset className="space-y-4">
        {isStructured && (
          <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
            01 / Contact Details
          </legend>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-0.5">
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
          />
          <Input
            label="Phone Number"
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
          placeholder="Optional — for written follow-up"
        />
      </fieldset>

      {/* Section 2: Project Scope & Location */}
      <fieldset className="space-y-4">
        {isStructured && (
          <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
            02 / Service &amp; Project Location
          </legend>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-0.5">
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
              <option value="Custom Aluminium & Glass Work">
                Custom Aluminium &amp; Glass Work
              </option>
            </Select>
          ) : (
            <Input
              label="Service Required"
              required
              value={serviceRequired}
              onChange={(e) => setServiceRequired(e.target.value)}
              placeholder="Windows, partitions, curtain wall..."
            />
          )}

          <Input
            label="Project Location"
            value={projectLocation}
            onChange={(e) => setProjectLocation(e.target.value)}
            placeholder="City, area or landmark"
          />
        </div>
      </fieldset>

      {/* Section 3: Requirements */}
      <fieldset className="space-y-4">
        {isStructured && (
          <legend className="text-xs font-bold uppercase tracking-wider text-[#315B7D] pb-2 border-b border-slate-100 w-full">
            03 / Project Requirements
          </legend>
        )}
        <div className="pt-0.5">
          <Textarea
            label="Project Description"
            required
            rows={isStructured ? 5 : 4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your aluminium or glass requirements, approximate dimensions, finish preferences, or architectural questions..."
          />
        </div>
      </fieldset>

      <div className="pt-2 border-t border-slate-100 space-y-4">
        {isStructured && (
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3.5 flex items-start gap-3 text-xs text-[#64748B] leading-relaxed">
            <Shield className="w-4 h-4 text-[#315B7D] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Your enquiry is logged directly in our team workspace for prompt technical review. No
              spam or automated marketing sign-ups.
            </span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Button
            type="submit"
            size={isStructured ? 'lg' : 'md'}
            loading={submitting}
            disabled={!isSupabaseConfigured}
            className={isStructured ? 'w-full sm:w-auto px-7' : ''}
          >
            <span>
              {isSupabaseConfigured ? 'Submit Enquiry' : 'Connect Supabase to Submit'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
          {isStructured && (
            <Link
              to="/request-site-visit"
              className="text-xs font-medium text-[#64748B] hover:text-[#315B7D] text-center sm:text-right"
            >
              Ready for on-site measurements? Request a Site Visit
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
