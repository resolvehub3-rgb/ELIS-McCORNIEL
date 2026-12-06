-- ============================================================================
-- ELIS-McCORNIEL CONSULT LTD — Migration 002: Row Level Security (RLS) Policies
-- Enforces strict least-privilege authorisation at the PostgreSQL layer
-- ============================================================================

-- Helper functions executed as SECURITY DEFINER to inspect auth user safely
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND account_status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND account_status = 'active'
      AND role IN ('super_admin', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND account_status = 'active'
      AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_staff_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.staff_profiles
  WHERE profile_id = auth.uid() AND activation_status = 'activated';
$$;

CREATE OR REPLACE FUNCTION public.current_family_account_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.family_accounts
  WHERE profile_id = auth.uid() AND status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.is_family_for_patient(target_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_patient_relationships fpr
    JOIN public.family_accounts fa ON fa.id = fpr.family_account_id
    JOIN public.profiles p ON p.id = fa.profile_id
    WHERE fpr.patient_id = target_patient_id
      AND fa.profile_id = auth.uid()
      AND fa.status = 'active'
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_staff_for_patient(target_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.professional_assignments pa
    JOIN public.staff_profiles sp ON sp.id = pa.staff_profile_id
    JOIN public.profiles p ON p.id = sp.profile_id
    WHERE pa.patient_id = target_patient_id
      AND pa.status = 'active'
      AND sp.profile_id = auth.uid()
      AND sp.activation_status = 'activated'
      AND p.account_status = 'active'
  );
$$;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_price_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_patient_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_medical_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_procedures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_arrangements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handover_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_completion_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruitment_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PROFILES & PERMISSIONS
-- ============================================================================
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_admin_only" ON public.profiles
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "user_permissions_admin_all" ON public.user_permissions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- COMPANY SETTINGS & PUBLIC SERVICES
-- ============================================================================
CREATE POLICY "company_settings_public_read" ON public.company_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "company_settings_admin_write" ON public.company_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "service_categories_public_read" ON public.service_categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "service_categories_admin_write" ON public.service_categories
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "services_public_read" ON public.services
  FOR SELECT USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "services_admin_write" ON public.services
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "service_price_rules_read" ON public.service_price_rules
  FOR SELECT USING ((is_approved = TRUE AND show_publicly = TRUE) OR public.is_admin());

CREATE POLICY "service_price_rules_admin_write" ON public.service_price_rules
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- PUBLIC INBOUND FORMS (INSERT ONLY FOR ANON, READ/MANAGE FOR ADMIN)
-- ============================================================================
CREATE POLICY "service_requests_public_insert" ON public.service_requests
  FOR INSERT WITH CHECK (privacy_consent_accepted = TRUE AND status = 'pending');

CREATE POLICY "service_requests_admin_all" ON public.service_requests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "service_request_history_admin" ON public.service_request_history
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "contact_enquiries_public_insert" ON public.contact_enquiries
  FOR INSERT WITH CHECK (status = 'new');

CREATE POLICY "contact_enquiries_admin_all" ON public.contact_enquiries
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "recruitment_public_insert" ON public.recruitment_applications
  FOR INSERT WITH CHECK (status = 'submitted');

CREATE POLICY "recruitment_admin_all" ON public.recruitment_applications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- FAMILY ACCOUNTS & PATIENT RECORDS
-- ============================================================================
CREATE POLICY "family_accounts_select" ON public.family_accounts
  FOR SELECT USING (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "family_accounts_admin_write" ON public.family_accounts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "family_patient_rel_select" ON public.family_patient_relationships
  FOR SELECT USING (
    family_account_id = public.current_family_account_id()
    OR public.is_admin()
  );

CREATE POLICY "family_patient_rel_admin_write" ON public.family_patient_relationships
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "patients_select_scoped" ON public.patients
  FOR SELECT USING (
    public.is_admin()
    OR public.is_family_for_patient(id)
    OR public.is_assigned_staff_for_patient(id)
  );

CREATE POLICY "patients_admin_write" ON public.patients
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "emergency_contacts_select_scoped" ON public.emergency_contacts
  FOR SELECT USING (
    public.is_admin()
    OR public.is_family_for_patient(patient_id)
    OR public.is_assigned_staff_for_patient(patient_id)
  );

CREATE POLICY "emergency_contacts_admin_write" ON public.emergency_contacts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Clinical tables: restricted to admin and actively assigned professionals (family read-only on non-restricted summaries where allowed)
CREATE POLICY "medical_history_select_scoped" ON public.patient_medical_history
  FOR SELECT USING (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id));

CREATE POLICY "medical_history_admin_staff_write" ON public.patient_medical_history
  FOR ALL USING (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id))
  WITH CHECK (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id));

CREATE POLICY "assessments_scoped" ON public.patient_assessments
  FOR ALL USING (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id))
  WITH CHECK (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id));

CREATE POLICY "medications_scoped" ON public.patient_medications
  FOR ALL USING (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id))
  WITH CHECK (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id));

CREATE POLICY "procedures_scoped" ON public.patient_procedures
  FOR ALL USING (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id))
  WITH CHECK (public.is_admin() OR public.is_assigned_staff_for_patient(patient_id));

CREATE POLICY "consents_select_scoped" ON public.patient_consents
  FOR SELECT USING (public.is_admin() OR public.is_family_for_patient(patient_id));

CREATE POLICY "consents_admin_write" ON public.patient_consents
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "care_plans_select_scoped" ON public.care_plans
  FOR SELECT USING (
    public.is_admin()
    OR public.is_assigned_staff_for_patient(patient_id)
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "care_plans_admin_write" ON public.care_plans
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- STAFF PROFILES & PUBLIC PROFESSIONAL VISIBILITY
-- ============================================================================
CREATE POLICY "staff_profiles_select_scoped" ON public.staff_profiles
  FOR SELECT USING (
    public.is_admin()
    OR profile_id = auth.uid()
    OR (is_public = TRUE AND activation_status = 'activated')
    OR EXISTS (
      SELECT 1 FROM public.professional_assignments pa
      WHERE pa.staff_profile_id = staff_profiles.id
        AND pa.status = 'active'
        AND public.is_family_for_patient(pa.patient_id)
    )
  );

CREATE POLICY "staff_profiles_admin_write" ON public.staff_profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "staff_invitations_admin_only" ON public.staff_invitations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "prof_availability_scoped" ON public.professional_availability
  FOR ALL USING (public.is_admin() OR staff_profile_id = public.current_staff_id())
  WITH CHECK (public.is_admin() OR staff_profile_id = public.current_staff_id());

-- ============================================================================
-- CARE ARRANGEMENTS, ASSIGNMENTS, SHIFTS & APPOINTMENTS
-- ============================================================================
CREATE POLICY "care_arrangements_select_scoped" ON public.care_arrangements
  FOR SELECT USING (
    public.is_admin()
    OR public.is_family_for_patient(patient_id)
    OR public.is_assigned_staff_for_patient(patient_id)
  );

CREATE POLICY "care_arrangements_admin_write" ON public.care_arrangements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "assignments_select_scoped" ON public.professional_assignments
  FOR SELECT USING (
    public.is_admin()
    OR staff_profile_id = public.current_staff_id()
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "assignments_admin_write" ON public.professional_assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "assignment_history_admin" ON public.assignment_history
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "appointments_select_scoped" ON public.appointments
  FOR SELECT USING (
    public.is_admin()
    OR staff_profile_id = public.current_staff_id()
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "appointments_admin_write" ON public.appointments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "shift_templates_admin" ON public.shift_templates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "shifts_select_scoped" ON public.shifts
  FOR SELECT USING (
    public.is_admin()
    OR staff_profile_id = public.current_staff_id()
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "shifts_staff_update_own" ON public.shifts
  FOR UPDATE USING (
    public.is_admin() OR staff_profile_id = public.current_staff_id()
  )
  WITH CHECK (
    public.is_admin() OR staff_profile_id = public.current_staff_id()
  );

CREATE POLICY "shifts_admin_insert_delete" ON public.shifts
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "shifts_admin_delete" ON public.shifts
  FOR DELETE USING (public.is_admin());

CREATE POLICY "handover_records_scoped" ON public.handover_records
  FOR ALL USING (
    public.is_admin()
    OR from_staff_id = public.current_staff_id()
    OR to_staff_id = public.current_staff_id()
  )
  WITH CHECK (
    public.is_admin() OR from_staff_id = public.current_staff_id()
  );

-- ============================================================================
-- CLINICAL REPORTS & SERVICE COMPLETION SUBMISSIONS
-- ============================================================================
CREATE POLICY "clinical_reports_select_scoped" ON public.clinical_reports
  FOR SELECT USING (
    public.is_admin()
    OR author_staff_id = public.current_staff_id()
    OR (
      public.is_family_for_patient(patient_id)
      AND family_visible = TRUE
      AND status = 'reviewed'
    )
  );

CREATE POLICY "clinical_reports_staff_insert" ON public.clinical_reports
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR (
      author_staff_id = public.current_staff_id()
      AND public.is_assigned_staff_for_patient(patient_id)
    )
  );

CREATE POLICY "clinical_reports_update_scoped" ON public.clinical_reports
  FOR UPDATE USING (
    public.is_admin()
    OR (
      author_staff_id = public.current_staff_id()
      AND status IN ('draft', 'requires_followup')
    )
  );

CREATE POLICY "report_history_select_scoped" ON public.report_history
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.clinical_reports cr
      WHERE cr.id = report_history.clinical_report_id
        AND cr.author_staff_id = public.current_staff_id()
    )
  );

CREATE POLICY "report_history_insert_scoped" ON public.report_history
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.clinical_reports cr
      WHERE cr.id = report_history.clinical_report_id
        AND cr.author_staff_id = public.current_staff_id()
    )
  );

CREATE POLICY "completion_submissions_select_scoped" ON public.service_completion_submissions
  FOR SELECT USING (
    public.is_admin()
    OR staff_profile_id = public.current_staff_id()
    OR (public.is_family_for_patient(patient_id) AND status = 'approved')
  );

CREATE POLICY "completion_submissions_staff_insert" ON public.service_completion_submissions
  FOR INSERT WITH CHECK (
    public.is_admin()
    OR (staff_profile_id = public.current_staff_id() AND status = 'pending_review')
  );

CREATE POLICY "completion_submissions_admin_update" ON public.service_completion_submissions
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- FINANCIAL MANAGEMENT
-- ============================================================================
CREATE POLICY "invoices_select_scoped" ON public.invoices
  FOR SELECT USING (
    public.is_admin()
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "invoices_admin_write" ON public.invoices
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "invoice_items_select_scoped" ON public.invoice_items
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.invoices inv
      WHERE inv.id = invoice_items.invoice_id
        AND public.is_family_for_patient(inv.patient_id)
    )
  );

CREATE POLICY "invoice_items_admin_write" ON public.invoice_items
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "payments_select_scoped" ON public.payments
  FOR SELECT USING (
    public.is_admin()
    OR public.is_family_for_patient(patient_id)
  );

CREATE POLICY "payments_admin_write" ON public.payments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "receipts_select_scoped" ON public.receipts
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.invoices inv
      WHERE inv.id = receipts.invoice_id
        AND public.is_family_for_patient(inv.patient_id)
    )
  );

CREATE POLICY "receipts_admin_write" ON public.receipts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "expenses_admin_only" ON public.expenses
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "professional_payments_scoped" ON public.professional_payments
  FOR SELECT USING (public.is_admin() OR staff_profile_id = public.current_staff_id());

CREATE POLICY "professional_payments_admin_write" ON public.professional_payments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- NOTIFICATIONS, SMS LOGS, MEDIA, DOCUMENTS & AUDIT LOGS
-- ============================================================================
CREATE POLICY "notifications_own_or_admin" ON public.notifications
  FOR SELECT USING (recipient_profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE USING (recipient_profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_admin_insert" ON public.notifications
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "sms_outbox_admin_only" ON public.sms_outbox
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "sms_webhook_events_admin_only" ON public.sms_webhook_events
  FOR SELECT USING (public.is_admin());

CREATE POLICY "notification_preferences_own" ON public.notification_preferences
  FOR ALL USING (profile_id = auth.uid() OR public.is_admin())
  WITH CHECK (profile_id = auth.uid() OR public.is_admin());

CREATE POLICY "media_assets_public_or_admin" ON public.media_assets
  FOR SELECT USING (
    public.is_admin()
    OR (
      is_published = TRUE
      AND (
        involves_identifiable_patient = FALSE
        OR EXISTS (
          SELECT 1 FROM public.patient_consents pc
          WHERE pc.id = media_assets.patient_consent_id
            AND pc.is_granted = TRUE
            AND pc.revoked_at IS NULL
        )
      )
    )
  );

CREATE POLICY "media_assets_admin_write" ON public.media_assets
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "document_records_select_scoped" ON public.document_records
  FOR SELECT USING (
    public.is_admin()
    OR (
      access_scope = 'assigned_staff'
      AND patient_id IS NOT NULL
      AND public.is_assigned_staff_for_patient(patient_id)
    )
    OR (
      access_scope = 'family_authorized'
      AND patient_id IS NOT NULL
      AND public.is_family_for_patient(patient_id)
    )
  );

CREATE POLICY "document_records_admin_write" ON public.document_records
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT USING (public.is_admin());

CREATE POLICY "audit_logs_admin_insert" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_admin() OR auth.uid() IS NOT NULL);

-- ============================================================================
-- INITIAL SUPER ADMINISTRATOR SETUP STATUS & ONE-TIME ATOMIC CLAIM
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_initial_setup_status()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'db_schema_ready', TRUE,
    'has_initial_admin', EXISTS (
      SELECT 1 FROM public.profiles WHERE role IN ('super_admin', 'admin')
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_initial_setup_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_initial_setup_status() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_initial_super_admin(
  p_full_name TEXT,
  p_phone TEXT DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to complete initial administrator setup.';
  END IF;

  IF p_full_name IS NULL OR length(btrim(p_full_name)) = 0 THEN
    RAISE EXCEPTION 'Administrator full name is required.';
  END IF;

  -- Serialise concurrent first-setup attempts
  PERFORM pg_advisory_xact_lock(hashtext('elis_mccorniel_initial_admin'));

  IF EXISTS (SELECT 1 FROM public.profiles WHERE role IN ('super_admin', 'admin')) THEN
    RAISE EXCEPTION 'An administrator account already exists. Initial setup is locked.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  INSERT INTO public.profiles (id, email, phone, full_name, role, account_status)
  VALUES (
    v_uid,
    lower(btrim(v_email)),
    NULLIF(btrim(COALESCE(p_phone, '')), ''),
    btrim(p_full_name),
    'super_admin',
    'active'
  )
  RETURNING * INTO v_profile;

  INSERT INTO public.audit_logs (
    actor_profile_id,
    actor_role,
    action,
    entity_type,
    entity_id,
    details
  )
  VALUES (
    v_uid,
    'super_admin',
    'initial_super_admin_provisioned',
    'profiles',
    v_uid,
    jsonb_build_object('email', lower(btrim(v_email)))
  );

  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_super_admin(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_initial_super_admin(TEXT, TEXT) TO authenticated;

