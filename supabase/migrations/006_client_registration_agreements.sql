-- ============================================================================
-- ELIS-McCORNIEL CONSULT LTD — Migration 006: Client Registration & Agreements
-- Family Portal activation invites & MOU agreement with thumbprint verification
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.family_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES public.patients(id) ON DELETE SET NULL,
  token_hash TEXT NOT NULL UNIQUE,
  requester_name TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  requester_email TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_invitations_token_hash
  ON public.family_invitations (token_hash);

CREATE INDEX IF NOT EXISTS idx_family_invitations_service_request_id
  ON public.family_invitations (service_request_id);

ALTER TABLE public.family_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "family_invitations_admin_all" ON public.family_invitations;
CREATE POLICY "family_invitations_admin_all" ON public.family_invitations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE IF NOT EXISTS public.client_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_reference TEXT NOT NULL UNIQUE,
  service_request_id UUID REFERENCES public.service_requests(id) ON DELETE SET NULL,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  family_account_id UUID REFERENCES public.family_accounts(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending_signature' CHECK (status IN ('pending_signature', 'verified_signed')),
  agreement_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  finger_label TEXT,
  fingerprint_data_url TEXT,
  fingerprint_digest TEXT,
  fingerprint_metrics JSONB,
  signed_by_name TEXT,
  signed_at TIMESTAMPTZ,
  whatsapp_report_sent_at TIMESTAMPTZ,
  owner_sms_dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_agreements_patient_id
  ON public.client_agreements (patient_id);

CREATE INDEX IF NOT EXISTS idx_client_agreements_service_request_id
  ON public.client_agreements (service_request_id);

CREATE INDEX IF NOT EXISTS idx_client_agreements_family_account_id
  ON public.client_agreements (family_account_id);

ALTER TABLE public.client_agreements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "client_agreements_admin_all" ON public.client_agreements;
CREATE POLICY "client_agreements_admin_all" ON public.client_agreements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "client_agreements_family_select" ON public.client_agreements;
CREATE POLICY "client_agreements_family_select" ON public.client_agreements
  FOR SELECT USING (
    family_account_id IN (
      SELECT id FROM public.family_accounts WHERE profile_id = auth.uid()
    )
    OR patient_id IN (
      SELECT fpr.patient_id
      FROM public.family_patient_relationships fpr
      JOIN public.family_accounts fa ON fa.id = fpr.family_account_id
      WHERE fa.profile_id = auth.uid()
    )
  );

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.family_invitations;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.client_agreements;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;
