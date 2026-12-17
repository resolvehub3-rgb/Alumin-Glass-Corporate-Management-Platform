/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { BusinessProvider } from './contexts/BusinessContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/admin/ProtectedRoute';

// Public Corporate Pages
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ProjectsPage as PublicProjectsPage } from './pages/public/ProjectsPage';
import { ContactPage } from './pages/public/ContactPage';
import { EnquiryPage } from './pages/public/EnquiryPage';
import { SiteVisitPage } from './pages/public/SiteVisitPage';

// Customer Accountless Secure Access Pages
import { CustomerQuotationPage } from './pages/customer/CustomerQuotationPage';
import { CustomerProjectPage } from './pages/customer/CustomerProjectPage';

// Management Portal Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { CustomersPage } from './pages/admin/CustomersPage';
import { EnquiriesPage } from './pages/admin/EnquiriesPage';
import { SiteVisitsPage } from './pages/admin/SiteVisitsPage';
import { InspectionsPage } from './pages/admin/InspectionsPage';
import { MaterialsPage } from './pages/admin/MaterialsPage';
import { EstimationsPage } from './pages/admin/EstimationsPage';
import { QuotationsPage } from './pages/admin/QuotationsPage';
import { PaymentsPage } from './pages/admin/PaymentsPage';
import { ProjectsPage as AdminProjectsPage } from './pages/admin/ProjectsPage';
import { StaffPage } from './pages/admin/StaffPage';
import { PermissionsPage } from './pages/admin/PermissionsPage';
import { MarketingPage } from './pages/admin/MarketingPage';
import { NotificationsPage } from './pages/admin/NotificationsPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { SettingsPage } from './pages/admin/SettingsPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <BusinessProvider>
            <Routes>
              {/* Public Corporate Website */}
              <Route path="/" element={<HomePage />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/projects" element={<PublicProjectsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/enquiry" element={<EnquiryPage />} />
              <Route path="/request-site-visit" element={<SiteVisitPage />} />

              {/* Accountless Customer Secure Links */}
              <Route path="/customer/quotation/:secureToken" element={<CustomerQuotationPage />} />
              <Route path="/customer/project/:secureToken" element={<CustomerProjectPage />} />

              {/* Management Portal Authentication */}
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Protected Management Portal Modules */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute
                    requiredAnyPermissions={['dashboard.view_owner', 'dashboard.view_operational']}
                  >
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/customers"
                element={
                  <ProtectedRoute requiredAnyPermissions={['customer.view']}>
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/enquiries"
                element={
                  <ProtectedRoute requiredAnyPermissions={['enquiry.view']}>
                    <EnquiriesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/site-visits"
                element={
                  <ProtectedRoute requiredAnyPermissions={['site_visit.view']}>
                    <SiteVisitsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/inspections"
                element={
                  <ProtectedRoute requiredAnyPermissions={['inspection.view']}>
                    <InspectionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/materials"
                element={
                  <ProtectedRoute requiredAnyPermissions={['material.view']}>
                    <MaterialsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/estimations"
                element={
                  <ProtectedRoute requiredAnyPermissions={['estimate.view']}>
                    <EstimationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/quotations"
                element={
                  <ProtectedRoute requiredAnyPermissions={['quotation.view']}>
                    <QuotationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/payments"
                element={
                  <ProtectedRoute requiredAnyPermissions={['payment.view']}>
                    <PaymentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/projects"
                element={
                  <ProtectedRoute requiredAnyPermissions={['project.view']}>
                    <AdminProjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/staff"
                element={
                  <ProtectedRoute requiredAnyPermissions={['staff.view']}>
                    <StaffPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/permissions"
                element={
                  <ProtectedRoute requiredAnyPermissions={['permissions.manage']}>
                    <PermissionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/marketing"
                element={
                  <ProtectedRoute requiredAnyPermissions={['marketing.view']}>
                    <MarketingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/notifications"
                element={
                  <ProtectedRoute
                    requiredAnyPermissions={[
                      'notifications.view_logs',
                      'notifications.manage_templates',
                    ]}
                  >
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute
                    requiredAnyPermissions={['reports.view_operational', 'reports.view_financial']}
                  >
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute
                    requiredAnyPermissions={[
                      'settings.manage_selected',
                      'settings.manage_security',
                      'website.edit_content',
                      'website.manage_services',
                      'website.manage_portfolio',
                      'audit.view',
                    ]}
                  >
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BusinessProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
