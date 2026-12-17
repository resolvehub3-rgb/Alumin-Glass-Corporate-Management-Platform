export type PortalRole = 'owner' | 'senior_employee';
export type CustomerType = 'individual' | 'company' | 'contractor' | 'institution';
export type EnquirySource =
  | 'website'
  | 'telephone'
  | 'whatsapp'
  | 'walk_in'
  | 'social_media'
  | 'advertising'
  | 'referral'
  | 'other';
export type EnquiryStatus =
  | 'new'
  | 'contacted'
  | 'followup_required'
  | 'site_visit_requested'
  | 'converted'
  | 'closed';
export type SiteVisitStatus =
  | 'pending_review'
  | 'confirmed'
  | 'rescheduled'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  job_title: string | null;
  role: PortalRole;
  is_active: boolean;
  suspended_at: string | null;
  created_at: string;
}

export interface EmployeeRecord {
  id: string;
  full_name: string;
  phone_number: string;
  position: string;
  department: string | null;
  contact_info: string | null;
  employment_status: 'active' | 'inactive' | 'terminated';
  internal_notes: string | null;
  created_at: string;
}

export interface PermissionDefinition {
  key: string;
  domain: string;
  label: string;
  description: string;
  is_owner_only: boolean;
  sort_order: number;
}

export interface BusinessSettings {
  id: number;
  company_name: string;
  tagline: string;
  logo_url: string | null;
  primary_phone: string;
  secondary_phone: string | null;
  whatsapp_number: string | null;
  email: string;
  physical_address: string;
  city_region: string | null;
  latitude: number | null;
  longitude: number | null;
  working_hours: string;
  about_intro: string;
  about_background: string;
  about_mission: string;
  about_vision: string;
  about_values: string;
  about_capabilities: string;
  timezone: string;
  currency_code: string;
  seo_title_default: string | null;
  seo_description_default: string | null;
}

export interface QuotationSettings {
  id: number;
  quotation_prefix: string;
  project_prefix: string;
  next_quotation_seq: number;
  next_project_seq: number;
  default_validity_days: number;
  default_payment_terms: string;
  default_terms_conditions: string;
  enable_tax: boolean;
  default_tax_rate: number;
  tax_label: string;
  expose_cost_breakdown_to_customer: boolean;
}

export interface ServiceItem {
  id: string;
  category_id: string | null;
  title: string;
  slug: string;
  short_description: string;
  full_description: string | null;
  specifications: string | null;
  image_url: string | null;
  display_order: number;
  is_featured: boolean;
  is_published: boolean;
  service_categories?: { name: string } | null;
}

export interface PortfolioProject {
  id: string;
  title: string;
  category: string;
  description: string;
  location: string | null;
  completion_date: string | null;
  main_image_url: string | null;
  before_image_url: string | null;
  after_image_url: string | null;
  is_featured: boolean;
  is_published: boolean;
  display_order: number;
  portfolio_images?: Array<{ id: string; image_url: string; caption: string | null; display_order: number }>;
}

export interface Testimonial {
  id: string;
  client_name: string;
  client_role: string | null;
  organization: string | null;
  quote: string;
  project_reference: string | null;
  is_published: boolean;
  display_order: number;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  display_order: number;
  is_published: boolean;
}

export interface Customer {
  id: string;
  full_name: string;
  phone_primary: string;
  phone_alternative: string | null;
  email: string | null;
  address: string | null;
  customer_type: CustomerType;
  internal_notes: string | null;
  registered_at: string;
}

export interface Enquiry {
  id: string;
  customer_id: string;
  service_id: string | null;
  service_required: string;
  description: string;
  project_location: string | null;
  source: EnquirySource;
  campaign_id: string | null;
  assigned_to: string | null;
  followup_date: string | null;
  status: EnquiryStatus;
  internal_notes: string | null;
  created_at: string;
  customers?: Customer;
  assigned_profile?: { full_name: string } | null;
}

export interface SiteVisitRequest {
  id: string;
  reference_code: string;
  customer_id: string;
  enquiry_id: string | null;
  service_id: string | null;
  service_required: string;
  project_location: string;
  preferred_date: string;
  preferred_time: string;
  project_description: string;
  status: SiteVisitStatus;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: string;
  customers?: Customer;
  site_visit_appointments?: Array<{
    id: string;
    confirmed_date: string;
    confirmed_time: string;
    location_details: string;
    assigned_officer_id: string | null;
    internal_instructions: string | null;
    customer_instructions: string | null;
    officer?: { full_name: string } | null;
  }>;
}

export interface MaterialCategory {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface MeasurementUnit {
  id: string;
  name: string;
  abbreviation: string;
  is_active: boolean;
}

export interface MaterialItem {
  id: string;
  category_id: string;
  unit_id: string;
  name: string;
  description: string | null;
  current_price: number;
  supplier_notes: string | null;
  is_active: boolean;
  updated_at: string;
  material_categories?: { name: string } | null;
  measurement_units?: { name: string; abbreviation: string } | null;
}
