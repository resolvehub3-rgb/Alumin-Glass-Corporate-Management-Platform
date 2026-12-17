import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Download, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { SupabaseConfigNotice } from '../../components/ui/SupabaseConfigNotice';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../lib/calculations';
import { generateQuotationPdf } from '../../lib/pdf';
import { usePageSeo } from '../../lib/seo';
import { invokeEdgeFunction, isSupabaseConfigured } from '../../lib/supabase';
import { formatBusinessDateTime } from '../../lib/workflows';

interface CustomerQuotationResponse {
  business: {
    company_name: string;
    logo_url: string | null;
    primary_phone: string;
    email: string;
    physical_address: string;
    currency_code: string;
  } | null;
  quotation: {
    id: string;
    version_label: string;
    status: string;
    materials_subtotal: number;
    labour_cost: number;
    fabrication_cost: number;
    installation_cost: number;
    other_costs: number;
    other_costs_description: string | null;
    discount_amount: number;
    tax_amount: number;
    total_amount: number;
    payment_terms: string;
    validity_date: string;
    terms_conditions: string;
    issued_at: string | null;
    quotations: {
      quotation_number: string;
      project_title: string;
      project_description: string;
      customers: {
        full_name: string;
        phone_primary: string;
        email: string | null;
        address: string | null;
      };
    };
    quotation_items: Array<{
      id: string;
      item_name: string;
      category_name: string;
      unit_name: string;
      quantity: number;
      unit_price: number;
      line_total: number;
    }>;
  };
}

export function CustomerQuotationPage() {
  const { secureToken = '' } = useParams();
  const { showToast } = useToast();

  const [data, setData] = useState<CustomerQuotationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [acceptNote, setAcceptNote] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const [feedbackAction, setFeedbackAction] = useState<'decline' | 'request_revision' | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  usePageSeo({
    title: 'Secure Quotation Access',
    description: 'Private customer quotation review portal.',
    noIndex: true,
  });

  const loadQuotation = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await invokeEdgeFunction<CustomerQuotationResponse>('customer-portal', {
        token: secureToken,
        action: 'view',
      });
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid or expired quotation link.');
    } finally {
      setLoading(false);
    }
  }, [secureToken]);

  useEffect(() => {
    loadQuotation();
  }, [loadQuotation]);

  const handleRequestOtp = async () => {
    setBusyAction(true);
    try {
      const res = await invokeEdgeFunction<{ challengeId: string; maskedPhone: string }>(
        'otp-service',
        { action: 'request', token: secureToken },
      );
      setChallengeId(res.challengeId);
      setMaskedPhone(res.maskedPhone);
      setOtpModalOpen(true);
      showToast(`Verification OTP sent via SMS to ${res.maskedPhone}.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send OTP.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleVerifyAndAccept = async (e: FormEvent) => {
    e.preventDefault();
    if (!challengeId || !otpCode.trim()) return;
    setBusyAction(true);
    try {
      const verified = await invokeEdgeFunction<{ otpVerificationId: string }>('otp-service', {
        action: 'verify',
        token: secureToken,
        challengeId,
        code: otpCode.trim(),
      });

      const updated = await invokeEdgeFunction<CustomerQuotationResponse>('customer-portal', {
        token: secureToken,
        action: 'accept',
        comment: acceptNote,
        otpVerificationId: verified.otpVerificationId,
      });
      setData(updated);
      setOtpModalOpen(false);
      showToast('Quotation accepted and verified successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'OTP verification failed.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCustomerDecision = async (e: FormEvent) => {
    e.preventDefault();
    if (!feedbackAction) return;
    setBusyAction(true);
    try {
      const updated = await invokeEdgeFunction<CustomerQuotationResponse>('customer-portal', {
        token: secureToken,
        action: feedbackAction,
        comment: feedbackComment,
      });
      setData(updated);
      setFeedbackAction(null);
      setFeedbackComment('');
      showToast('Your response has been recorded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit response.', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] p-6 flex items-center justify-center">
        <div className="max-w-xl w-full space-y-4">
          <SupabaseConfigNotice context="Customer secure quotation links validate cryptographic tokens via Supabase Edge Functions." />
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
        <p className="text-sm font-medium text-[#64748B]">Verifying secure quotation link...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" />
          <h1 className="text-lg font-bold text-[#1E293B]">Access Unavailable</h1>
          <p className="text-sm text-[#64748B]">{errorMsg || 'Quotation link could not be verified.'}</p>
          <div className="pt-2">
            <a href="/" className="text-xs font-semibold text-[#315B7D] hover:underline">
              Return to Public Website
            </a>
          </div>
        </div>
      </div>
    );
  }

  const { business, quotation } = data;
  const currency = business?.currency_code || 'GHS';
  const canRespond = ['issued', 'viewed'].includes(quotation.status);

  const downloadPdf = () => {
    generateQuotationPdf({
      companyName: business?.company_name || 'Company Quotation',
      companyAddress: business?.physical_address || '',
      companyPhone: business?.primary_phone || '',
      companyEmail: business?.email || '',
      quotationNumber: quotation.quotations.quotation_number,
      versionLabel: quotation.version_label,
      issuedDate: formatBusinessDateTime(quotation.issued_at, 'Africa/Accra', false),
      validityDate: quotation.validity_date,
      customerName: quotation.quotations.customers.full_name,
      customerPhone: quotation.quotations.customers.phone_primary,
      customerEmail: quotation.quotations.customers.email,
      customerAddress: quotation.quotations.customers.address,
      projectTitle: quotation.quotations.project_title,
      projectDescription: quotation.quotations.project_description,
      currencyCode: currency,
      items: quotation.quotation_items,
      materialsSubtotal: quotation.materials_subtotal,
      labourCost: quotation.labour_cost,
      fabricationCost: quotation.fabrication_cost,
      installationCost: quotation.installation_cost,
      otherCosts: quotation.other_costs,
      otherCostsDescription: quotation.other_costs_description,
      discountAmount: quotation.discount_amount,
      taxAmount: quotation.tax_amount,
      totalAmount: quotation.total_amount,
      paymentTerms: quotation.payment_terms,
      termsConditions: quotation.terms_conditions,
    });
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Secure Customer Quotation
              </p>
              <h1 className="text-2xl font-bold text-[#1E293B] mt-1">
                {business?.company_name || 'Official Quotation'}
              </h1>
              <p className="text-xs text-[#64748B] mt-1">
                {[business?.physical_address, business?.primary_phone, business?.email]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="sm:text-right space-y-1.5">
              <p className="text-lg font-bold text-[#315B7D] tabular-nums">
                {quotation.version_label}
              </p>
              <StatusLabel status={quotation.status} />
              <p className="text-xs text-[#64748B] tabular-nums">
                Valid until: {quotation.validity_date}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase text-[#64748B]">Prepared For</p>
              <p className="font-bold text-[#1E293B] mt-1">
                {quotation.quotations.customers.full_name}
              </p>
              <p className="text-[#64748B] tabular-nums">
                {quotation.quotations.customers.phone_primary}
              </p>
              {quotation.quotations.customers.address && (
                <p className="text-[#64748B]">{quotation.quotations.customers.address}</p>
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-[#64748B]">Project</p>
              <p className="font-bold text-[#1E293B] mt-1">
                {quotation.quotations.project_title}
              </p>
              <p className="text-[#64748B] mt-0.5">{quotation.quotations.project_description}</p>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F1F5F9] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold text-xs">Item</th>
                  <th className="px-4 py-3 font-semibold text-xs">Category</th>
                  <th className="px-4 py-3 font-semibold text-xs text-right">Qty</th>
                  <th className="px-4 py-3 font-semibold text-xs">Unit</th>
                  <th className="px-4 py-3 font-semibold text-xs text-right">Unit Price</th>
                  <th className="px-4 py-3 font-semibold text-xs text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {quotation.quotation_items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium">{item.item_name}</td>
                    <td className="px-4 py-3 text-[#64748B]">{item.category_name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{item.quantity}</td>
                    <td className="px-4 py-3 text-[#64748B]">{item.unit_name}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatCurrency(item.unit_price, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrency(item.line_total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row justify-between gap-6 pt-2">
            <div className="space-y-3 text-xs text-[#64748B] max-w-md">
              {quotation.payment_terms && (
                <div>
                  <strong className="text-[#1E293B] block mb-0.5">Payment Terms</strong>
                  <p className="whitespace-pre-line">{quotation.payment_terms}</p>
                </div>
              )}
              {quotation.terms_conditions && (
                <div>
                  <strong className="text-[#1E293B] block mb-0.5">Terms &amp; Conditions</strong>
                  <p className="whitespace-pre-line">{quotation.terms_conditions}</p>
                </div>
              )}
            </div>

            <div className="w-full sm:w-80 space-y-2 text-sm border border-slate-200 rounded-lg p-4 bg-[#F1F5F9]/50">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Materials Subtotal</span>
                <span className="tabular-nums font-medium">
                  {formatCurrency(quotation.materials_subtotal, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Labour</span>
                <span className="tabular-nums">{formatCurrency(quotation.labour_cost, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Fabrication</span>
                <span className="tabular-nums">
                  {formatCurrency(quotation.fabrication_cost, currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Installation</span>
                <span className="tabular-nums">
                  {formatCurrency(quotation.installation_cost, currency)}
                </span>
              </div>
              {quotation.other_costs > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">
                    {quotation.other_costs_description || 'Other Costs'}
                  </span>
                  <span className="tabular-nums">{formatCurrency(quotation.other_costs, currency)}</span>
                </div>
              )}
              {quotation.discount_amount > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    - {formatCurrency(quotation.discount_amount, currency)}
                  </span>
                </div>
              )}
              {quotation.tax_amount > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Tax</span>
                  <span className="tabular-nums">{formatCurrency(quotation.tax_amount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-300 text-base font-bold text-[#1E293B]">
                <span>Total Project Price</span>
                <span className="tabular-nums text-[#315B7D]">
                  {formatCurrency(quotation.total_amount, currency)}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-6 flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={downloadPdf}>
              <Download className="w-4 h-4" />
              <span>Download Quotation PDF</span>
            </Button>

            {canRespond && (
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" onClick={() => setFeedbackAction('request_revision')}>
                  Request Revision
                </Button>
                <Button variant="danger" onClick={() => setFeedbackAction('decline')}>
                  <XCircle className="w-4 h-4" />
                  <span>Decline</span>
                </Button>
                <Button loading={busyAction} onClick={handleRequestOtp}>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Accept Quotation (OTP)</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={otpModalOpen}
        onClose={() => setOtpModalOpen(false)}
        title="Verify Acceptance via SMS OTP"
        subtitle={`Enter the 6-digit code sent to ${maskedPhone}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleVerifyAndAccept} className="space-y-4">
          <Input
            label="6-Digit OTP Code"
            required
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="000000"
            maxLength={6}
          />
          <Textarea
            label="Optional Acceptance Notes"
            rows={2}
            value={acceptNote}
            onChange={(e) => setAcceptNote(e.target.value)}
            placeholder="Any scheduling note for our team..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOtpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busyAction}>
              Confirm &amp; Accept Quotation
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(feedbackAction)}
        onClose={() => setFeedbackAction(null)}
        title={feedbackAction === 'decline' ? 'Decline Quotation' : 'Request Quotation Revision'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCustomerDecision} className="space-y-4">
          <Textarea
            label="Reason / Comments"
            required
            value={feedbackComment}
            onChange={(e) => setFeedbackComment(e.target.value)}
            placeholder="Please share details so our team can assist..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFeedbackAction(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={feedbackAction === 'decline' ? 'danger' : 'primary'}
              loading={busyAction}
            >
              Submit Response
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
