-- ============================================================================
-- 0002_rls_and_security.sql
-- Centralized Authorization Functions, Security Triggers & Row Level Security
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CENTRALIZED AUTHORIZATION HELPERS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_active_portal_user(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_uid
      AND is_active = true
      AND suspended_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_uid
      AND role = 'owner'
      AND is_active = true
      AND suspended_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_uid uuid, p_perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_uid IS NULL THEN false
    WHEN public.is_owner(p_uid) THEN true
    WHEN NOT public.is_active_portal_user(p_uid) THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_permissions up
      JOIN public.permission_definitions pd ON pd.key = up.permission_key
      WHERE up.user_id = p_uid
        AND up.permission_key = p_perm
        AND pd.is_owner_only = false
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.can_grant_permission(p_grantor uuid, p_perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN public.is_owner(p_grantor) THEN true
    WHEN public.has_permission(p_grantor, 'permissions.manage') THEN
      EXISTS (
        SELECT 1
        FROM public.permission_definitions pd
        WHERE pd.key = p_perm
          AND pd.is_owner_only = false
      )
      AND public.has_permission(p_grantor, p_perm)
    ELSE false
  END;
$$;

-- One-time safe owner bootstrap when no owner exists yet
CREATE OR REPLACE FUNCTION public.bootstrap_first_owner(p_full_name text, p_phone text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_owner_exists boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner') INTO v_owner_exists;
  IF v_owner_exists THEN
    RAISE EXCEPTION 'Owner account already initialized';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  INSERT INTO public.profiles (id, full_name, email, phone, job_title, role, is_active)
  VALUES (v_uid, p_full_name, v_email, p_phone, 'Owner / Managing Director', 'owner', true);

  INSERT INTO public.audit_logs (actor_user_id, action, entity_type, entity_id, after_state)
  VALUES (v_uid, 'owner_bootstrapped', 'profiles', v_uid::text, jsonb_build_object('email', v_email));

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. SECURITY & DATA-INTEGRITY TRIGGERS
-- ----------------------------------------------------------------------------

-- Protect Owner account from non-owner modification or suspension
CREATE OR REPLACE FUNCTION public.protect_owner_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role = 'owner' AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'Only the Owner can modify the Owner profile';
  END IF;
  IF NEW.role = 'owner' AND OLD.role <> 'owner' AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'Only the Owner can assign Owner role';
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_owner_profile
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_owner_profile();

-- Enforce delegation ceiling on user_permissions inserts/deletes
CREATE OR REPLACE FUNCTION public.enforce_permission_delegation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_perm text := COALESCE(NEW.permission_key, OLD.permission_key);
  v_target uuid := COALESCE(NEW.user_id, OLD.user_id);
BEGIN
  -- Allow service_role / postgres internal migrations
  IF v_actor IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF NOT public.can_grant_permission(v_actor, v_perm) THEN
    RAISE EXCEPTION 'Insufficient authority to manage permission: %', v_perm;
  END IF;

  INSERT INTO public.permission_grants (target_user_id, permission_key, action, actor_user_id)
  VALUES (
    v_target,
    v_perm,
    CASE WHEN TG_OP = 'INSERT' THEN 'granted' ELSE 'revoked' END,
    v_actor
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_enforce_permission_delegation
  BEFORE INSERT OR DELETE ON public.user_permissions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_permission_delegation();

-- Log material catalogue price changes automatically
CREATE OR REPLACE FUNCTION public.log_material_price_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.current_price IS DISTINCT FROM OLD.current_price THEN
    INSERT INTO public.material_price_history (material_id, old_price, new_price, changed_by)
    VALUES (NEW.id, OLD.current_price, NEW.current_price, COALESCE(NEW.updated_by, auth.uid()));
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_material_price_history
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.log_material_price_change();

-- Log ordinary employee assignment edits/cancellations automatically
CREATE OR REPLACE FUNCTION public.log_assignment_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.employee_assignment_history (assignment_id, change_type, new_snapshot, changed_by)
    VALUES (NEW.id, 'created', to_jsonb(NEW), NEW.assigned_by);
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
      INSERT INTO public.employee_assignment_history (assignment_id, change_type, previous_snapshot, new_snapshot, reason, changed_by)
      VALUES (NEW.id, 'cancelled', to_jsonb(OLD), to_jsonb(NEW), NEW.cancellation_reason, COALESCE(NEW.cancelled_by, auth.uid()));
    ELSIF (NEW.responsibility, NEW.reporting_date, NEW.reporting_time, NEW.reporting_location, NEW.employee_id)
       IS DISTINCT FROM (OLD.responsibility, OLD.reporting_date, OLD.reporting_time, OLD.reporting_location, OLD.employee_id) THEN
      INSERT INTO public.employee_assignment_history (
        assignment_id,
        change_type,
        previous_snapshot,
        new_snapshot,
        changed_by
      )
      VALUES (
        NEW.id,
        CASE WHEN NEW.employee_id <> OLD.employee_id THEN 'reassigned' ELSE 'updated' END,
        to_jsonb(OLD),
        to_jsonb(NEW),
        auth.uid()
      );
    END IF;
    NEW.updated_at = now();
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_assignment_history
  AFTER INSERT OR UPDATE ON public.project_employee_assignments
  FOR EACH ROW EXECUTE FUNCTION public.log_assignment_changes();

-- Prevent payment from being marked verified without a payment_verifications record
CREATE OR REPLACE FUNCTION public.enforce_payment_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'verified' AND OLD.status <> 'verified' THEN
    IF NOT EXISTS (SELECT 1 FROM public.payment_verifications WHERE payment_id = NEW.id) THEN
      RAISE EXCEPTION 'Payment cannot be marked verified without a verification record';
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_payment_verification
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_payment_verification();

-- ----------------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permission_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.website_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_leads ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_activity ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.site_visit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visit_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_visit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_material_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspection_notes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.material_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.measurement_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_price_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estimate_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estimate_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estimate_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secure_customer_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_customer_actions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.project_stages_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_employee_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_assignment_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_provider_events ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES
-- ----------------------------------------------------------------------------

-- PROFILES & PERMISSIONS
CREATE POLICY "profiles_select_self_or_staff_mgr" ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.has_permission(auth.uid(), 'staff.view') OR public.has_permission(auth.uid(), 'permissions.manage'));
CREATE POLICY "profiles_update_owner_or_mgr" ON public.profiles FOR UPDATE
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'staff.manage_senior_accounts'));

CREATE POLICY "perm_defs_read_active" ON public.permission_definitions FOR SELECT
  USING (public.is_active_portal_user(auth.uid()));

CREATE POLICY "user_perms_read" ON public.user_permissions FOR SELECT
  USING (user_id = auth.uid() OR public.has_permission(auth.uid(), 'permissions.manage'));
CREATE POLICY "user_perms_write" ON public.user_permissions FOR ALL
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'permissions.manage'))
  WITH CHECK (public.can_grant_permission(auth.uid(), permission_key));

CREATE POLICY "perm_grants_read" ON public.permission_grants FOR SELECT
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'permissions.manage'));

CREATE POLICY "audit_logs_owner_read" ON public.audit_logs FOR SELECT
  USING (public.is_owner(auth.uid()));
CREATE POLICY "audit_logs_active_insert" ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_active_portal_user(auth.uid()));

-- ORDINARY EMPLOYEES (Never login; staff permission required)
CREATE POLICY "employee_records_select" ON public.employee_records FOR SELECT
  USING (public.has_permission(auth.uid(), 'staff.view') OR public.has_permission(auth.uid(), 'project.assign_employees'));
CREATE POLICY "employee_records_insert" ON public.employee_records FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'staff.create'));
CREATE POLICY "employee_records_update" ON public.employee_records FOR UPDATE
  USING (public.has_permission(auth.uid(), 'staff.edit'));

-- BUSINESS SETTINGS & WEBSITE PUBLIC READ
CREATE POLICY "business_settings_public_read" ON public.business_settings FOR SELECT USING (true);
CREATE POLICY "business_settings_write" ON public.business_settings FOR UPDATE
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'settings.manage_selected'));

CREATE POLICY "quotation_settings_read" ON public.quotation_settings FOR SELECT
  USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "quotation_settings_write" ON public.quotation_settings FOR UPDATE
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'settings.manage_selected'));

CREATE POLICY "notification_settings_read" ON public.notification_settings FOR SELECT
  USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "notification_settings_write" ON public.notification_settings FOR UPDATE
  USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'settings.manage_selected'));

CREATE POLICY "security_settings_owner_only" ON public.security_settings FOR ALL
  USING (public.is_owner(auth.uid()));

-- WEBSITE CMS TABLES (Published readable by anon/public; editable via website.* permissions)
CREATE POLICY "website_sections_read" ON public.website_sections FOR SELECT
  USING (is_published = true OR public.has_permission(auth.uid(), 'website.edit_content'));
CREATE POLICY "website_sections_write" ON public.website_sections FOR ALL
  USING (public.has_permission(auth.uid(), 'website.edit_content'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.edit_content'));

CREATE POLICY "service_categories_read" ON public.service_categories FOR SELECT USING (true);
CREATE POLICY "service_categories_write" ON public.service_categories FOR ALL
  USING (public.has_permission(auth.uid(), 'website.manage_services'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.manage_services'));

CREATE POLICY "services_read" ON public.services FOR SELECT
  USING (is_published = true OR public.has_permission(auth.uid(), 'website.manage_services') OR public.is_active_portal_user(auth.uid()));
CREATE POLICY "services_write" ON public.services FOR ALL
  USING (public.has_permission(auth.uid(), 'website.manage_services'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.manage_services'));

CREATE POLICY "portfolio_read" ON public.portfolio_projects FOR SELECT
  USING (is_published = true OR public.has_permission(auth.uid(), 'website.manage_portfolio'));
CREATE POLICY "portfolio_write" ON public.portfolio_projects FOR ALL
  USING (public.has_permission(auth.uid(), 'website.manage_portfolio'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.manage_portfolio'));

CREATE POLICY "portfolio_images_read" ON public.portfolio_images FOR SELECT USING (true);
CREATE POLICY "portfolio_images_write" ON public.portfolio_images FOR ALL
  USING (public.has_permission(auth.uid(), 'website.manage_portfolio'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.manage_portfolio'));

CREATE POLICY "testimonials_read" ON public.testimonials FOR SELECT
  USING (is_published = true OR public.has_permission(auth.uid(), 'website.edit_content'));
CREATE POLICY "testimonials_write" ON public.testimonials FOR ALL
  USING (public.has_permission(auth.uid(), 'website.edit_content'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.edit_content'));

CREATE POLICY "faqs_read" ON public.faqs FOR SELECT
  USING (is_published = true OR public.has_permission(auth.uid(), 'website.edit_content'));
CREATE POLICY "faqs_write" ON public.faqs FOR ALL
  USING (public.has_permission(auth.uid(), 'website.edit_content'))
  WITH CHECK (public.has_permission(auth.uid(), 'website.edit_content'));

-- MARKETING
CREATE POLICY "marketing_campaigns_read" ON public.marketing_campaigns FOR SELECT
  USING (public.has_permission(auth.uid(), 'marketing.view'));
CREATE POLICY "marketing_campaigns_write" ON public.marketing_campaigns FOR ALL
  USING (public.has_permission(auth.uid(), 'marketing.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'marketing.manage'));
CREATE POLICY "campaign_assets_all" ON public.campaign_assets FOR ALL
  USING (public.has_permission(auth.uid(), 'marketing.manage'));
CREATE POLICY "campaign_leads_read" ON public.campaign_leads FOR SELECT
  USING (public.has_permission(auth.uid(), 'marketing.view'));

-- CUSTOMERS & ENQUIRIES (NO anon read/write; public forms go through submit-public-request Edge Function)
CREATE POLICY "customers_select" ON public.customers FOR SELECT
  USING (public.has_permission(auth.uid(), 'customer.view') OR public.has_permission(auth.uid(), 'enquiry.view') OR public.has_permission(auth.uid(), 'site_visit.view') OR public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "customers_insert" ON public.customers FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'customer.create'));
CREATE POLICY "customers_update" ON public.customers FOR UPDATE
  USING (public.has_permission(auth.uid(), 'customer.edit'));

CREATE POLICY "enquiries_select" ON public.enquiries FOR SELECT
  USING (public.has_permission(auth.uid(), 'enquiry.view'));
CREATE POLICY "enquiries_insert" ON public.enquiries FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'enquiry.create'));
CREATE POLICY "enquiries_update" ON public.enquiries FOR UPDATE
  USING (public.has_permission(auth.uid(), 'enquiry.update'));

CREATE POLICY "enquiry_subtables_read" ON public.enquiry_attachments FOR SELECT USING (public.has_permission(auth.uid(), 'enquiry.view'));
CREATE POLICY "enquiry_subtables_write" ON public.enquiry_attachments FOR ALL USING (public.has_permission(auth.uid(), 'enquiry.update'));
CREATE POLICY "enquiry_notes_all" ON public.enquiry_notes FOR ALL USING (public.has_permission(auth.uid(), 'enquiry.view'));
CREATE POLICY "enquiry_followups_all" ON public.enquiry_followups FOR ALL USING (public.has_permission(auth.uid(), 'enquiry.update'));
CREATE POLICY "enquiry_activity_all" ON public.enquiry_activity FOR ALL USING (public.has_permission(auth.uid(), 'enquiry.view'));

-- SITE VISITS & INSPECTIONS
CREATE POLICY "site_visits_select" ON public.site_visit_requests FOR SELECT
  USING (public.has_permission(auth.uid(), 'site_visit.view'));
CREATE POLICY "site_visits_insert" ON public.site_visit_requests FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'site_visit.view'));
CREATE POLICY "site_visits_update" ON public.site_visit_requests FOR UPDATE
  USING (public.has_permission(auth.uid(), 'site_visit.confirm') OR public.has_permission(auth.uid(), 'site_visit.reschedule') OR public.has_permission(auth.uid(), 'site_visit.reject_cancel'));

CREATE POLICY "site_visit_appointments_all" ON public.site_visit_appointments FOR ALL
  USING (public.has_permission(auth.uid(), 'site_visit.view'));
CREATE POLICY "site_visit_history_all" ON public.site_visit_history FOR ALL
  USING (public.has_permission(auth.uid(), 'site_visit.view'));

CREATE POLICY "inspections_select" ON public.inspections FOR SELECT
  USING (public.has_permission(auth.uid(), 'inspection.view') OR officer_id = auth.uid());
CREATE POLICY "inspections_insert" ON public.inspections FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'inspection.create'));
CREATE POLICY "inspections_update" ON public.inspections FOR UPDATE
  USING (public.has_permission(auth.uid(), 'inspection.edit') OR public.has_permission(auth.uid(), 'inspection.review') OR officer_id = auth.uid());

CREATE POLICY "inspection_measurements_all" ON public.inspection_measurements FOR ALL
  USING (public.has_permission(auth.uid(), 'inspection.view'));
CREATE POLICY "inspection_req_all" ON public.inspection_material_requirements FOR ALL
  USING (public.has_permission(auth.uid(), 'inspection.view'));
CREATE POLICY "inspection_photos_all" ON public.inspection_photos FOR ALL
  USING (public.has_permission(auth.uid(), 'inspection.view'));
CREATE POLICY "inspection_notes_all" ON public.inspection_notes FOR ALL
  USING (public.has_permission(auth.uid(), 'inspection.view'));

-- MATERIALS & PRICING
CREATE POLICY "material_cats_read" ON public.material_categories FOR SELECT USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "material_cats_write" ON public.material_categories FOR ALL USING (public.has_permission(auth.uid(), 'material.manage_categories'));

CREATE POLICY "units_read" ON public.measurement_units FOR SELECT USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "units_write" ON public.measurement_units FOR ALL USING (public.has_permission(auth.uid(), 'material.manage_categories'));

CREATE POLICY "suppliers_read" ON public.material_suppliers FOR SELECT USING (public.has_permission(auth.uid(), 'material.view'));
CREATE POLICY "suppliers_write" ON public.material_suppliers FOR ALL USING (public.has_permission(auth.uid(), 'material.edit'));

CREATE POLICY "materials_read" ON public.materials FOR SELECT USING (public.has_permission(auth.uid(), 'material.view') OR public.has_permission(auth.uid(), 'estimate.prepare'));
CREATE POLICY "materials_insert" ON public.materials FOR INSERT WITH CHECK (public.has_permission(auth.uid(), 'material.create'));
CREATE POLICY "materials_update" ON public.materials FOR UPDATE
  USING (public.has_permission(auth.uid(), 'material.edit') OR public.has_permission(auth.uid(), 'material.manage_catalogue_prices'));

CREATE POLICY "material_price_history_read" ON public.material_price_history FOR SELECT
  USING (public.has_permission(auth.uid(), 'material.view'));

-- ESTIMATES & QUOTATIONS
CREATE POLICY "estimates_select" ON public.estimates FOR SELECT USING (public.has_permission(auth.uid(), 'estimate.view'));
CREATE POLICY "estimates_insert" ON public.estimates FOR INSERT WITH CHECK (public.has_permission(auth.uid(), 'estimate.prepare'));
CREATE POLICY "estimates_update" ON public.estimates FOR UPDATE USING (public.has_permission(auth.uid(), 'estimate.prepare') OR public.has_permission(auth.uid(), 'estimate.review'));

CREATE POLICY "estimate_versions_all" ON public.estimate_versions FOR ALL USING (public.has_permission(auth.uid(), 'estimate.view'));
CREATE POLICY "estimate_items_all" ON public.estimate_items FOR ALL USING (public.has_permission(auth.uid(), 'estimate.view'));
CREATE POLICY "estimate_approvals_all" ON public.estimate_approvals FOR ALL USING (public.has_permission(auth.uid(), 'estimate.view'));

CREATE POLICY "quotations_select" ON public.quotations FOR SELECT USING (public.has_permission(auth.uid(), 'quotation.view'));
CREATE POLICY "quotations_insert" ON public.quotations FOR INSERT WITH CHECK (public.has_permission(auth.uid(), 'quotation.create'));
CREATE POLICY "quotations_update" ON public.quotations FOR UPDATE
  USING (public.has_permission(auth.uid(), 'quotation.create') OR public.has_permission(auth.uid(), 'quotation.approve') OR public.has_permission(auth.uid(), 'quotation.issue') OR public.has_permission(auth.uid(), 'quotation.revise'));

CREATE POLICY "quotation_versions_all" ON public.quotation_versions FOR ALL USING (public.has_permission(auth.uid(), 'quotation.view'));
CREATE POLICY "quotation_items_all" ON public.quotation_items FOR ALL USING (public.has_permission(auth.uid(), 'quotation.view'));
CREATE POLICY "quotation_approvals_all" ON public.quotation_approvals FOR ALL USING (public.has_permission(auth.uid(), 'quotation.view'));
CREATE POLICY "quotation_customer_actions_read" ON public.quotation_customer_actions FOR SELECT USING (public.has_permission(auth.uid(), 'quotation.view'));
CREATE POLICY "secure_tokens_admin" ON public.secure_customer_tokens FOR ALL USING (public.has_permission(auth.uid(), 'quotation.issue') OR public.has_permission(auth.uid(), 'project.edit'));
CREATE POLICY "otp_verifications_owner_read" ON public.otp_verifications FOR SELECT USING (public.is_owner(auth.uid()));

-- PAYMENTS
CREATE POLICY "payments_select" ON public.payments FOR SELECT USING (public.has_permission(auth.uid(), 'payment.view'));
CREATE POLICY "payments_insert" ON public.payments FOR INSERT WITH CHECK (public.has_permission(auth.uid(), 'payment.record_direct'));
CREATE POLICY "payments_update" ON public.payments FOR UPDATE USING (public.has_permission(auth.uid(), 'payment.verify_direct'));

CREATE POLICY "payment_tx_read" ON public.payment_transactions FOR SELECT USING (public.has_permission(auth.uid(), 'payment.view'));
CREATE POLICY "payment_verif_all" ON public.payment_verifications FOR ALL USING (public.has_permission(auth.uid(), 'payment.verify_direct') OR public.has_permission(auth.uid(), 'payment.view'));
CREATE POLICY "payment_alloc_all" ON public.payment_allocations FOR ALL USING (public.has_permission(auth.uid(), 'payment.view'));
CREATE POLICY "payment_receipts_all" ON public.payment_receipts FOR ALL USING (public.has_permission(auth.uid(), 'payment.view'));

-- PROJECTS & EMPLOYEE ASSIGNMENTS
CREATE POLICY "project_stages_read" ON public.project_stages_config FOR SELECT USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "project_stages_write" ON public.project_stages_config FOR ALL USING (public.is_owner(auth.uid()) OR public.has_permission(auth.uid(), 'settings.manage_selected'));

CREATE POLICY "projects_select" ON public.projects FOR SELECT USING (public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "projects_insert" ON public.projects FOR INSERT WITH CHECK (public.has_permission(auth.uid(), 'project.create'));
CREATE POLICY "projects_update" ON public.projects FOR UPDATE USING (public.has_permission(auth.uid(), 'project.edit') OR public.has_permission(auth.uid(), 'project.update_progress') OR public.has_permission(auth.uid(), 'project.close_cancel'));

CREATE POLICY "project_milestones_all" ON public.project_milestones FOR ALL USING (public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "project_updates_all" ON public.project_updates FOR ALL USING (public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "project_photos_all" ON public.project_photos FOR ALL USING (public.has_permission(auth.uid(), 'project.view'));
CREATE POLICY "project_activity_all" ON public.project_activity FOR ALL USING (public.has_permission(auth.uid(), 'project.view'));

CREATE POLICY "project_emp_assign_read" ON public.project_employee_assignments FOR SELECT
  USING (public.has_permission(auth.uid(), 'project.view') OR public.has_permission(auth.uid(), 'project.assign_employees'));
CREATE POLICY "project_emp_assign_write" ON public.project_employee_assignments FOR INSERT
  WITH CHECK (public.has_permission(auth.uid(), 'project.assign_employees'));
CREATE POLICY "project_emp_assign_update" ON public.project_employee_assignments FOR UPDATE
  USING (public.has_permission(auth.uid(), 'project.assign_employees'));
CREATE POLICY "emp_assign_history_read" ON public.employee_assignment_history FOR SELECT
  USING (public.has_permission(auth.uid(), 'project.view') OR public.has_permission(auth.uid(), 'project.assign_employees'));

-- NOTIFICATIONS
CREATE POLICY "notification_templates_read" ON public.notification_templates FOR SELECT USING (public.is_active_portal_user(auth.uid()));
CREATE POLICY "notification_templates_write" ON public.notification_templates FOR ALL USING (public.has_permission(auth.uid(), 'notifications.manage_templates'));
CREATE POLICY "notification_outbox_read" ON public.notification_outbox FOR SELECT USING (public.has_permission(auth.uid(), 'notifications.view_logs'));
CREATE POLICY "notification_outbox_insert" ON public.notification_outbox FOR INSERT WITH CHECK (public.is_active_portal_user(auth.uid()));
CREATE POLICY "notification_logs_read" ON public.notification_logs FOR SELECT USING (public.has_permission(auth.uid(), 'notifications.view_logs'));
CREATE POLICY "sms_events_read" ON public.sms_provider_events FOR SELECT USING (public.has_permission(auth.uid(), 'notifications.view_logs'));
