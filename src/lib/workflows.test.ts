import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmployeeAssignmentSms,
  canTransitionInspectionStatus,
  canTransitionQuotationStatus,
  formatBusinessDateTime,
} from './workflows';

test('quotation workflow enforces sequential approval and issuance gates', () => {
  assert.equal(canTransitionQuotationStatus('draft', 'issued'), false);
  assert.equal(canTransitionQuotationStatus('draft', 'under_review'), true);
  assert.equal(canTransitionQuotationStatus('under_review', 'approved'), true);
  assert.equal(canTransitionQuotationStatus('approved', 'issued'), true);
  assert.equal(canTransitionQuotationStatus('issued', 'accepted'), true);
  assert.equal(canTransitionQuotationStatus('accepted', 'declined'), false);
});

test('inspection workflow enforces review gates', () => {
  assert.equal(canTransitionInspectionStatus('draft', 'approved'), false);
  assert.equal(canTransitionInspectionStatus('draft', 'submitted'), true);
  assert.equal(canTransitionInspectionStatus('submitted', 'approved'), true);
  assert.equal(canTransitionInspectionStatus('revision_required', 'submitted'), true);
});

test('employee assignment SMS dynamically substitutes all fields without hardcoded examples', () => {
  const sms = buildEmployeeAssignmentSms({
    employeeName: 'Kwame Mensah',
    companyName: 'Test Aluminium Ltd',
    projectName: 'Curtain Wall Installation',
    location: 'Airport Residential, Accra',
    reportingDate: '2026-12-22',
    reportingTime: '7:30 AM',
    responsibility: 'Glazing & sealing',
  });
  assert.match(sms, /Kwame Mensah/);
  assert.match(sms, /Test Aluminium Ltd/);
  assert.match(sms, /Curtain Wall Installation/);
  assert.match(sms, /Airport Residential, Accra/);
  assert.match(sms, /7:30 AM/);
  assert.match(sms, /Glazing & sealing/);
});

test('business timezone formats UTC timestamps cleanly in Africa/Accra', () => {
  const formatted = formatBusinessDateTime('2026-12-18T08:00:00Z', 'Africa/Accra', true);
  assert.match(formatted, /18 Dec 2026/);
});
