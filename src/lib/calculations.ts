export interface EstimateLineInput {
  quantity: number;
  unitPrice: number;
}

export interface EstimateTotalsInput {
  items: EstimateLineInput[];
  labourCost: number;
  fabricationCost: number;
  installationCost: number;
  otherCosts: number;
  discountAmount: number;
  taxRatePercent?: number;
  enableTax?: boolean;
}

export interface EstimateTotalsResult {
  materialsSubtotal: number;
  servicesTotal: number;
  subtotalBeforeDiscount: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLineTotal(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) return 0;
  if (!Number.isFinite(unitPrice) || unitPrice < 0) return 0;
  return roundMoney(quantity * unitPrice);
}

export function calculateEstimateTotals(input: EstimateTotalsInput): EstimateTotalsResult {
  const materialsSubtotal = roundMoney(
    input.items.reduce((sum, item) => sum + calculateLineTotal(item.quantity, item.unitPrice), 0),
  );
  const labour = Math.max(0, input.labourCost || 0);
  const fabrication = Math.max(0, input.fabricationCost || 0);
  const installation = Math.max(0, input.installationCost || 0);
  const other = Math.max(0, input.otherCosts || 0);
  const servicesTotal = roundMoney(labour + fabrication + installation + other);
  const subtotalBeforeDiscount = roundMoney(materialsSubtotal + servicesTotal);
  const discountAmount = roundMoney(Math.min(Math.max(0, input.discountAmount || 0), subtotalBeforeDiscount));
  const taxableAmount = roundMoney(subtotalBeforeDiscount - discountAmount);

  const taxRate = input.enableTax && input.taxRatePercent && input.taxRatePercent > 0 ? input.taxRatePercent : 0;
  const taxAmount = roundMoney((taxableAmount * taxRate) / 100);
  const grandTotal = roundMoney(taxableAmount + taxAmount);

  return {
    materialsSubtotal,
    servicesTotal,
    subtotalBeforeDiscount,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

export function formatQuotationVersionLabel(quotationNumber: string, versionNumber: number): string {
  return `${quotationNumber} V${versionNumber}`;
}

export interface PaymentBalanceSummary {
  contractTotal: number;
  verifiedPaid: number;
  pendingAmount: number;
  outstandingBalance: number;
}

export function calculatePaymentBalance(
  contractTotal: number,
  payments: Array<{ amount: number; status: 'pending' | 'verified' | 'failed' | 'reversed' }>,
): PaymentBalanceSummary {
  const safeTotal = Math.max(0, roundMoney(contractTotal || 0));
  const verifiedPaid = roundMoney(
    payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Math.max(0, p.amount), 0),
  );
  const pendingAmount = roundMoney(
    payments.filter((p) => p.status === 'pending').reduce((s, p) => s + Math.max(0, p.amount), 0),
  );
  const outstandingBalance = roundMoney(Math.max(0, safeTotal - verifiedPaid));

  return {
    contractTotal: safeTotal,
    verifiedPaid,
    pendingAmount,
    outstandingBalance,
  };
}

export function formatCurrency(amount: number, currencyCode = 'GHS'): string {
  return `${currencyCode} ${roundMoney(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
