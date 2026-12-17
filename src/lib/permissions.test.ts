import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDelegatePermission,
  canUserAccessPermission,
  filterVisibleNavRoutes,
  type PortalProfileSummary,
} from './permissions';

const owner: PortalProfileSummary = {
  id: 'u-owner',
  role: 'owner',
  is_active: true,
  suspended_at: null,
};

const senior: PortalProfileSummary = {
  id: 'u-senior',
  role: 'senior_employee',
  is_active: true,
  suspended_at: null,
};

const suspendedSenior: PortalProfileSummary = {
  id: 'u-suspended',
  role: 'senior_employee',
  is_active: false,
  suspended_at: '2026-12-01T00:00:00Z',
};

test('owner has full access to all operational and owner-only permissions', () => {
  const empty = new Set<string>();
  assert.equal(canUserAccessPermission(owner, empty, 'dashboard.view_owner'), true);
  assert.equal(canUserAccessPermission(owner, empty, 'project.assign_employees'), true);
  assert.equal(canUserAccessPermission(owner, empty, 'settings.manage_security'), true);
});

test('senior employee cannot access owner-only permissions even if somehow listed', () => {
  const poisoned = new Set<string>(['dashboard.view_owner', 'settings.manage_security', 'estimate.prepare']);
  assert.equal(canUserAccessPermission(senior, poisoned, 'dashboard.view_owner'), false);
  assert.equal(canUserAccessPermission(senior, poisoned, 'settings.manage_security'), false);
  assert.equal(canUserAccessPermission(senior, poisoned, 'estimate.prepare'), true);
});

test('suspended or null profiles are always denied access', () => {
  const perms = new Set<string>(['project.view', 'quotation.approve']);
  assert.equal(canUserAccessPermission(suspendedSenior, perms, 'project.view'), false);
  assert.equal(canUserAccessPermission(null, perms, 'project.view'), false);
});

test('senior employee cannot delegate permissions they do not possess or owner-only keys', () => {
  const perms = new Set<string>(['permissions.manage', 'enquiry.view']);
  assert.equal(canDelegatePermission(senior, perms, 'enquiry.view'), true);
  assert.equal(canDelegatePermission(senior, perms, 'quotation.approve'), false);
  assert.equal(canDelegatePermission(senior, perms, 'dashboard.view_owner'), false);
  assert.equal(canDelegatePermission(owner, new Set(), 'quotation.approve'), true);
});

test('navigation routes are strictly restricted to granted permissions', () => {
  const perms = new Set<string>(['dashboard.view_operational', 'project.view']);
  const visible = filterVisibleNavRoutes(senior, perms).map((r) => r.path);
  assert.deepEqual(visible, ['/admin/dashboard', '/admin/projects']);
});
