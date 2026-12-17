export type PortalRole = 'owner' | 'senior_employee';

export interface PortalProfileSummary {
  id: string;
  role: PortalRole;
  is_active: boolean;
  suspended_at: string | null;
}

export const OWNER_ONLY_PERMISSIONS = new Set<string>([
  'dashboard.view_owner',
  'settings.manage_security',
  'audit.view',
]);

export function canUserAccessPermission(
  profile: PortalProfileSummary | null,
  grantedPermissions: ReadonlySet<string>,
  requiredPermission: string,
): boolean {
  if (!profile || !profile.is_active || profile.suspended_at) {
    return false;
  }
  if (profile.role === 'owner') {
    return true;
  }
  if (OWNER_ONLY_PERMISSIONS.has(requiredPermission)) {
    return false;
  }
  return grantedPermissions.has(requiredPermission);
}

export function canDelegatePermission(
  actor: PortalProfileSummary | null,
  actorPermissions: ReadonlySet<string>,
  targetPermission: string,
): boolean {
  if (!actor || !actor.is_active || actor.suspended_at) {
    return false;
  }
  if (actor.role === 'owner') {
    return true;
  }
  if (OWNER_ONLY_PERMISSIONS.has(targetPermission)) {
    return false;
  }
  return actorPermissions.has('permissions.manage') && actorPermissions.has(targetPermission);
}

export interface AdminNavRoute {
  path: string;
  label: string;
  requiredAnyPermissions: string[];
  ownerOnly?: boolean;
}

export const ADMIN_NAV_ROUTES: AdminNavRoute[] = [
  {
    path: '/admin/dashboard',
    label: 'Dashboard',
    requiredAnyPermissions: ['dashboard.view_owner', 'dashboard.view_operational'],
  },
  {
    path: '/admin/customers',
    label: 'Customers',
    requiredAnyPermissions: ['customer.view'],
  },
  {
    path: '/admin/enquiries',
    label: 'Enquiries',
    requiredAnyPermissions: ['enquiry.view'],
  },
  {
    path: '/admin/site-visits',
    label: 'Site Visits',
    requiredAnyPermissions: ['site_visit.view'],
  },
  {
    path: '/admin/inspections',
    label: 'Inspections',
    requiredAnyPermissions: ['inspection.view'],
  },
  {
    path: '/admin/materials',
    label: 'Materials',
    requiredAnyPermissions: ['material.view'],
  },
  {
    path: '/admin/estimations',
    label: 'Estimations',
    requiredAnyPermissions: ['estimate.view'],
  },
  {
    path: '/admin/quotations',
    label: 'Quotations',
    requiredAnyPermissions: ['quotation.view'],
  },
  {
    path: '/admin/payments',
    label: 'Payments',
    requiredAnyPermissions: ['payment.view'],
  },
  {
    path: '/admin/projects',
    label: 'Projects',
    requiredAnyPermissions: ['project.view'],
  },
  {
    path: '/admin/staff',
    label: 'Staff Directory',
    requiredAnyPermissions: ['staff.view'],
  },
  {
    path: '/admin/permissions',
    label: 'Permissions',
    requiredAnyPermissions: ['permissions.manage'],
  },
  {
    path: '/admin/marketing',
    label: 'Marketing',
    requiredAnyPermissions: ['marketing.view'],
  },
  {
    path: '/admin/notifications',
    label: 'Notifications',
    requiredAnyPermissions: ['notifications.view_logs', 'notifications.manage_templates'],
  },
  {
    path: '/admin/reports',
    label: 'Reports',
    requiredAnyPermissions: ['reports.view_operational', 'reports.view_financial'],
  },
  {
    path: '/admin/settings',
    label: 'Settings',
    requiredAnyPermissions: [
      'settings.manage_selected',
      'settings.manage_security',
      'website.edit_content',
      'website.manage_services',
      'website.manage_portfolio',
      'audit.view',
    ],
  },
];

export function filterVisibleNavRoutes(
  profile: PortalProfileSummary | null,
  grantedPermissions: ReadonlySet<string>,
): AdminNavRoute[] {
  if (!profile || !profile.is_active || profile.suspended_at) return [];
  return ADMIN_NAV_ROUTES.filter((route) => {
    if (route.ownerOnly && profile.role !== 'owner') return false;
    return route.requiredAnyPermissions.some((perm) =>
      canUserAccessPermission(profile, grantedPermissions, perm),
    );
  });
}
