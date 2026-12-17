-- ============================================================================
-- 0001_initial_schema.sql
-- Single-Company Aluminium & Glass Corporate Website & Management Platform
-- PostgreSQL / Supabase Normalized Schema (UTC Timestamps, UUID Primary Keys)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. AUTHENTICATION, PORTAL PROFILES, ORDINARY STAFF & GRANULAR RBAC
-- ----------------------------------------------------------------------------

-- Only Owner and Senior Employees exist in `profiles` (linked to auth.users).
-- Ordinary employees NEVER have auth.users or profiles rows.
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  job_title text,
  role text NOT NULL CHECK (role IN ('owner', 'senior_employee')),
  is_active boolean NOT NULL DEFAULT true,
  suspended_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ordinary employees directory ONLY — strictly separated from auth.users
CREATE TABLE IF NOT EXISTS public.employee_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone_number text NOT NULL,
  position text NOT NULL,
  department text,
  contact_info text,
  employment_status text NOT NULL DEFAULT 'active' CHECK (employment_status IN ('active', 'inactive', 'terminated')),
  internal_notes text,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_employee_records_status ON public.employee_records(employment_status);

CREATE TABLE IF NOT EXISTS public.permission_definitions (
  key text PRIMARY KEY,
  domain text NOT NULL,
  label text NOT NULL,
  description text NOT NULL,
  is_owner_only boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.user_permissions (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permission_definitions(key) ON DELETE CASCADE,
  granted_by uuid REFERENCES public.profiles(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, permission_key)
);

CREATE TABLE IF NOT EXISTS public.permission_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permission_definitions(key) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('granted', 'revoked')),
  actor_user_id uuid REFERENCES public.profiles(id),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  before_state jsonb,
  after_state jsonb,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- 2. BUSINESS SETTINGS & CONFIGURATION (SINGLETON ROWS)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.business_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  company_name text NOT NULL DEFAULT '',
  tagline text NOT NULL DEFAULT '',
  logo_url text,
  primary_phone text NOT NULL DEFAULT '',
  secondary_phone text,
  whatsapp_number text,
  email text NOT NULL DEFAULT '',
  physical_address text NOT NULL DEFAULT '',
  city_region text,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  working_hours text NOT NULL DEFAULT '',
  about_intro text NOT NULL DEFAULT '',
  about_background text NOT NULL DEFAULT '',
  about_mission text NOT NULL DEFAULT '',
  about_vision text NOT NULL DEFAULT '',
  about_values text NOT NULL DEFAULT '',
  about_capabilities text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'Africa/Accra',
  currency_code text NOT NULL DEFAULT 'GHS',
  seo_title_default text,
  seo_description_default text,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotation_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  quotation_prefix text NOT NULL DEFAULT 'QT-',
  project_prefix text NOT NULL DEFAULT 'PRJ-',
  next_quotation_seq integer NOT NULL DEFAULT 1,
  next_project_seq integer NOT NULL DEFAULT 1,
  default_validity_days integer NOT NULL DEFAULT 14,
  default_payment_terms text NOT NULL DEFAULT '',
  default_terms_conditions text NOT NULL DEFAULT '',
  enable_tax boolean NOT NULL DEFAULT false,
  default_tax_rate numeric(5, 2) NOT NULL DEFAULT 0,
  tax_label text NOT NULL DEFAULT 'VAT',
  expose_cost_breakdown_to_customer boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  admin_alert_phone text,
  sms_sender_id text,
  enable_customer_enquiry_sms boolean NOT NULL DEFAULT true,
  enable_site_visit_sms boolean NOT NULL DEFAULT true,
  enable_quotation_sms boolean NOT NULL DEFAULT true,
  enable_payment_sms boolean NOT NULL DEFAULT true,
  enable_project_sms boolean NOT NULL DEFAULT true,
  enable_employee_assignment_sms boolean NOT NULL DEFAULT true,
  max_sms_retries integer NOT NULL DEFAULT 3,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.security_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  customer_link_expiry_days integer NOT NULL DEFAULT 14,
  otp_expiry_minutes integer NOT NULL DEFAULT 10,
  otp_max_attempts integer NOT NULL DEFAULT 5,
  require_otp_for_quotation_acceptance boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. PUBLIC WEBSITE CMS & MARKETING
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.website_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_key text NOT NULL,
  section_key text NOT NULL,
  title text NOT NULL DEFAULT '',
  subtitle text,
  body text,
  media_url text,
  cta_label text,
  cta_href text,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (page_key, section_key)
);

CREATE TABLE IF NOT EXISTS public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.service_categories(id) ON DELETE SET NULL,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  short_description text NOT NULL,
  full_description text,
  specifications text,
  image_url text,
  display_order integer NOT NULL DEFAULT 0,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  location text,
  completion_date date,
  main_image_url text,
  before_image_url text,
  after_image_url text,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.portfolio_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_project_id uuid NOT NULL REFERENCES public.portfolio_projects(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  caption text,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL,
  client_role text,
  organization text,
  quote text NOT NULL,
  project_reference text,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  objective text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('meta_facebook', 'instagram', 'google_ads', 'google_business', 'whatsapp', 'referral', 'print_outdoor', 'other')),
  budget numeric(12, 2) NOT NULL DEFAULT 0 CHECK (budget >= 0),
  start_date date NOT NULL,
  end_date date,
  content_copy text,
  lead_source_tag text NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'paused', 'completed', 'cancelled')),
  external_integration_note text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaign_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  asset_type text NOT NULL CHECK (asset_type IN ('image', 'video', 'document')),
  file_url text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. CUSTOMER CRM & ENQUIRIES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone_primary text NOT NULL,
  phone_normalized text GENERATED ALWAYS AS (regexp_replace(phone_primary, '[^0-9+]', '', 'g')) STORED,
  phone_alternative text,
  email text,
  address text,
  customer_type text NOT NULL DEFAULT 'individual' CHECK (customer_type IN ('individual', 'company', 'contractor', 'institution')),
  internal_notes text,
  registered_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_customers_phone_norm ON public.customers(phone_normalized);
CREATE INDEX idx_customers_email ON public.customers(lower(email));

CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  service_required text NOT NULL,
  description text NOT NULL,
  project_location text,
  source text NOT NULL CHECK (source IN ('website', 'telephone', 'whatsapp', 'walk_in', 'social_media', 'advertising', 'referral', 'other')),
  campaign_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  followup_date date,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'followup_required', 'site_visit_requested', 'converted', 'closed')),
  internal_notes text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_enquiries_customer ON public.enquiries(customer_id);
CREATE INDEX idx_enquiries_status ON public.enquiries(status);

CREATE TABLE IF NOT EXISTS public.campaign_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, enquiry_id)
);

CREATE TABLE IF NOT EXISTS public.enquiry_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enquiry_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id),
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enquiry_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES public.profiles(id),
  scheduled_at timestamptz NOT NULL,
  completed_at timestamptz,
  outcome text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enquiry_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id),
  activity_type text NOT NULL,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. SITE VISITS & INSPECTIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_visit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  enquiry_id uuid REFERENCES public.enquiries(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  service_required text NOT NULL,
  project_location text NOT NULL,
  preferred_date date NOT NULL,
  preferred_time text NOT NULL,
  project_description text NOT NULL,
  photo_paths text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'confirmed', 'rescheduled', 'rejected', 'cancelled', 'completed')),
  rejection_reason text,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_site_visit_status ON public.site_visit_requests(status);
CREATE INDEX idx_site_visit_customer ON public.site_visit_requests(customer_id);

CREATE TABLE IF NOT EXISTS public.site_visit_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.site_visit_requests(id) ON DELETE CASCADE,
  confirmed_date date NOT NULL,
  confirmed_time text NOT NULL,
  location_details text NOT NULL,
  assigned_officer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  internal_instructions text,
  customer_instructions text,
  confirmed_by uuid REFERENCES public.profiles(id),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_visit_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.site_visit_requests(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id),
  previous_status text,
  new_status text NOT NULL,
  scheduled_date date,
  scheduled_time text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  site_visit_request_id uuid REFERENCES public.site_visit_requests(id) ON DELETE SET NULL,
  project_location text NOT NULL,
  inspection_date timestamptz NOT NULL DEFAULT now(),
  officer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  service_type text NOT NULL,
  site_conditions text,
  requirements_summary text,
  glass_specifications text,
  aluminium_specifications text,
  accessories_fittings text,
  installation_requirements text,
  special_instructions text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'revision_required')),
  version_number integer NOT NULL DEFAULT 1,
  parent_inspection_id uuid REFERENCES public.inspections(id),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_inspections_customer ON public.inspections(customer_id);
CREATE INDEX idx_inspections_status ON public.inspections(status);

CREATE TABLE IF NOT EXISTS public.inspection_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  item_description text NOT NULL,
  width numeric(10, 3) CHECK (width IS NULL OR width >= 0),
  height numeric(10, 3) CHECK (height IS NULL OR height >= 0),
  quantity numeric(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  measurement_unit text NOT NULL,
  material_specification text,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inspection_material_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  description text NOT NULL,
  estimated_quantity numeric(10, 2) CHECK (estimated_quantity IS NULL OR estimated_quantity >= 0),
  unit text,
  notes text
);

CREATE TABLE IF NOT EXISTS public.inspection_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text,
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inspection_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES public.inspections(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id),
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. MATERIALS & CATALOGUE PRICING
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.material_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.measurement_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  abbreviation text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.material_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  email text,
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.material_categories(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES public.measurement_units(id) ON DELETE RESTRICT,
  supplier_id uuid REFERENCES public.material_suppliers(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  current_price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (current_price >= 0),
  supplier_notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, name)
);

CREATE TABLE IF NOT EXISTS public.material_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  old_price numeric(12, 2) NOT NULL,
  new_price numeric(12, 2) NOT NULL,
  changed_by uuid REFERENCES public.profiles(id),
  reason text,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_material_price_hist ON public.material_price_history(material_id, changed_at DESC);

-- ----------------------------------------------------------------------------
-- 7. ESTIMATES, QUOTATIONS, SECURE CUSTOMER LINKS & OTP
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  inspection_id uuid REFERENCES public.inspections(id) ON DELETE SET NULL,
  title text NOT NULL,
  project_location text,
  notes text,
  current_version_number integer NOT NULL DEFAULT 1,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.estimate_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_id uuid NOT NULL REFERENCES public.estimates(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'revision_required')),
  materials_subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  labour_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (labour_cost >= 0),
  fabrication_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (fabrication_cost >= 0),
  installation_cost numeric(12, 2) NOT NULL DEFAULT 0 CHECK (installation_cost >= 0),
  other_costs numeric(12, 2) NOT NULL DEFAULT 0 CHECK (other_costs >= 0),
  other_costs_description text,
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  grand_total numeric(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  prepared_by uuid REFERENCES public.profiles(id),
  submitted_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (estimate_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.estimate_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_version_id uuid NOT NULL REFERENCES public.estimate_versions(id) ON DELETE CASCADE,
  material_id uuid REFERENCES public.materials(id) ON DELETE SET NULL,
  material_name_snapshot text NOT NULL,
  category_snapshot text NOT NULL,
  unit_snapshot text NOT NULL,
  quantity numeric(12, 3) NOT NULL CHECK (quantity > 0),
  catalogue_unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12, 2) GENERATED ALWAYS AS (round(quantity * unit_price, 2)) STORED,
  is_price_overridden boolean NOT NULL DEFAULT false,
  notes text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.estimate_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_version_id uuid NOT NULL REFERENCES public.estimate_versions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id),
  decision text NOT NULL CHECK (decision IN ('approved', 'revision_required')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  estimate_id uuid REFERENCES public.estimates(id) ON DELETE SET NULL,
  project_title text NOT NULL,
  project_description text NOT NULL,
  current_version_number integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'under_review', 'approved', 'issued', 'viewed', 'accepted', 'declined', 'revision_requested', 'expired')),
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_quotations_customer ON public.quotations(customer_id);
CREATE INDEX idx_quotations_status ON public.quotations(status);

CREATE TABLE IF NOT EXISTS public.quotation_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  estimate_version_id uuid REFERENCES public.estimate_versions(id) ON DELETE SET NULL,
  version_number integer NOT NULL,
  version_label text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'under_review', 'approved', 'issued', 'viewed', 'accepted', 'declined', 'revision_requested', 'expired')),
  materials_subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  labour_cost numeric(12, 2) NOT NULL DEFAULT 0,
  fabrication_cost numeric(12, 2) NOT NULL DEFAULT 0,
  installation_cost numeric(12, 2) NOT NULL DEFAULT 0,
  other_costs numeric(12, 2) NOT NULL DEFAULT 0,
  other_costs_description text,
  discount_amount numeric(12, 2) NOT NULL DEFAULT 0,
  tax_amount numeric(12, 2) NOT NULL DEFAULT 0,
  total_amount numeric(12, 2) NOT NULL DEFAULT 0,
  payment_terms text NOT NULL DEFAULT '',
  validity_date date NOT NULL,
  terms_conditions text NOT NULL DEFAULT '',
  pdf_storage_path text,
  created_by uuid REFERENCES public.profiles(id),
  approved_by uuid REFERENCES public.profiles(id),
  approved_at timestamptz,
  issued_by uuid REFERENCES public.profiles(id),
  issued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quotation_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_version_id uuid NOT NULL REFERENCES public.quotation_versions(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  category_name text NOT NULL,
  unit_name text NOT NULL,
  quantity numeric(12, 3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(12, 2) NOT NULL CHECK (line_total >= 0),
  description text,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.quotation_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_version_id uuid NOT NULL REFERENCES public.quotation_versions(id) ON DELETE CASCADE,
  approver_id uuid NOT NULL REFERENCES public.profiles(id),
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.secure_customer_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  token_type text NOT NULL CHECK (token_type IN ('quotation', 'project')),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  quotation_version_id uuid REFERENCES public.quotation_versions(id) ON DELETE CASCADE,
  project_id uuid,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES public.profiles(id),
  last_accessed_at timestamptz,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_secure_tokens_hash ON public.secure_customer_tokens(token_hash);

CREATE TABLE IF NOT EXISTS public.otp_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  secure_token_id uuid NOT NULL REFERENCES public.secure_customer_tokens(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  otp_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quotation_customer_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_version_id uuid NOT NULL REFERENCES public.quotation_versions(id) ON DELETE CASCADE,
  secure_token_id uuid REFERENCES public.secure_customer_tokens(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('viewed', 'accepted', 'declined', 'revision_requested')),
  customer_comment text,
  otp_verification_id uuid REFERENCES public.otp_verifications(id),
  verification_result text,
  client_ip text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 8. PROJECTS, STAGES & ORDINARY EMPLOYEE SMS ASSIGNMENTS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.project_stages_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  quotation_version_id uuid REFERENCES public.quotation_versions(id) ON DELETE SET NULL,
  project_name text NOT NULL,
  project_description text NOT NULL,
  project_location text NOT NULL,
  project_manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  senior_employee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  current_stage text NOT NULL DEFAULT 'Project Approved',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_hold', 'delayed', 'completed', 'cancelled')),
  project_value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (project_value >= 0),
  start_date date,
  expected_completion_date date,
  actual_completion_date date,
  customer_signoff_at timestamptz,
  internal_notes text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_projects_customer ON public.projects(customer_id);
CREATE INDEX idx_projects_status ON public.projects(status);

ALTER TABLE public.secure_customer_tokens
  ADD CONSTRAINT fk_secure_tokens_project
  FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.project_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  stage_name text NOT NULL,
  due_date date,
  completed_at timestamptz,
  is_completed boolean NOT NULL DEFAULT false,
  is_customer_visible boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.project_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id),
  update_type text NOT NULL CHECK (update_type IN ('progress', 'milestone', 'delay', 'issue', 'material', 'fabrication', 'installation', 'quality_inspection', 'completion', 'signoff')),
  title text NOT NULL,
  body text NOT NULL,
  is_customer_visible boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text,
  is_customer_visible boolean NOT NULL DEFAULT false,
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id),
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Ordinary Employee Assignments (References employee_records ONLY, never profiles)
CREATE TABLE IF NOT EXISTS public.project_employee_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employee_records(id) ON DELETE RESTRICT,
  responsibility text NOT NULL,
  reporting_date date NOT NULL,
  reporting_time text NOT NULL,
  reporting_location text NOT NULL,
  instructions text,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'sms_queued', 'sms_sent', 'delivered', 'failed', 'cancelled')),
  sms_provider_message_id text,
  sms_last_error text,
  assigned_by uuid NOT NULL REFERENCES public.profiles(id),
  cancelled_by uuid REFERENCES public.profiles(id),
  cancellation_reason text,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_emp_assignments_project ON public.project_employee_assignments(project_id);
CREATE INDEX idx_emp_assignments_employee ON public.project_employee_assignments(employee_id);

CREATE TABLE IF NOT EXISTS public.employee_assignment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.project_employee_assignments(id) ON DELETE CASCADE,
  change_type text NOT NULL CHECK (change_type IN ('created', 'updated', 'reassigned', 'cancelled')),
  previous_snapshot jsonb,
  new_snapshot jsonb,
  reason text,
  changed_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. PAYMENTS & RECEIPTS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  payment_type text NOT NULL CHECK (payment_type IN ('deposit', 'partial', 'final', 'other')),
  channel text NOT NULL CHECK (channel IN ('direct', 'online')),
  method text NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'cheque', 'mobile_money', 'bank_card', 'other')),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'GHS',
  reference_number text,
  payment_date timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'failed', 'reversed')),
  notes text,
  recorded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_payments_customer ON public.payments(customer_id);
CREATE INDEX idx_payments_project ON public.payments(project_id);
CREATE INDEX idx_payments_quotation ON public.payments(quotation_id);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  provider_name text NOT NULL,
  provider_reference text,
  idempotency_key text NOT NULL UNIQUE,
  raw_status text,
  provider_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE CASCADE,
  verification_source text NOT NULL CHECK (verification_source IN ('staff_direct', 'gateway_server_api', 'gateway_webhook')),
  verified_by uuid REFERENCES public.profiles(id),
  verification_notes text,
  verified_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  allocated_amount numeric(12, 2) NOT NULL CHECK (allocated_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE CASCADE,
  receipt_number text NOT NULL UNIQUE,
  pdf_storage_path text,
  issued_by uuid REFERENCES public.profiles(id),
  issued_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS & SASUSYNC SMS OUTBOX
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key text NOT NULL UNIQUE,
  audience text NOT NULL CHECK (audience IN ('customer', 'admin', 'employee')),
  title text NOT NULL,
  body_template text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  event_type text NOT NULL,
  audience text NOT NULL CHECK (audience IN ('customer', 'admin', 'employee')),
  recipient_phone text NOT NULL,
  recipient_name text,
  message_body text NOT NULL,
  related_entity_type text,
  related_entity_id uuid,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'sent', 'delivered', 'failed', 'cancelled')),
  retry_count integer NOT NULL DEFAULT 0,
  max_retries integer NOT NULL DEFAULT 3,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  provider_message_id text,
  last_error text,
  created_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_outbox_status_attempt ON public.notification_outbox(status, next_attempt_at);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outbox_id uuid NOT NULL REFERENCES public.notification_outbox(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL,
  provider_name text NOT NULL DEFAULT 'SasuSync',
  http_status integer,
  provider_message_id text,
  response_body jsonb,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sms_provider_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_message_id text NOT NULL,
  event_status text NOT NULL,
  raw_payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_sms_events_msg_id ON public.sms_provider_events(provider_message_id);
