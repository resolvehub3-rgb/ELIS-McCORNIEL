-- ============================================================================
-- ELIS-McCORNIEL CONSULT LTD — Migration 003: Supabase Storage Buckets & Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('media-public', 'media-public', TRUE, 104857600, ARRAY['video/mp4', 'video/webm', 'image/jpeg', 'image/png', 'image/webp']),
  ('company-assets', 'company-assets', TRUE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/svg+xml', 'image/webp']),
  ('staff-photos', 'staff-photos', TRUE, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('patient-documents', 'patient-documents', FALSE, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('agreements', 'agreements', FALSE, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('recruitment-documents', 'recruitment-documents', FALSE, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
ON CONFLICT (id) DO NOTHING;

-- Public read access for published media, company assets, and public staff photos
CREATE POLICY "storage_public_read" ON storage.objects
  FOR SELECT USING (bucket_id IN ('media-public', 'company-assets', 'staff-photos'));

-- Admin write/delete across all buckets
CREATE POLICY "storage_admin_all" ON storage.objects
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Public recruitment applicants may upload supporting documents to recruitment-documents
CREATE POLICY "storage_recruitment_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'recruitment-documents');

-- Scoped private reads for authenticated family/staff on patient-documents and agreements
CREATE POLICY "storage_patient_docs_scoped_read" ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('patient-documents', 'agreements')
    AND (
      public.is_admin()
      OR EXISTS (
        SELECT 1 FROM public.document_records dr
        WHERE dr.storage_path = name
          AND (
            (dr.access_scope = 'assigned_staff' AND dr.patient_id IS NOT NULL AND public.is_assigned_staff_for_patient(dr.patient_id))
            OR (dr.access_scope = 'family_authorized' AND dr.patient_id IS NOT NULL AND public.is_family_for_patient(dr.patient_id))
          )
      )
    )
  );
