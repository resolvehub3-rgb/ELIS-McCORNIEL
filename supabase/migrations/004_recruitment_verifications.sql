-- ============================================================================
-- ELIS-McCORNIEL CONSULT LTD — Migration 004: Recruitment Document Verifications
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.recruitment_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.recruitment_applications(id) ON DELETE CASCADE,
  verification_reference TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  verification_form_path TEXT,
  verification_form_name TEXT,
  approval_note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  finger_label TEXT,
  full_name_confirmed TEXT,
  declaration_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  fingerprint_digest TEXT,
  fingerprint_data_url TEXT,
  verified_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recruitment_verifications_application_id
  ON public.recruitment_verifications (application_id);

CREATE INDEX IF NOT EXISTS idx_recruitment_verifications_token_hash
  ON public.recruitment_verifications (token_hash);

ALTER TABLE public.recruitment_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_verifications_admin_all" ON public.recruitment_verifications;
CREATE POLICY "recruitment_verifications_admin_all" ON public.recruitment_verifications
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.recruitment_verifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;
