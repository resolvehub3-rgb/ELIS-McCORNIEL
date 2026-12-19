-- ============================================================================
-- ELIS-McCORNIEL CONSULT LTD — Migration 005: Service Request Terms & Conditions
-- ============================================================================

ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS terms_and_conditions JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'service_requests_terms_is_object'
      AND conrelid = 'public.service_requests'::regclass
  ) THEN
    ALTER TABLE public.service_requests
      ADD CONSTRAINT service_requests_terms_is_object
      CHECK (terms_and_conditions IS NULL OR jsonb_typeof(terms_and_conditions) = 'object');
  END IF;
END $$;

COMMENT ON COLUMN public.service_requests.terms_and_conditions IS
  'Structured Terms & Conditions selected on /request-care: shift_required, working_days, hospital_care_shift, preferred_gender, feeding_arrangement, labels, and daily feeding cash allowance (GHS).';
