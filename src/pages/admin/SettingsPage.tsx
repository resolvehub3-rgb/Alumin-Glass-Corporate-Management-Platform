import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  BellRing,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  FolderKanban,
  ImagePlus,
  Layers,
  Lock,
  MapPin,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { supabase } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';
import type {
  BusinessSettings,
  FaqItem,
  PortfolioProject,
  QuotationSettings,
  ServiceItem,
  Testimonial,
} from '../../types/database';

type TabKey =
  | 'profile'
  | 'services'
  | 'portfolio'
  | 'testimonials_faqs'
  | 'quotation_sec'
  | 'audit';

interface ServiceCategoryRow {
  id: string;
  name: string;
  slug: string;
}

interface SecuritySettingsRow {
  id: number;
  customer_link_expiry_days: number;
  otp_expiry_minutes: number;
  otp_max_attempts: number;
  require_otp_for_quotation_acceptance: boolean;
}

const SECTION_ACCENTS = {
  steel: {
    bar: 'from-[#315B7D] via-sky-500 to-blue-600',
    bg: 'from-sky-50/75 via-white to-white',
    border: 'border-sky-200/80',
    iconBg: 'bg-[#315B7D] text-white shadow-[#315B7D]/25',
    eyebrow: 'text-[#315B7D]',
    fieldFocus: '[&_input:focus]:border-[#315B7D] [&_textarea:focus]:border-[#315B7D] [&_select:focus]:border-[#315B7D]',
  },
  emerald: {
    bar: 'from-emerald-500 via-teal-500 to-emerald-600',
    bg: 'from-emerald-50/75 via-white to-white',
    border: 'border-emerald-200/80',
    iconBg: 'bg-emerald-600 text-white shadow-emerald-600/25',
    eyebrow: 'text-emerald-700',
    fieldFocus: '[&_input:focus]:border-emerald-600 [&_textarea:focus]:border-emerald-600 [&_select:focus]:border-emerald-600',
  },
  violet: {
    bar: 'from-violet-500 via-purple-500 to-indigo-600',
    bg: 'from-violet-50/75 via-white to-white',
    border: 'border-violet-200/80',
    iconBg: 'bg-violet-600 text-white shadow-violet-600/25',
    eyebrow: 'text-violet-700',
    fieldFocus: '[&_input:focus]:border-violet-600 [&_textarea:focus]:border-violet-600 [&_select:focus]:border-violet-600',
  },
  amber: {
    bar: 'from-amber-500 via-orange-400 to-amber-600',
    bg: 'from-amber-50/75 via-white to-white',
    border: 'border-amber-200/80',
    iconBg: 'bg-amber-500 text-white shadow-amber-500/25',
    eyebrow: 'text-amber-800',
    fieldFocus: '[&_input:focus]:border-amber-500 [&_textarea:focus]:border-amber-500 [&_select:focus]:border-amber-500',
  },
  teal: {
    bar: 'from-[#0F766E] via-teal-500 to-cyan-500',
    bg: 'from-teal-50/75 via-white to-white',
    border: 'border-teal-200/80',
    iconBg: 'bg-[#0F766E] text-white shadow-teal-700/25',
    eyebrow: 'text-[#0F766E]',
    fieldFocus: '[&_input:focus]:border-[#0F766E] [&_textarea:focus]:border-[#0F766E] [&_select:focus]:border-[#0F766E]',
  },
  indigo: {
    bar: 'from-indigo-500 via-blue-500 to-indigo-600',
    bg: 'from-indigo-50/75 via-white to-white',
    border: 'border-indigo-200/80',
    iconBg: 'bg-indigo-600 text-white shadow-indigo-600/25',
    eyebrow: 'text-indigo-700',
    fieldFocus: '[&_input:focus]:border-indigo-600 [&_textarea:focus]:border-indigo-600 [&_select:focus]:border-indigo-600',
  },
  rose: {
    bar: 'from-rose-500 via-red-500 to-amber-500',
    bg: 'from-rose-50/75 via-white to-white',
    border: 'border-rose-200/80',
    iconBg: 'bg-rose-600 text-white shadow-rose-600/25',
    eyebrow: 'text-rose-700',
    fieldFocus: '[&_input:focus]:border-rose-600 [&_textarea:focus]:border-rose-600 [&_select:focus]:border-rose-600',
  },
} as const;

type AccentKey = keyof typeof SECTION_ACCENTS;

function ColorfulSectionCard({
  accent,
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  delayMs = 0,
  children,
}: {
  accent: AccentKey;
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: typeof Building2;
  delayMs?: number;
  children: ReactNode;
}) {
  const theme = SECTION_ACCENTS[accent];
  return (
    <section
      style={{ animationDelay: `${delayMs}ms` }}
      className={`overflow-hidden rounded-2xl border ${theme.border} bg-gradient-to-br ${theme.bg} shadow-[0_14px_34px_-22px_rgba(15,23,42,0.22)] animate-hero-up`}
    >
      <div className={`h-1.5 w-full bg-gradient-to-r ${theme.bar}`} />
      <div className={`p-6 sm:p-7 space-y-5 ${theme.fieldFocus}`}>
        <div className="flex items-start gap-3.5 pb-4 border-b border-slate-200/70">
          <div
            className={`w-10 h-10 rounded-xl ${theme.iconBg} shadow-md flex items-center justify-center shrink-0`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className={`text-[11px] font-bold uppercase tracking-wider ${theme.eyebrow}`}>
              {eyebrow}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0F172A] mt-0.5">{title}</h2>
            <p className="text-xs text-[#475569] mt-0.5">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { isOwner, hasPermission, profile } = useAuth();
  const { settings, refresh } = useBusiness();
  const { showToast } = useToast();

  const canManageBiz = isOwner || hasPermission('settings.manage_selected');
  const canManageServices = isOwner || hasPermission('website.manage_services');
  const canManagePortfolio = isOwner || hasPermission('website.manage_portfolio');
  const canEditWebsite = isOwner || hasPermission('website.edit_content');

  const availableTabs = useMemo(
    () =>
      [
        canManageBiz && {
          id: 'profile' as TabKey,
          label: 'Company Profile & About',
          icon: Building2,
          activeBg: 'bg-[#315B7D] text-white border-[#254662]',
          iconColor: 'text-sky-200',
        },
        canManageServices && {
          id: 'services' as TabKey,
          label: 'Website Services',
          icon: Layers,
          activeBg: 'bg-[#0F766E] text-white border-teal-800',
          iconColor: 'text-teal-200',
        },
        canManagePortfolio && {
          id: 'portfolio' as TabKey,
          label: 'Website Portfolio',
          icon: FolderKanban,
          activeBg: 'bg-indigo-600 text-white border-indigo-700',
          iconColor: 'text-indigo-200',
        },
        canEditWebsite && {
          id: 'testimonials_faqs' as TabKey,
          label: 'Testimonials & FAQs',
          icon: MessageSquareQuote,
          activeBg: 'bg-violet-600 text-white border-violet-700',
          iconColor: 'text-violet-200',
        },
        canManageBiz && {
          id: 'quotation_sec' as TabKey,
          label: 'Quotation & Security',
          icon: Sliders,
          activeBg: 'bg-amber-600 text-white border-amber-700',
          iconColor: 'text-amber-100',
        },
        isOwner && {
          id: 'audit' as TabKey,
          label: 'Security Audit Logs',
          icon: ShieldCheck,
          activeBg: 'bg-[#1E293B] text-white border-slate-900',
          iconColor: 'text-rose-300',
        },
      ].filter(Boolean) as Array<{
        id: TabKey;
        label: string;
        icon: typeof Building2;
        activeBg: string;
        iconColor: string;
      }>,
    [canManageBiz, canManageServices, canManagePortfolio, canEditWebsite, isOwner],
  );

  const [tab, setTab] = useState<TabKey>(() => availableTabs[0]?.id || 'profile');

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === tab)) {
      setTab(availableTabs[0].id);
    }
  }, [availableTabs, tab]);

  const [bizForm, setBizForm] = useState<Partial<BusinessSettings>>({});
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [serviceCategories, setServiceCategories] = useState<ServiceCategoryRow[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioProject[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; entity_type: string; created_at: string }>
  >([]);

  // Service creation fields
  const [srvTitle, setSrvTitle] = useState('');
  const [srvCatId, setSrvCatId] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvFullDesc, setSrvFullDesc] = useState('');
  const [srvSpecs, setSrvSpecs] = useState('');
  const [srvFeatured, setSrvFeatured] = useState(true);
  const [srvImageFile, setSrvImageFile] = useState<File | null>(null);

  // Portfolio creation fields
  const [projTitle, setProjTitle] = useState('');
  const [projCat, setProjCat] = useState('Aluminium Windows');
  const [projLoc, setProjLoc] = useState('');
  const [projDate, setProjDate] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projImageFile, setProjImageFile] = useState<File | null>(null);
  const [projBeforeFile, setProjBeforeFile] = useState<File | null>(null);
  const [projAfterFile, setProjAfterFile] = useState<File | null>(null);

  // Testimonials & FAQs
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [testName, setTestName] = useState('');
  const [testRole, setTestRole] = useState('');
  const [testOrg, setTestOrg] = useState('');
  const [testQuote, setTestQuote] = useState('');

  // Notification, quotation & security settings
  const [adminAlertPhone, setAdminAlertPhone] = useState('');
  const [senderId, setSenderId] = useState('');
  const [quotForm, setQuotForm] = useState<Partial<QuotationSettings>>({});
  const [secForm, setSecForm] = useState<Partial<SecuritySettingsRow>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    if (settings) setBizForm(settings);

    const [sRes, scRes, pRes, tRes, fRes, nRes, qRes, secRes, aRes] = await Promise.all([
      supabase.from('services').select('*, service_categories(name)').order('display_order'),
      supabase.from('service_categories').select('id, name, slug').order('display_order'),
      supabase.from('portfolio_projects').select('*').order('display_order'),
      supabase.from('testimonials').select('*').order('display_order'),
      supabase.from('faqs').select('*').order('display_order'),
      supabase.from('notification_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('quotation_settings').select('*').eq('id', 1).maybeSingle(),
      isOwner
        ? supabase.from('security_settings').select('*').eq('id', 1).maybeSingle()
        : Promise.resolve({ data: null }),
      isOwner
        ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
        : Promise.resolve({ data: [] }),
    ]);

    setServices((sRes.data as ServiceItem[]) || []);
    setServiceCategories((scRes.data as ServiceCategoryRow[]) || []);
    setPortfolio((pRes.data as PortfolioProject[]) || []);
    setTestimonials((tRes.data as Testimonial[]) || []);
    setFaqs((fRes.data as FaqItem[]) || []);
    if (nRes.data) {
      setAdminAlertPhone(nRes.data.admin_alert_phone || '');
      setSenderId(nRes.data.sms_sender_id || '');
    }
    if (qRes.data) setQuotForm(qRes.data as QuotationSettings);
    if (secRes.data) setSecForm(secRes.data as SecuritySettingsRow);
    setAuditLogs(aRes.data || []);
    setLoading(false);
  }, [settings, isOwner]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const uploadPublicMedia = async (folder: string, file: File): Promise<string> => {
    if (!supabase) throw new Error('Supabase unavailable');
    const path = `${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error } = await supabase.storage.from('public-website-media').upload(path, file);
    if (error) throw error;
    const { data } = supabase.storage.from('public-website-media').getPublicUrl(path);
    return data.publicUrl;
  };

  const handleSaveBusiness = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const nextLogoUrl = logoFile
        ? await uploadPublicMedia('brand', logoFile)
        : bizForm.logo_url || null;

      const { error } = await supabase
        .from('business_settings')
        .update({
          company_name: bizForm.company_name || '',
          tagline: bizForm.tagline || '',
          logo_url: nextLogoUrl,
          primary_phone: bizForm.primary_phone || '',
          secondary_phone: bizForm.secondary_phone || null,
          whatsapp_number: bizForm.whatsapp_number || null,
          email: bizForm.email || '',
          physical_address: bizForm.physical_address || '',
          city_region: bizForm.city_region || null,
          working_hours: bizForm.working_hours || '',
          about_intro: bizForm.about_intro || '',
          about_background: bizForm.about_background || '',
          about_mission: bizForm.about_mission || '',
          about_vision: bizForm.about_vision || '',
          about_values: bizForm.about_values || '',
          about_capabilities: bizForm.about_capabilities || '',
          currency_code: bizForm.currency_code || 'GHS',
          timezone: bizForm.timezone || 'Africa/Accra',
          updated_by: profile?.id || null,
        })
        .eq('id', 1);
      if (error) throw error;

      await supabase
        .from('notification_settings')
        .update({
          admin_alert_phone: adminAlertPhone.trim() || null,
          sms_sender_id: senderId.trim() || null,
        })
        .eq('id', 1);

      setLogoFile(null);
      await refresh();
      showToast('Company profile & SMS alert settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateServiceCategory = async () => {
    if (!supabase || !newCatName.trim()) return;
    setSaving(true);
    try {
      const slug = `${newCatName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const { data, error } = await supabase
        .from('service_categories')
        .insert({
          name: newCatName.trim(),
          slug,
          display_order: serviceCategories.length + 1,
        })
        .select('id, name, slug')
        .single();
      if (error) throw error;
      setNewCatName('');
      if (data) setSrvCatId(data.id);
      showToast(`Category "${data?.name}" created.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !srvTitle.trim() || !srvDesc.trim()) return;
    setSaving(true);
    try {
      const imageUrl = srvImageFile ? await uploadPublicMedia('services', srvImageFile) : null;
      const slug = `${srvTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
      const { error } = await supabase.from('services').insert({
        title: srvTitle.trim(),
        category_id: srvCatId || null,
        slug,
        short_description: srvDesc.trim(),
        full_description: srvFullDesc.trim() || null,
        specifications: srvSpecs.trim() || null,
        image_url: imageUrl,
        is_published: true,
        is_featured: srvFeatured,
        created_by: profile?.id || null,
      });
      if (error) throw error;
      setSrvTitle('');
      setSrvDesc('');
      setSrvFullDesc('');
      setSrvSpecs('');
      setSrvImageFile(null);
      showToast('Service published to website.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add service.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPortfolio = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !projTitle.trim() || !projDesc.trim()) return;
    setSaving(true);
    try {
      const [mainUrl, beforeUrl, afterUrl] = await Promise.all([
        projImageFile ? uploadPublicMedia('portfolio', projImageFile) : Promise.resolve(null),
        projBeforeFile ? uploadPublicMedia('portfolio', projBeforeFile) : Promise.resolve(null),
        projAfterFile ? uploadPublicMedia('portfolio', projAfterFile) : Promise.resolve(null),
      ]);
      const { error } = await supabase.from('portfolio_projects').insert({
        title: projTitle.trim(),
        category: projCat,
        location: projLoc.trim() || null,
        completion_date: projDate.trim() || null,
        description: projDesc.trim(),
        main_image_url: mainUrl,
        before_image_url: beforeUrl,
        after_image_url: afterUrl,
        is_published: true,
        is_featured: true,
        created_by: profile?.id || null,
      });
      if (error) throw error;
      setProjTitle('');
      setProjLoc('');
      setProjDate('');
      setProjDesc('');
      setProjImageFile(null);
      setProjBeforeFile(null);
      setProjAfterFile(null);
      showToast('Portfolio project published.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFaq = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !faqQ.trim() || !faqA.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('faqs').insert({
        question: faqQ.trim(),
        answer: faqA.trim(),
        is_published: true,
        created_by: profile?.id || null,
      });
      if (error) throw error;
      setFaqQ('');
      setFaqA('');
      showToast('FAQ published.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTestimonial = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !testName.trim() || !testQuote.trim()) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('testimonials').insert({
        client_name: testName.trim(),
        client_role: testRole.trim() || null,
        organization: testOrg.trim() || null,
        quote: testQuote.trim(),
        is_published: true,
        created_by: profile?.id || null,
      });
      if (error) throw error;
      setTestName('');
      setTestRole('');
      setTestOrg('');
      setTestQuote('');
      showToast('Testimonial published.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish testimonial.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveQuotationAndSecurity = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const { error: qErr } = await supabase
        .from('quotation_settings')
        .update({
          quotation_prefix: quotForm.quotation_prefix || 'QT-',
          project_prefix: quotForm.project_prefix || 'PRJ-',
          default_validity_days: Number(quotForm.default_validity_days || 14),
          default_payment_terms: quotForm.default_payment_terms || '',
          default_terms_conditions: quotForm.default_terms_conditions || '',
          enable_tax: Boolean(quotForm.enable_tax),
          default_tax_rate: Number(quotForm.default_tax_rate || 0),
          tax_label: quotForm.tax_label || 'VAT',
          expose_cost_breakdown_to_customer: Boolean(quotForm.expose_cost_breakdown_to_customer),
          updated_by: profile?.id || null,
        })
        .eq('id', 1);
      if (qErr) throw qErr;

      if (isOwner) {
        const { error: sErr } = await supabase
          .from('security_settings')
          .update({
            customer_link_expiry_days: Number(secForm.customer_link_expiry_days || 14),
            otp_expiry_minutes: Number(secForm.otp_expiry_minutes || 10),
            otp_max_attempts: Number(secForm.otp_max_attempts || 5),
            require_otp_for_quotation_acceptance: Boolean(
              secForm.require_otp_for_quotation_acceptance ?? true,
            ),
            updated_by: profile?.id || null,
          })
          .eq('id', 1);
        if (sErr) throw sErr;
      }

      showToast('Quotation & security policies saved.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Settings & Website CMS"
      actions={
        <button
          type="button"
          onClick={() => loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#1E293B] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-xs transition-all whitespace-nowrap"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#315B7D] ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Reload Settings</span>
          <span className="sm:hidden">Reload</span>
        </button>
      }
    >
      <div className="space-y-7">
        {/* Charcoal Architectural Settings Header Band */}
        <section className="relative overflow-hidden rounded-2xl bg-[#1E293B] text-white p-6 sm:p-7 shadow-[0_18px_45px_-24px_rgba(15,23,42,0.55)] animate-hero-up">
          <div className="pointer-events-none absolute inset-0 architectural-grid-bg" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#315B7D]/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -left-20 -bottom-24 w-64 h-64 rounded-full bg-teal-500/15 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/30 text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                  Company &amp; CMS Control
                </span>
                <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-200 tabular-nums">
                  {bizForm.currency_code || settings?.currency_code || 'GHS'} ·{' '}
                  {bizForm.timezone || settings?.timezone || 'Africa/Accra'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Business Identity, Public Website &amp; System Policies
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Changes saved here sync straight to PostgreSQL and publish immediately to the
                public website, customer quotation links, and SMS workflows.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                  Services
                </p>
                <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                  {services.length}
                </p>
              </div>
              <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                  Portfolio
                </p>
                <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                  {portfolio.length}
                </p>
              </div>
              <div className="px-4 py-3 rounded-xl bg-white/10 border border-white/15 backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                  FAQs &amp; Reviews
                </p>
                <p className="text-xl font-extrabold text-white tabular-nums mt-0.5">
                  {faqs.length + testimonials.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Animated Colorful Module Tab Bar */}
        <nav aria-label="Settings sections" className="flex flex-wrap gap-2.5">
          {availableTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all duration-200 ${
                  active
                    ? `${item.activeBg} shadow-md -translate-y-0.5`
                    : 'bg-white border-slate-200 text-[#1E293B] hover:border-slate-300 hover:bg-slate-50 shadow-xs'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? item.iconColor : 'text-[#64748B]'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: COMPANY PROFILE & ABOUT */}
        {tab === 'profile' && canManageBiz && (
          <form key="tab-profile" onSubmit={handleSaveBusiness} className="space-y-6">
            <ColorfulSectionCard
              accent="steel"
              eyebrow="01 / Brand & Regional Defaults"
              title="Company Identity & Currency"
              subtitle="Displayed across public headers, footers, quotations, and customer receipts."
              icon={Building2}
              delayMs={20}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Company Legal / Trading Name"
                    value={bizForm.company_name || ''}
                    onChange={(e) => setBizForm({ ...bizForm, company_name: e.target.value })}
                    placeholder="Architectural Aluminium & Glass Ltd"
                  />
                </div>
                <Input
                  label="Currency Code"
                  value={bizForm.currency_code || 'GHS'}
                  onChange={(e) => setBizForm({ ...bizForm, currency_code: e.target.value })}
                />
                <Input
                  label="Business Timezone"
                  value={bizForm.timezone || 'Africa/Accra'}
                  onChange={(e) => setBizForm({ ...bizForm, timezone: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-8">
                  <Input
                    label="Corporate Tagline"
                    value={bizForm.tagline || ''}
                    onChange={(e) => setBizForm({ ...bizForm, tagline: e.target.value })}
                    placeholder="Precision architectural aluminium fabrication, curtain wall systems, and structural glazing."
                  />
                </div>
                <div className="lg:col-span-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-[#1E293B]">Company Logo</span>
                    <div className="flex items-center gap-3 rounded-lg border border-dashed border-sky-300 bg-sky-50/60 px-3.5 py-2 text-xs text-[#1E293B]">
                      {bizForm.logo_url && !logoFile && (
                        <img
                          src={bizForm.logo_url}
                          alt="Company logo"
                          referrerPolicy="no-referrer"
                          className="h-7 w-7 rounded object-contain bg-white p-0.5 border border-slate-200"
                        />
                      )}
                      <Upload className="w-4 h-4 text-[#315B7D] shrink-0" aria-hidden="true" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                        className="w-full text-xs file:hidden cursor-pointer text-[#315B7D] font-semibold"
                      />
                    </div>
                  </label>
                </div>
              </div>
            </ColorfulSectionCard>

            <ColorfulSectionCard
              accent="emerald"
              eyebrow="02 / Public Contact Channels"
              title="Phone, Showroom & Working Hours"
              subtitle="Published dynamically on your /contact page, footer, and automated confirmations."
              icon={MapPin}
              delayMs={70}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Input
                  label="Primary Telephone"
                  value={bizForm.primary_phone || ''}
                  onChange={(e) => setBizForm({ ...bizForm, primary_phone: e.target.value })}
                  placeholder="+233 ..."
                />
                <Input
                  label="Secondary Telephone"
                  value={bizForm.secondary_phone || ''}
                  onChange={(e) => setBizForm({ ...bizForm, secondary_phone: e.target.value })}
                />
                <Input
                  label="WhatsApp Number"
                  value={bizForm.whatsapp_number || ''}
                  onChange={(e) => setBizForm({ ...bizForm, whatsapp_number: e.target.value })}
                />
                <Input
                  label="Company Email"
                  type="email"
                  value={bizForm.email || ''}
                  onChange={(e) => setBizForm({ ...bizForm, email: e.target.value })}
                />
                <Input
                  label="City / Region"
                  value={bizForm.city_region || ''}
                  onChange={(e) => setBizForm({ ...bizForm, city_region: e.target.value })}
                  placeholder="Accra, Greater Accra"
                />
                <Input
                  label="Working Hours"
                  value={bizForm.working_hours || ''}
                  onChange={(e) => setBizForm({ ...bizForm, working_hours: e.target.value })}
                  placeholder="Mon–Sat, 8:00 AM – 5:00 PM"
                />
              </div>
              <Input
                label="Physical Office / Workshop Address"
                value={bizForm.physical_address || ''}
                onChange={(e) => setBizForm({ ...bizForm, physical_address: e.target.value })}
                placeholder="Street address, industrial plot, or landmark"
              />
            </ColorfulSectionCard>

            <ColorfulSectionCard
              accent="violet"
              eyebrow="03 / Public /about Dossier"
              title="About Us, Mission, Vision & Capabilities"
              subtitle="Powers the interactive five-section corporate dossier on the public /about page."
              icon={CheckCircle2}
              delayMs={120}
            >
              <Textarea
                label="About Hero Introduction"
                rows={2}
                value={bizForm.about_intro || ''}
                onChange={(e) => setBizForm({ ...bizForm, about_intro: e.target.value })}
              />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Textarea
                  label="Company Background"
                  rows={3}
                  value={bizForm.about_background || ''}
                  onChange={(e) => setBizForm({ ...bizForm, about_background: e.target.value })}
                />
                <Textarea
                  label="Technical Capabilities"
                  rows={3}
                  value={bizForm.about_capabilities || ''}
                  onChange={(e) => setBizForm({ ...bizForm, about_capabilities: e.target.value })}
                />
                <Textarea
                  label="Our Mission"
                  rows={3}
                  value={bizForm.about_mission || ''}
                  onChange={(e) => setBizForm({ ...bizForm, about_mission: e.target.value })}
                />
                <Textarea
                  label="Our Vision"
                  rows={3}
                  value={bizForm.about_vision || ''}
                  onChange={(e) => setBizForm({ ...bizForm, about_vision: e.target.value })}
                />
              </div>
              <Textarea
                label="Core Values"
                rows={2}
                value={bizForm.about_values || ''}
                onChange={(e) => setBizForm({ ...bizForm, about_values: e.target.value })}
              />
            </ColorfulSectionCard>

            <ColorfulSectionCard
              accent="amber"
              eyebrow="04 / SasuSync SMS Dispatch"
              title="Admin Alert & Sender ID Routing"
              subtitle="Controls which company mobile receives instant SMS alerts for new leads and appointments."
              icon={BellRing}
              delayMs={160}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Admin Alert SMS Phone (SasuSync)"
                  value={adminAlertPhone}
                  onChange={(e) => setAdminAlertPhone(e.target.value)}
                  placeholder="+233 ..."
                />
                <Input
                  label="Approved SasuSync Sender ID"
                  value={senderId}
                  onChange={(e) => setSenderId(e.target.value)}
                  placeholder="Max 11 characters"
                />
              </div>
            </ColorfulSectionCard>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#1E293B] text-white px-6 py-4 shadow-lg border border-slate-700">
              <p className="text-xs text-slate-300">
                Save to update public contact details, About Us dossier, and SMS routing in Supabase.
              </p>
              <Button type="submit" loading={saving} className="w-full sm:w-auto sm:ml-auto shrink-0">
                Save Company Settings
              </Button>
            </div>
          </form>
        )}

        {/* TAB 2: WEBSITE SERVICES */}
        {tab === 'services' && canManageServices && (
          <div key="tab-services" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5 space-y-6">
              <ColorfulSectionCard
                accent="teal"
                eyebrow="Publish Service"
                title="Add Architectural Service"
                subtitle="Published services appear on /home, /services, and customer request forms."
                icon={Layers}
              >
                <form onSubmit={handleAddService} className="space-y-4">
                  <Input
                    label="Service Title"
                    required
                    value={srvTitle}
                    onChange={(e) => setSrvTitle(e.target.value)}
                    placeholder="e.g. Heavy-Duty Sliding Aluminium Doors"
                  />

                  <div className="space-y-2">
                    <Select
                      label="Service Category"
                      value={srvCatId}
                      onChange={(e) => setSrvCatId(e.target.value)}
                    >
                      <option value="">General Services</option>
                      {serviceCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </Select>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Or add new category..."
                        aria-label="New category name"
                        className="flex-1 rounded-md border border-teal-200 bg-white px-3 py-1.5 text-xs text-[#1E293B] placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCreateServiceCategory}
                        disabled={!newCatName.trim() || saving}
                        className="px-3 py-1.5 rounded-md text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        + Add Category
                      </button>
                    </div>
                  </div>

                  <Textarea
                    label="Short Summary"
                    rows={2}
                    required
                    value={srvDesc}
                    onChange={(e) => setSrvDesc(e.target.value)}
                    placeholder="Brief customer-facing overview displayed on cards..."
                  />
                  <Textarea
                    label="Detailed Description (Optional)"
                    rows={3}
                    value={srvFullDesc}
                    onChange={(e) => setSrvFullDesc(e.target.value)}
                  />
                  <Input
                    label="Technical Specifications (Optional)"
                    value={srvSpecs}
                    onChange={(e) => setSrvSpecs(e.target.value)}
                    placeholder="e.g. 6063-T5 thermally broken profile, 10mm tempered glass"
                  />

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-[#1E293B]">Service Photograph</span>
                    <div className="rounded-xl border border-dashed border-teal-300 bg-teal-50/50 p-4 flex items-center gap-3">
                      <ImagePlus className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1E293B] truncate">
                          {srvImageFile ? srvImageFile.name : 'Choose an image for this service'}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Uploads to public-website-media/services
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setSrvImageFile(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1E293B] pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={srvFeatured}
                      onChange={(e) => setSrvFeatured(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span>Feature this service on the public Home Page</span>
                  </label>

                  <Button type="submit" loading={saving} className="w-full">
                    <Plus className="w-4 h-4" />
                    <span>Publish Service</span>
                  </Button>
                </form>
              </ColorfulSectionCard>
            </div>

            <div className="xl:col-span-7">
              <ColorfulSectionCard
                accent="steel"
                eyebrow="Live Directory"
                title={`Published Services (${services.length})`}
                subtitle="Currently live offerings synced with the public website."
                icon={Layers}
                delayMs={60}
              >
                {services.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center space-y-2">
                    <Layers className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-bold text-[#1E293B]">No services published yet</p>
                    <p className="text-xs text-[#64748B]">
                      Use the form on the left to publish your first aluminium or glass service.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {services.map((s) => (
                      <div
                        key={s.id}
                        className="group p-4 rounded-xl border border-slate-200 bg-white hover:border-teal-300 hover:shadow-md transition-all flex items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          {s.image_url ? (
                            <img
                              src={s.image_url}
                              alt={s.title}
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-lg bg-teal-50 border border-teal-200 text-[#0F766E] flex items-center justify-center shrink-0">
                              <Layers className="w-5 h-5" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-teal-50 text-[#0F766E] border border-teal-200 text-[10px] font-bold uppercase tracking-wider">
                                {s.service_categories?.name || 'General Services'}
                              </span>
                              {s.is_featured && (
                                <span className="px-2 py-0.5 rounded bg-sky-50 text-[#315B7D] border border-sky-200 text-[10px] font-bold uppercase tracking-wider">
                                  Featured
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-[#1E293B]">{s.title}</p>
                            <p className="text-xs text-[#64748B] line-clamp-2">
                              {s.short_description}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete ${s.title}`}
                          onClick={async () => {
                            await supabase?.from('services').delete().eq('id', s.id);
                            showToast(`Removed "${s.title}".`, 'info');
                            loadAll();
                          }}
                          className="p-2 rounded-lg text-[#DC2626] hover:bg-rose-50 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </ColorfulSectionCard>
            </div>
          </div>
        )}

        {/* TAB 3: WEBSITE PORTFOLIO */}
        {tab === 'portfolio' && canManagePortfolio && (
          <div key="tab-portfolio" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">
              <ColorfulSectionCard
                accent="indigo"
                eyebrow="Publish Project"
                title="Add Completed Installation"
                subtitle="Showcase verified completed projects with optional Before & After photos."
                icon={FolderKanban}
              >
                <form onSubmit={handleAddPortfolio} className="space-y-4">
                  <Input
                    label="Project Title"
                    required
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="e.g. Commercial Curtain Wall Elevation"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select
                      label="Category"
                      value={projCat}
                      onChange={(e) => setProjCat(e.target.value)}
                    >
                      <option value="Aluminium Windows">Aluminium Windows</option>
                      <option value="Aluminium Doors">Aluminium Doors</option>
                      <option value="Curtain Wall Systems">Curtain Wall Systems</option>
                      <option value="Office Partitions">Office Partitions</option>
                      <option value="Glass Railings">Glass Railings</option>
                      <option value="Glass Installations">Glass Installations</option>
                    </Select>
                    <Input
                      label="Location"
                      value={projLoc}
                      onChange={(e) => setProjLoc(e.target.value)}
                      placeholder="e.g. Airport Residential"
                    />
                  </div>
                  <Input
                    label="Completion Date (Optional)"
                    type="date"
                    value={projDate}
                    onChange={(e) => setProjDate(e.target.value)}
                  />
                  <Textarea
                    label="Project Summary"
                    rows={3}
                    required
                    value={projDesc}
                    onChange={(e) => setProjDesc(e.target.value)}
                  />

                  <div className="grid grid-cols-1 gap-2.5">
                    {[
                      { label: 'Main Project Photo', file: projImageFile, setFile: setProjImageFile },
                      { label: 'Before Installation (Optional)', file: projBeforeFile, setFile: setProjBeforeFile },
                      { label: 'After Installation (Optional)', file: projAfterFile, setFile: setProjAfterFile },
                    ].map((picker) => (
                      <label
                        key={picker.label}
                        className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ImagePlus className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                          <span className="text-xs font-semibold text-[#1E293B] truncate">
                            {picker.file ? picker.file.name : picker.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-indigo-600 shrink-0">
                          Browse
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => picker.setFile(e.target.files?.[0] || null)}
                          className="sr-only"
                        />
                      </label>
                    ))}
                  </div>

                  <Button type="submit" loading={saving} className="w-full">
                    <Plus className="w-4 h-4" />
                    <span>Publish Project</span>
                  </Button>
                </form>
              </ColorfulSectionCard>
            </div>

            <div className="xl:col-span-7">
              <ColorfulSectionCard
                accent="steel"
                eyebrow="Portfolio Archive"
                title={`Published Projects (${portfolio.length})`}
                subtitle="Displayed on /home and the interactive /projects gallery."
                icon={FolderKanban}
                delayMs={60}
              >
                {portfolio.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center space-y-2">
                    <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-bold text-[#1E293B]">No portfolio projects published yet</p>
                    <p className="text-xs text-[#64748B]">
                      Upload your first completed project photo using the form.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {portfolio.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                      >
                        {p.main_image_url && (
                          <img
                            src={p.main_image_url}
                            alt={p.title}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[16/10] object-cover border-b border-slate-100"
                          />
                        )}
                        <div className="p-4 flex-1 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                              {p.category}
                              {p.location ? ` · ${p.location}` : ''}
                            </p>
                            <p className="text-sm font-bold text-[#1E293B] mt-0.5 truncate">
                              {p.title}
                            </p>
                            <p className="text-xs text-[#64748B] line-clamp-2 mt-1">
                              {p.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete ${p.title}`}
                            onClick={async () => {
                              await supabase?.from('portfolio_projects').delete().eq('id', p.id);
                              showToast(`Removed "${p.title}".`, 'info');
                              loadAll();
                            }}
                            className="p-2 rounded-lg text-[#DC2626] hover:bg-rose-50 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ColorfulSectionCard>
            </div>
          </div>
        )}

        {/* TAB 4: TESTIMONIALS & FAQS */}
        {tab === 'testimonials_faqs' && canEditWebsite && (
          <div key="tab-cms" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ColorfulSectionCard
              accent="emerald"
              eyebrow="Client Proof"
              title="Verified Testimonials"
              subtitle="Approved customer feedback shown on the public website."
              icon={MessageSquareQuote}
            >
              <form onSubmit={handleAddTestimonial} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Input
                    label="Client Name"
                    required
                    value={testName}
                    onChange={(e) => setTestName(e.target.value)}
                  />
                  <Input
                    label="Role / Title"
                    value={testRole}
                    onChange={(e) => setTestRole(e.target.value)}
                    placeholder="e.g. Project Architect"
                  />
                </div>
                <Input
                  label="Organization / Estate"
                  value={testOrg}
                  onChange={(e) => setTestOrg(e.target.value)}
                />
                <Textarea
                  label="Testimonial Quote"
                  required
                  rows={2}
                  value={testQuote}
                  onChange={(e) => setTestQuote(e.target.value)}
                />
                <Button type="submit" size="sm" loading={saving}>
                  <Plus className="w-4 h-4" />
                  <span>Publish Testimonial</span>
                </Button>
              </form>

              <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
                {testimonials.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No testimonials published yet.</p>
                ) : (
                  testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-[#1E293B]">
                          {t.client_name}
                          {t.organization ? ` · ${t.organization}` : ''}
                        </p>
                        <p className="text-[#475569] italic">“{t.quote}”</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete testimonial from ${t.client_name}`}
                        onClick={async () => {
                          await supabase?.from('testimonials').delete().eq('id', t.id);
                          loadAll();
                        }}
                        className="p-1.5 text-[#DC2626] hover:bg-rose-50 rounded-md shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </ColorfulSectionCard>

            <ColorfulSectionCard
              accent="violet"
              eyebrow="Customer Guidance"
              title="Frequently Asked Questions"
              subtitle="Questions & answers displayed interactively on the home page."
              icon={MessageSquareQuote}
              delayMs={70}
            >
              <form onSubmit={handleAddFaq} className="space-y-3.5">
                <Input
                  label="Question"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                />
                <Textarea
                  label="Answer"
                  required
                  rows={3}
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                />
                <Button type="submit" size="sm" loading={saving}>
                  <Plus className="w-4 h-4" />
                  <span>Publish FAQ</span>
                </Button>
              </form>

              <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
                {faqs.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No FAQs published yet.</p>
                ) : (
                  faqs.map((f) => (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-[#1E293B]">{f.question}</p>
                        <p className="text-[#475569]">{f.answer}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete FAQ ${f.question}`}
                        onClick={async () => {
                          await supabase?.from('faqs').delete().eq('id', f.id);
                          loadAll();
                        }}
                        className="p-1.5 text-[#DC2626] hover:bg-rose-50 rounded-md shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </ColorfulSectionCard>
          </div>
        )}

        {/* TAB 5: QUOTATION & SECURITY POLICIES */}
        {tab === 'quotation_sec' && canManageBiz && (
          <form
            key="tab-quot-sec"
            onSubmit={handleSaveQuotationAndSecurity}
            className="space-y-6"
          >
            <ColorfulSectionCard
              accent="amber"
              eyebrow="Commercial Numbering & Tax"
              title="Quotation & Project Defaults"
              subtitle="Controls document prefixes, validity windows, optional VAT, and default customer terms."
              icon={FileSpreadsheet}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Quotation Number Prefix"
                  value={quotForm.quotation_prefix || 'QT-'}
                  onChange={(e) =>
                    setQuotForm({ ...quotForm, quotation_prefix: e.target.value })
                  }
                />
                <Input
                  label="Project Code Prefix"
                  value={quotForm.project_prefix || 'PRJ-'}
                  onChange={(e) => setQuotForm({ ...quotForm, project_prefix: e.target.value })}
                />
                <Input
                  label="Default Quote Validity (Days)"
                  type="number"
                  min={1}
                  value={String(quotForm.default_validity_days ?? 14)}
                  onChange={(e) =>
                    setQuotForm({ ...quotForm, default_validity_days: Number(e.target.value) })
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs font-bold text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(quotForm.enable_tax)}
                    onChange={(e) => setQuotForm({ ...quotForm, enable_tax: e.target.checked })}
                    className="rounded border-amber-400 text-amber-600"
                  />
                  <span>Enable Optional Tax on Quotations</span>
                </label>
                <Input
                  label="Tax Label"
                  value={quotForm.tax_label || 'VAT'}
                  onChange={(e) => setQuotForm({ ...quotForm, tax_label: e.target.value })}
                />
                <Input
                  label="Default Tax Rate (%)"
                  type="number"
                  step="0.01"
                  min={0}
                  value={String(quotForm.default_tax_rate ?? 0)}
                  onChange={(e) =>
                    setQuotForm({ ...quotForm, default_tax_rate: Number(e.target.value) })
                  }
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Textarea
                  label="Default Payment Terms"
                  rows={3}
                  value={quotForm.default_payment_terms || ''}
                  onChange={(e) =>
                    setQuotForm({ ...quotForm, default_payment_terms: e.target.value })
                  }
                />
                <Textarea
                  label="Default Terms & Conditions"
                  rows={3}
                  value={quotForm.default_terms_conditions || ''}
                  onChange={(e) =>
                    setQuotForm({ ...quotForm, default_terms_conditions: e.target.value })
                  }
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(quotForm.expose_cost_breakdown_to_customer)}
                  onChange={(e) =>
                    setQuotForm({
                      ...quotForm,
                      expose_cost_breakdown_to_customer: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 text-amber-600"
                />
                <span>Expose internal cost breakdown line items on customer quotation links</span>
              </label>
            </ColorfulSectionCard>

            {isOwner && (
              <ColorfulSectionCard
                accent="rose"
                eyebrow="Owner Security Controls"
                title="Customer Secure Links & OTP Verification"
                subtitle="Owner-only controls governing tokenized customer access windows and SMS OTP verification."
                icon={Lock}
                delayMs={70}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Secure Link Expiry (Days)"
                    type="number"
                    min={1}
                    value={String(secForm.customer_link_expiry_days ?? 14)}
                    onChange={(e) =>
                      setSecForm({
                        ...secForm,
                        customer_link_expiry_days: Number(e.target.value),
                      })
                    }
                  />
                  <Input
                    label="OTP Code Lifetime (Minutes)"
                    type="number"
                    min={1}
                    value={String(secForm.otp_expiry_minutes ?? 10)}
                    onChange={(e) =>
                      setSecForm({ ...secForm, otp_expiry_minutes: Number(e.target.value) })
                    }
                  />
                  <Input
                    label="Max OTP Verification Attempts"
                    type="number"
                    min={1}
                    value={String(secForm.otp_max_attempts ?? 5)}
                    onChange={(e) =>
                      setSecForm({ ...secForm, otp_max_attempts: Number(e.target.value) })
                    }
                  />
                </div>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-xs font-bold text-[#1E293B] cursor-pointer w-fit">
                  <input
                    type="checkbox"
                    checked={Boolean(secForm.require_otp_for_quotation_acceptance ?? true)}
                    onChange={(e) =>
                      setSecForm({
                        ...secForm,
                        require_otp_for_quotation_acceptance: e.target.checked,
                      })
                    }
                    className="rounded border-rose-400 text-rose-600"
                  />
                  <span>Require SMS OTP confirmation before customer can accept a quotation</span>
                </label>
              </ColorfulSectionCard>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#1E293B] text-white px-6 py-4 shadow-lg border border-slate-700">
              <p className="text-xs text-slate-300">
                Applies document numbering, optional tax rules, and OTP security policies across customer links.
              </p>
              <Button type="submit" loading={saving} className="w-full sm:w-auto sm:ml-auto shrink-0">
                Save Quotation &amp; Security Settings
              </Button>
            </div>
          </form>
        )}

        {/* TAB 6: SECURITY AUDIT LOGS */}
        {tab === 'audit' && isOwner && (
          <ColorfulSectionCard
            key="tab-audit"
            accent="rose"
            eyebrow="Owner Governance"
            title="Immutable Security Audit Trail"
            subtitle="Last 50 critical account, quotation, payment, and configuration events."
            icon={ShieldCheck}
          >
            {auditLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-[#1E293B]">No audit events recorded yet</p>
                <p className="text-xs text-[#64748B]">
                  Security actions and critical state transitions are logged automatically.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F1F5F9] border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-bold text-[#1E293B]">Action</th>
                      <th className="px-4 py-3 font-bold text-[#1E293B]">Entity</th>
                      <th className="px-4 py-3 font-bold text-[#1E293B] text-right">
                        Timestamp ({settings?.timezone || 'Africa/Accra'})
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-semibold text-[#1E293B]">{a.action}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded bg-[#1E293B] text-white font-mono text-[10px] uppercase">
                            {a.entity_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#64748B]">
                          {formatBusinessDateTime(a.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ColorfulSectionCard>
        )}
      </div>
    </AdminLayout>
  );
}
