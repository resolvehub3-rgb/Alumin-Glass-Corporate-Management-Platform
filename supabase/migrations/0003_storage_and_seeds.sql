-- ============================================================================
-- 0003_storage_and_seeds.sql
-- Storage Buckets, Policies, Permission Definitions, Stages & SMS Templates
-- NOTE: Contains ZERO fake business records (no mock customers/projects/etc.)
-- ============================================================================

-- 1. STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('public-website-media', 'public-website-media', true),
  ('enquiry-attachments', 'enquiry-attachments', false),
  ('inspection-media', 'inspection-media', false),
  ('project-media', 'project-media', false),
  ('documents-private', 'documents-private', false)
ON CONFLICT (id) DO NOTHING;

-- Public Website Media Policies
CREATE POLICY "public_website_media_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'public-website-media');
CREATE POLICY "public_website_media_write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'public-website-media' AND public.has_permission(auth.uid(), 'website.edit_content'));
CREATE POLICY "public_website_media_delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'public-website-media' AND public.has_permission(auth.uid(), 'website.edit_content'));

-- Private Operational Storage Policies
CREATE POLICY "private_enquiry_files_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'enquiry-attachments' AND public.has_permission(auth.uid(), 'enquiry.view'));
CREATE POLICY "private_inspection_files_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'inspection-media' AND public.has_permission(auth.uid(), 'inspection.view'));
CREATE POLICY "private_inspection_files_write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'inspection-media' AND (public.has_permission(auth.uid(), 'inspection.create') OR public.has_permission(auth.uid(), 'inspection.edit')));
CREATE POLICY "private_project_files_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'project-media' AND public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "private_project_files_write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'project-media' AND public.has_permission(auth.uid(), 'project.update_progress'));
CREATE POLICY "private_documents_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'documents-private' AND (public.has_permission(auth.uid(), 'quotation.view') OR public.has_permission(auth.uid(), 'payment.view')));

-- 2. CANONICAL PERMISSION DEFINITIONS
INSERT INTO public.permission_definitions (key, domain, label, description, is_owner_only, sort_order) VALUES
  ('dashboard.view_operational', 'Dashboard', 'View Operational Dashboard', 'Access operational task queues and permitted summaries', false, 10),
  ('dashboard.view_owner', 'Dashboard', 'View Owner Dashboard', 'Full executive financial and organizational dashboard', true, 11),
  ('reports.view_operational', 'Reports', 'View Operational Reports', 'View enquiry, site visit, inspection, and project reports', false, 20),
  ('reports.view_financial', 'Reports', 'View Financial Reports', 'View revenue, quotation value, and payment balance reports', false, 21),
  ('reports.export', 'Reports', 'Export Reports', 'Download CSV and PDF report exports', false, 22),

  ('customer.view', 'Customers', 'View Customers', 'View internal customer CRM profiles and history', false, 30),
  ('customer.create', 'Customers', 'Create Customers', 'Register new customers in the CRM', false, 31),
  ('customer.edit', 'Customers', 'Edit Customers', 'Update customer contact details and notes', false, 32),

  ('enquiry.view', 'Enquiries', 'View Enquiries', 'View customer enquiries across all sources', false, 40),
  ('enquiry.create', 'Enquiries', 'Create Enquiries', 'Manually record telephone, WhatsApp, or walk-in enquiries', false, 41),
  ('enquiry.update', 'Enquiries', 'Update Enquiries', 'Update enquiry status, follow-ups, and notes', false, 42),
  ('enquiry.assign', 'Enquiries', 'Assign Enquiries', 'Assign enquiries to senior employees', false, 43),

  ('site_visit.view', 'Site Visits', 'View Site Visit Requests', 'View pending and scheduled site visit requests', false, 50),
  ('site_visit.confirm', 'Site Visits', 'Confirm Site Visits', 'Confirm requested site visits and notify customers', false, 51),
  ('site_visit.reschedule', 'Site Visits', 'Reschedule Site Visits', 'Reschedule site visit appointments', false, 52),
  ('site_visit.reject_cancel', 'Site Visits', 'Reject / Cancel Site Visits', 'Reject or cancel site visit requests with reason', false, 53),
  ('site_visit.assign_officer', 'Site Visits', 'Assign Inspection Officers', 'Assign authorized portal officers to confirmed visits', false, 54),

  ('inspection.view', 'Inspections', 'View Inspections', 'View site inspection reports and measurements', false, 60),
  ('inspection.create', 'Inspections', 'Create Inspections', 'Create site inspection and measurement reports', false, 61),
  ('inspection.edit', 'Inspections', 'Edit Inspections', 'Modify draft or revision-required inspections', false, 62),
  ('inspection.submit', 'Inspections', 'Submit Inspections', 'Submit completed inspection reports for review', false, 63),
  ('inspection.review', 'Inspections', 'Review & Approve Inspections', 'Approve or request revisions on submitted inspections', false, 64),

  ('material.view', 'Materials', 'View Material Catalogue', 'View categories, units, and materials', false, 70),
  ('material.manage_categories', 'Materials', 'Manage Categories & Units', 'Create and update material categories and units', false, 71),
  ('material.create', 'Materials', 'Add Materials', 'Add new materials to the company catalogue', false, 72),
  ('material.edit', 'Materials', 'Edit Materials', 'Edit material specifications and active status', false, 73),
  ('material.manage_catalogue_prices', 'Materials', 'Manage Catalogue Prices', 'Update official material catalogue prices', false, 74),

  ('estimate.view', 'Estimation', 'View Estimates', 'View project estimates and historical snapshots', false, 80),
  ('estimate.prepare', 'Estimation', 'Prepare Estimates', 'Create project estimates from inspections or projects', false, 81),
  ('estimate.add_items', 'Estimation', 'Add Estimate Line Items', 'Add material and service line items to estimates', false, 82),
  ('estimate.adjust_project_price', 'Estimation', 'Adjust Project-Specific Prices', 'Override catalogue unit prices on specific estimates', false, 83),
  ('estimate.submit', 'Estimation', 'Submit Estimates', 'Submit draft estimates for review', false, 84),
  ('estimate.review', 'Estimation', 'Review & Approve Estimates', 'Approve or return estimates for revision', false, 85),

  ('quotation.view', 'Quotations', 'View Quotations', 'View quotations and version history', false, 90),
  ('quotation.create', 'Quotations', 'Create Quotations', 'Create official quotation drafts from estimates', false, 91),
  ('quotation.approve', 'Quotations', 'Approve Quotations', 'Approve quotations prior to customer issuance', false, 92),
  ('quotation.issue', 'Quotations', 'Issue Quotations', 'Issue approved quotations and generate secure customer links', false, 93),
  ('quotation.revise', 'Quotations', 'Revise Quotations', 'Create new quotation versions (V2, V3, etc.)', false, 94),

  ('payment.view', 'Payments', 'View Payment Records', 'View customer payments, allocations, and balances', false, 100),
  ('payment.record_direct', 'Payments', 'Record Direct Payments', 'Record cash, bank transfer, or approved direct payments', false, 101),
  ('payment.verify_direct', 'Payments', 'Verify Direct Payments', 'Verify recorded direct payments and issue receipts', false, 102),

  ('project.view', 'Projects', 'View Projects', 'View projects, milestones, and progress updates', false, 110),
  ('project.create', 'Projects', 'Create Projects', 'Create projects from accepted quotations or manually', false, 111),
  ('project.edit', 'Projects', 'Edit Projects', 'Edit project details, dates, and stages', false, 112),
  ('project.update_progress', 'Projects', 'Update Project Progress', 'Post milestones, photos, and customer-visible updates', false, 113),
  ('project.assign_employees', 'Projects', 'Assign Ordinary Employees', 'Select ordinary employees and send official SMS assignments', false, 114),
  ('project.close_cancel', 'Projects', 'Close / Cancel Projects', 'Mark projects completed or cancelled', false, 115),

  ('staff.view', 'Staff & Permissions', 'View Staff Directory', 'View ordinary employee directory and senior staff', false, 120),
  ('staff.create', 'Staff & Permissions', 'Add Ordinary Staff Records', 'Register ordinary employees (no login accounts)', false, 121),
  ('staff.edit', 'Staff & Permissions', 'Edit Ordinary Staff Records', 'Update ordinary employee directory records', false, 122),
  ('staff.manage_senior_accounts', 'Staff & Permissions', 'Manage Senior Employee Accounts', 'Provision or suspend senior employee portal accounts', false, 123),
  ('permissions.manage', 'Staff & Permissions', 'Manage Individual Permissions', 'Grant or revoke individual permissions within own authority', false, 124),

  ('website.edit_content', 'Website & Marketing', 'Edit Website Content', 'Manage About, FAQs, testimonials, and page sections', false, 130),
  ('website.manage_services', 'Website & Marketing', 'Manage Services', 'Create and edit public service offerings', false, 131),
  ('website.manage_portfolio', 'Website & Marketing', 'Manage Portfolio Projects', 'Create and edit public portfolio case studies', false, 132),
  ('website.publish', 'Website & Marketing', 'Publish / Unpublish Content', 'Control public visibility of website items', false, 133),
  ('marketing.view', 'Website & Marketing', 'View Marketing Campaigns', 'View internal marketing campaigns and lead attribution', false, 134),
  ('marketing.manage', 'Website & Marketing', 'Manage Marketing Campaigns', 'Create and edit internal marketing campaigns', false, 135),

  ('notifications.view_logs', 'Notifications', 'View SMS Logs & Outbox', 'Monitor SasuSync SMS outbox and delivery history', false, 140),
  ('notifications.manage_templates', 'Notifications', 'Manage Notification Templates', 'Edit approved SMS message templates', false, 141),

  ('settings.manage_selected', 'Settings', 'Manage Business Settings', 'Update company profile, contact details, and quotation defaults', false, 150),
  ('settings.manage_security', 'Settings', 'Manage Security Settings', 'Manage OTP rules, token TTL, and security controls', true, 151),
  ('audit.view', 'Settings', 'View Security Audit Logs', 'Inspect system-wide audit logs', true, 152)
ON CONFLICT (key) DO NOTHING;

-- 3. SINGLETON CONFIGURATION ROWS (EMPTY / NEUTRAL DEFAULTS — NO FAKE COMPANY INFO)
INSERT INTO public.business_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.quotation_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.notification_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.security_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4. CONFIGURABLE DEFAULT PROJECT STAGES (Structure only)
INSERT INTO public.project_stages_config (name, sort_order) VALUES
  ('Project Approved', 1),
  ('Preparation and Planning', 2),
  ('Material Procurement', 3),
  ('Fabrication', 4),
  ('Installation', 5),
  ('Quality Inspection', 6),
  ('Completed / Customer Sign-off', 7)
ON CONFLICT (name) DO NOTHING;

-- 5. CONFIGURABLE DEFAULT UNITS OF MEASUREMENT
INSERT INTO public.measurement_units (name, abbreviation) VALUES
  ('Pieces', 'pcs'),
  ('Metres', 'm'),
  ('Square Metres', 'sqm'),
  ('Sets', 'sets'),
  ('Sheets', 'sheets'),
  ('Units', 'units')
ON CONFLICT (name) DO NOTHING;

-- 6. SASUSYNC NOTIFICATION TEMPLATES (Dynamic Placeholders Only)
INSERT INTO public.notification_templates (template_key, audience, title, body_template) VALUES
  (
    'site_visit_received_customer',
    'customer',
    'Site Visit Request Received',
    'Dear {{customer_name}}, {{company_name}} has received your site visit request ({{reference_code}}) for {{preferred_date}} at {{preferred_time}}. Our team will review and confirm shortly.'
  ),
  (
    'site_visit_received_admin',
    'admin',
    'New Site Visit Request Alert',
    'New Site Visit Request {{reference_code}} from {{customer_name}} ({{customer_phone}}) at {{location}}. Preferred: {{preferred_date}} {{preferred_time}}. Status: Pending Review.'
  ),
  (
    'site_visit_confirmed_customer',
    'customer',
    'Site Visit Appointment Confirmed',
    'Dear {{customer_name}}, your site visit with {{company_name}} is confirmed for {{confirmed_date}} at {{confirmed_time}}. Location: {{location}}. {{instructions}}'
  ),
  (
    'site_visit_rescheduled_customer',
    'customer',
    'Site Visit Rescheduled',
    'Dear {{customer_name}}, your site visit with {{company_name}} has been rescheduled to {{confirmed_date}} at {{confirmed_time}}. Location: {{location}}. {{instructions}}'
  ),
  (
    'site_visit_cancelled_customer',
    'customer',
    'Site Visit Cancelled',
    'Dear {{customer_name}}, your site visit request ({{reference_code}}) with {{company_name}} has been cancelled. Reason: {{reason}}'
  ),
  (
    'quotation_issued_customer',
    'customer',
    'Official Quotation Issued',
    'Dear {{customer_name}}, {{company_name}} has issued quotation {{quotation_number}} ({{version_label}}). Review and respond securely here: {{secure_url}}'
  ),
  (
    'quotation_otp_customer',
    'customer',
    'Quotation Acceptance OTP',
    'Your {{company_name}} verification code to accept quotation {{quotation_number}} is {{otp_code}}. Valid for {{expiry_minutes}} minutes. Do not share this code.'
  ),
  (
    'payment_verified_customer',
    'customer',
    'Payment Verification Confirmation',
    'Dear {{customer_name}}, {{company_name}} has verified your payment of {{currency}} {{amount}} (Receipt: {{receipt_number}}). Thank you.'
  ),
  (
    'employee_work_assignment',
    'employee',
    'Official Project Work Assignment',
    'Dear {{employee_name}}, You have officially been assigned to a project by {{company_name}}. Project: {{project_name}}. Location: {{location}}. Reporting Date: {{reporting_date}}. Reporting Time: {{reporting_time}}. Your Responsibility: {{responsibility}}. You are expected to make yourself available and report to the specified location at the stated time. Please take note of this assignment and make the necessary arrangements to attend. For clarification, contact your supervisor. Thank you.'
  ),
  (
    'employee_assignment_updated',
    'employee',
    'Updated Project Work Assignment',
    'Dear {{employee_name}}, Your project assignment from {{company_name}} has been updated. Project: {{project_name}}. Location: {{location}}. Reporting Date: {{reporting_date}}. Reporting Time: {{reporting_time}}. Your Responsibility: {{responsibility}}. Please report accordingly. Thank you.'
  ),
  (
    'employee_assignment_cancelled',
    'employee',
    'Cancelled Project Work Assignment',
    'Dear {{employee_name}}, Your assignment to project {{project_name}} scheduled for {{reporting_date}} has been cancelled by {{company_name}}. {{reason}} Contact your supervisor for details.'
  )
ON CONFLICT (template_key) DO NOTHING;
