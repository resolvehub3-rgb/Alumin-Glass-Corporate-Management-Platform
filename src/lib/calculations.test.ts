import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEstimateTotals,
  calculateLineTotal,
  calculatePaymentBalance,
  formatQuotationVersionLabel,
} from './calculations';

test('line totals calculate accurately with 2-decimal rounding', () => {
  assert.equal(calculateLineTotal(3, 145.5), 436.5);
  assert.equal(calculateLineTotal(2.335, 100), 233.5);
  assert.equal(calculateLineTotal(-4, 100), 0);
});

test('estimate totals never invent taxes unless enabled and cap discounts safely', () => {
  const noTax = calculateEstimateTotals({
    items: [
      { quantity: 4, unitPrice: 250 },
      { quantity: 2, unitPrice: 125 },
    ],
    labourCost: 300,
    fabricationCost: 200,
    installationCost: 250,
    otherCosts: 0,
    discountAmount: 100,
    enableTax: false,
    taxRatePercent: 15,
  });

  assert.equal(noTax.materialsSubtotal, 1250);
  assert.equal(noTax.servicesTotal, 750);
  assert.equal(noTax.taxAmount, 0);
  assert.equal(noTax.grandTotal, 1900);

  const withTax = calculateEstimateTotals({
    items: [{ quantity: 10, unitPrice: 100 }],
    labourCost: 0,
    fabricationCost: 0,
    installationCost: 0,
    otherCosts: 0,
    discountAmount: 0,
    enableTax: true,
    taxRatePercent: 15,
  });
  assert.equal(withTax.taxAmount, 150);
  assert.equal(withTax.grandTotal, 1150);
});

test('partial payment balance only deducts verified payments', () => {
  const summary = calculatePaymentBalance(10000, [
    { amount: 4000, status: 'verified' },
    { amount: 2000, status: 'pending' },
    { amount: 1500, status: 'failed' },
    { amount: 1000, status: 'verified' },
  ]);
  assert.equal(summary.verifiedPaid, 5000);
  assert.equal(summary.pendingAmount, 2000);
  assert.equal(summary.outstandingBalance, 5000);
});

test('quotation version label formats correctly', () => {
  assert.equal(formatQuotationVersionLabel('QT-001', 2), 'QT-001 V2');
});
