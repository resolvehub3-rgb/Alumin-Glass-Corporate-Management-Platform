import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDashboardMetrics, safePercent } from './dashboardMetrics';

test('computeDashboardMetrics handles completely empty database records cleanly', () => {
  const result = computeDashboardMetrics({
    totalCustomers: 0,
    openEnquiries: 0,
    pendingSiteVisits: 0,
    failedSmsCount: 0,
    totalSmsSentCount: 0,
    projects: [],
    quotations: [],
    payments: [],
  });

  assert.equal(result.activeProjects, 0);
  assert.equal(result.completedProjects, 0);
  assert.equal(result.verifiedPaymentsTotal, 0);
  assert.equal(result.outstandingTotal, 0);
  assert.equal(safePercent(result.verifiedPaymentsTotal, result.totalContractValue), 0);
});

test('computeDashboardMetrics calculates contract totals, verified collections, and pipeline counts accurately', () => {
  const result = computeDashboardMetrics({
    totalCustomers: 12,
    openEnquiries: 4,
    pendingSiteVisits: 2,
    failedSmsCount: 1,
    totalSmsSentCount: 25,
    projects: [
      { status: 'active', project_value: 15000 },
      { status: 'completed', project_value: 10000 },
      { status: 'cancelled', project_value: 5000 },
    ],
    quotations: [
      { status: 'issued' },
      { status: 'viewed' },
      { status: 'accepted' },
      { status: 'draft' },
    ],
    payments: [
      { status: 'verified', amount: 18000 },
      { status: 'pending', amount: 2500 },
      { status: 'failed', amount: 3000 },
    ],
  });

  assert.equal(result.activeProjects, 1);
  assert.equal(result.completedProjects, 1);
  assert.equal(result.cancelledProjects, 1);
  assert.equal(result.totalContractValue, 25000);
  assert.equal(result.verifiedPaymentsTotal, 18000);
  assert.equal(result.pendingPaymentsTotal, 2500);
  assert.equal(result.outstandingTotal, 7000);
  assert.equal(result.issuedQuotations, 2);
  assert.equal(result.acceptedQuotations, 1);
  assert.equal(safePercent(result.verifiedPaymentsTotal, result.totalContractValue), 72);
});
