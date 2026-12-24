import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileBadge2,
  FileText,
  FileUp,
  Fingerprint,
  Globe,
  IdCard,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { AdminEmptyState, AdminSurfaceCard } from '../../../components/AdminCardPrimitives';
import { AdminDeleteButton } from '../../../components/AdminDeleteButton';
import { authorizedFetch, supabase } from '../../../lib/supabase';
import { PUBLIC_CACHE_KEYS, invalidatePublicCache } from '../../../lib/publicDataCache';
import { useAuth } from '../../../hooks/useAuth';
import type { CompanySettings, MediaAsset, Patient, StaffProfile } from '../../../types/database';
import { formatGhanaDateTime } from '../../../utils/healthcare';
import {
  VERIFICATION_FORM_ACCEPT,
  buildVerificationFormStoragePath,
  formatFileSize,
  getFilenameFromStoragePath,
  parseRecruitmentDocuments,
  validateVerificationFormFile,
} from '../../../utils/recruitmentDocs';
import { downloadVerifiedDocumentsPdf } from '../../../utils/verifiedDocPdf';
import { DownloadNursePacketButton } from '../../../components/NurseOnboardingPacket';
import { DownloadCollaboratingMouButton } from '../../../components/CollaboratingProfessionalMouForm';
import { getOnboardingDocsForProfession } from '../../../utils/nurseOnboardingDocs';

interface RecruitmentAppRow {
  id: string;
  application_reference: string;
  applicant_name: string;
  phone: string;
  email: string | null;
  profession: string;
  qualifications: string;
  experience_summary: string;
  supporting_document_path: string | null;
  status: string;
  decision_reason: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

interface MediaModuleProps {
  mediaAssets: MediaAsset[];
  staff: StaffProfile[];
  patients: Patient[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const MediaManagementModule: React.FC<MediaModuleProps> = ({
  mediaAssets,
  staff,
  patients,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<'staff_introduction' | 'service_demonstration'>('service_demonstration');
  const [category, setCategory] = useState('Nursing Services');
  const [staffId, setStaffId] = useState('');
  const [involvesPatient, setInvolvesPatient] = useState(false);
  const [consentPatientId, setConsentPatientId] = useState('');
  const [consentSigner, setConsentSigner] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !videoFile) {
      onNotify('Please select a video file to upload.', 'err');
      return;
    }

    if (involvesPatient && (!consentPatientId || !consentSigner.trim())) {
      onNotify('Patient media requires documented patient consent before upload.', 'err');
      return;
    }

    setUploading(true);
    try {
      const videoPath = `videos/${Date.now()}_${videoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: vErr } = await supabase.storage.from('media-public').upload(videoPath, videoFile);
      if (vErr) throw new Error(vErr.message);
      const { data: vUrl } = supabase.storage.from('media-public').getPublicUrl(videoPath);

      let thumbPath: string | null = null;
      let thumbUrl: string | null = null;
      if (thumbFile) {
        thumbPath = `thumbnails/${Date.now()}_${thumbFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error: tErr } = await supabase.storage.from('media-public').upload(thumbPath, thumbFile);
        if (!tErr) {
          thumbUrl = supabase.storage.from('media-public').getPublicUrl(thumbPath).data.publicUrl;
        }
      }

      let consentId: string | null = null;
      if (involvesPatient && consentPatientId) {
        const { data: consentRow } = await supabase
          .from('patient_consents')
          .insert({
            patient_id: consentPatientId,
            consent_type: 'media_publication',
            consented_by_name: consentSigner.trim(),
            relationship_to_patient: 'Patient / Authorised Representative',
            is_granted: true,
            recorded_by: profile?.id || null,
          })
          .select()
          .single();
        consentId = consentRow?.id || null;
      }

      const selectedStaff = staff.find((s) => s.id === staffId);

      const { error: dbErr } = await supabase.from('media_assets').insert({
        title: title.trim(),
        description: description.trim() || null,
        media_type: mediaType,
        category,
        staff_profile_id: staffId || null,
        staff_name_display: selectedStaff?.full_name || null,
        staff_title_display: selectedStaff ? selectedStaff.profession : null,
        video_storage_path: videoPath,
        video_url: vUrl.publicUrl,
        thumbnail_storage_path: thumbPath,
        thumbnail_url: thumbUrl,
        involves_identifiable_patient: involvesPatient,
        patient_consent_id: consentId,
        is_published: false,
        uploaded_by: profile?.id || null,
      });

      if (dbErr) throw new Error(dbErr.message);

      setTitle('');
      setDescription('');
      setVideoFile(null);
      setThumbFile(null);
      setInvolvesPatient(false);
      onNotify('Media uploaded to storage as draft. Publish when ready.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Media upload error', 'err');
    } finally {
      setUploading(false);
    }
  };

  const togglePublish = async (item: MediaAsset) => {
    if (!supabase) return;
    await supabase
      .from('media_assets')
      .update({ is_published: !item.is_published })
      .eq('id', item.id);
    onNotify(item.is_published ? 'Media unpublished.' : 'Media published to public gallery.');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <AdminSurfaceCard
        title="Upload Staff Introduction or Care Demonstration Video"
        subtitle="Publish real team introductions or non-identifiable demonstrations to the public website"
        icon={Video}
      >
        <form onSubmit={handleUploadMedia} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Video Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as 'staff_introduction' | 'service_demonstration')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="staff_introduction">Staff Introduction</option>
            <option value="service_demonstration">Service Demonstration</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          >
            {[
              'Staff Introduction',
              'Patient Care',
              'Nursing Services',
              'Doctor Consultation',
              'Physiotherapy',
              'Dietician Services',
              'Company Activities',
              'Other Healthcare Services',
            ].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="">Associated Staff (Optional)</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.profession})
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs cursor-pointer">
            <FileUp className="h-4 w-4 text-[#079D8B]" />
            <span>{videoFile ? videoFile.name : 'Select Video (MP4/WebM) *'}</span>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs cursor-pointer">
            <FileUp className="h-4 w-4 text-[#092E69]" />
            <span>{thumbFile ? thumbFile.name : 'Thumbnail Image (Optional)'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>
        </div>

        <textarea
          rows={2}
          placeholder="Video description..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />

        <div className="rounded-lg bg-[#F3F7FA] p-3 space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#092E69] cursor-pointer">
            <input
              type="checkbox"
              checked={involvesPatient}
              onChange={(e) => setInvolvesPatient(e.target.checked)}
            />
            This media involves an identifiable patient (requires documented consent)
          </label>
          {involvesPatient && (
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                required
                value={consentPatientId}
                onChange={(e) => setConsentPatientId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Select Patient *</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Name of Consenting Patient / Representative *"
                value={consentSigner}
                onChange={(e) => setConsentSigner(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="rounded-lg bg-[#079D8B] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          {uploading ? 'Uploading to Supabase Storage...' : 'Upload Media'}
        </button>
      </form>
      </AdminSurfaceCard>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mediaAssets.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <AdminSurfaceCard>
              <AdminEmptyState
                icon={Video}
                title="No media videos uploaded yet"
                description="Upload staff introductions or care service demonstrations above to curate the public gallery."
              />
            </AdminSurfaceCard>
          </div>
        ) : (
          mediaAssets.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#079D8B]">{item.category}</span>
                <span className="font-semibold text-[#092E69]">
                  {item.is_published ? 'Published' : 'Unpublished'}
                </span>
              </div>
              <h3 className="text-sm font-bold text-[#092E69]">{item.title}</h3>
              {item.video_url && (
                <video src={item.video_url} controls preload="metadata" className="w-full rounded-xl aspect-video bg-black" />
              )}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void togglePublish(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] cursor-pointer"
                >
                  {item.is_published ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                  {item.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <AdminDeleteButton
                  entity="media_assets"
                  recordId={item.id}
                  recordLabel={item.title}
                  onDeleted={() => {
                    invalidatePublicCache(PUBLIC_CACHE_KEYS.publishedMedia);
                    onRefresh();
                  }}
                  onNotify={onNotify}
                />
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};

interface RecruitmentAdminProps {
  applications: RecruitmentAppRow[];
  companySettings?: CompanySettings | null;
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

interface ApprovalDispatchResult {
  applicationId: string;
  applicationReference: string;
  applicantName: string;
  phone: string;
  verificationReference: string;
  verificationLink: string;
  expiresAt: string;
  smsStatus: string;
  smsDetail?: string | null;
}

export const RecruitmentAdminModule: React.FC<RecruitmentAdminProps> = ({
  applications,
  companySettings,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [rejectApp, setRejectApp] = useState<RecruitmentAppRow | null>(null);
  const [reason, setReason] = useState('');
  const [signedLinks, setSignedLinks] = useState<Record<string, string>>({});
  const [loadingLinkKey, setLoadingLinkKey] = useState<string | null>(null);

  // Approval & verification form upload modal state
  const [approveApp, setApproveApp] = useState<RecruitmentAppRow | null>(null);
  const [verificationFile, setVerificationFile] = useState<File | null>(null);
  const [verificationFileError, setVerificationFileError] = useState<string | null>(null);
  const [approvalNote, setApprovalNote] = useState('');
  const [approving, setApproving] = useState(false);
  const [approvalResult, setApprovalResult] = useState<ApprovalDispatchResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const openApproveModal = (app: RecruitmentAppRow) => {
    const parsed = parseRecruitmentDocuments(app.supporting_document_path);
    setApproveApp(app);
    setVerificationFile(null);
    setVerificationFileError(null);
    setApprovalNote(parsed.verification?.approval_note || '');
  };

  const closeApproveModal = () => {
    if (approving) return;
    setApproveApp(null);
    setVerificationFile(null);
    setVerificationFileError(null);
    setApprovalNote('');
  };

  const handleSelectVerificationForm = (file: File | null) => {
    setVerificationFileError(null);
    if (!file) {
      setVerificationFile(null);
      return;
    }
    const validation = validateVerificationFormFile(file);
    if (!validation.ok) {
      setVerificationFile(null);
      setVerificationFileError(validation.error);
      return;
    }
    setVerificationFile(file);
  };

  const handleApproveAndSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveApp) return;

    const isNurseApp = approveApp.profession === 'nurse';
    const existingMeta = parseRecruitmentDocuments(approveApp.supporting_document_path).verification;
    const hasExistingForm = Boolean(existingMeta?.verification_form_path);

    if (!isNurseApp && !verificationFile && !hasExistingForm) {
      setVerificationFileError(
        'Please upload the verification form (PDF, Word, JPG, or PNG) for the applicant to review and verify.'
      );
      return;
    }

    setApproving(true);
    setVerificationFileError(null);
    try {
      if (isNurseApp) {
        const res = await authorizedFetch('/api/admin/recruitment/approve', {
          method: 'POST',
          body: JSON.stringify({
            application_id: approveApp.id,
            approval_mode: 'nurse_approval_only',
            approval_note: approvalNote.trim() || undefined,
          }),
        });
        const data = (await res.json()) as {
          error?: string;
          approval_mode?: string;
          sms?: { status?: string; error?: string; message?: string };
        };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to approve nurse application.');
        }

        const smsStatus = data.sms?.status || 'unknown';
        if (smsStatus === 'failed') {
          onNotify(
            `Nurse application ${approveApp.application_reference} approved, but approval SMS failed (${data.sms?.error || 'check SasuSync settings'}).`,
            'err'
          );
        } else {
          onNotify(
            `Nurse ${approveApp.applicant_name} approved. Approval SMS status: ${smsStatus} (no portal access link sent).`
          );
        }

        setApproveApp(null);
        setVerificationFile(null);
        setApprovalNote('');
        onRefresh();
        return;
      }

      let uploadedPath: string | null = existingMeta?.verification_form_path || null;
      let uploadedName: string | null = existingMeta?.verification_form_name || null;

      if (verificationFile) {
        if (!supabase) {
          throw new Error('Supabase storage is not configured.');
        }
        const validation = validateVerificationFormFile(verificationFile);
        if (!validation.ok) {
          setVerificationFileError(validation.error);
          setApproving(false);
          return;
        }
        const storagePath = buildVerificationFormStoragePath(approveApp.id, verificationFile.name);
        const { error: uploadErr } = await supabase.storage
          .from('recruitment-documents')
          .upload(storagePath, verificationFile, {
            contentType: validation.contentType,
            upsert: false,
          });
        if (uploadErr) {
          throw new Error(`Verification form upload failed: ${uploadErr.message}`);
        }
        uploadedPath = storagePath;
        uploadedName = verificationFile.name;
      }

      const res = await authorizedFetch('/api/admin/recruitment/approve', {
        method: 'POST',
        body: JSON.stringify({
          application_id: approveApp.id,
          approval_mode: 'verification_link',
          verification_form_path: uploadedPath,
          verification_form_name: uploadedName,
          approval_note: approvalNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        verification_reference?: string;
        verification_link?: string;
        expires_at?: string;
        sms?: { status?: string; error?: string; message?: string };
      };

      if (!res.ok || !data.verification_link) {
        throw new Error(data.error || 'Failed to approve application and generate verification link.');
      }

      const smsStatus = data.sms?.status || 'unknown';
      setApprovalResult({
        applicationId: approveApp.id,
        applicationReference: approveApp.application_reference,
        applicantName: approveApp.applicant_name,
        phone: approveApp.phone,
        verificationReference: data.verification_reference || '',
        verificationLink: data.verification_link,
        expiresAt: data.expires_at || '',
        smsStatus,
        smsDetail: data.sms?.error || data.sms?.message || null,
      });
      setCopiedLink(false);

      if (smsStatus === 'failed') {
        onNotify(
          `Application approved, but SMS delivery failed (${data.sms?.error || 'check SasuSync settings'}). You can copy and share the verification link below.`,
          'err'
        );
      } else {
        onNotify(
          `Application ${approveApp.application_reference} approved and SMS verification link status: ${smsStatus}.`
        );
      }

      setApproveApp(null);
      setVerificationFile(null);
      setApprovalNote('');
      onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to approve application.';
      setVerificationFileError(msg);
      onNotify(msg, 'err');
    } finally {
      setApproving(false);
    }
  };

  const handleCopyVerificationLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      onNotify('Verification link copied to clipboard.');
    } catch {
      onNotify('Unable to copy automatically. Please select and copy the link text.', 'err');
    }
  };

  const handleDownloadVerifiedPdf = async (app: RecruitmentAppRow) => {
    const parsedDocs = parseRecruitmentDocuments(app.supporting_document_path);
    const v = parsedDocs.verification;
    if (!v || v.status !== 'verified' || !v.verified_at || !v.fingerprint_digest) {
      onNotify('Applicant has not completed fingerprint verification yet.', 'err');
      return;
    }

    setDownloadingPdfId(app.id);
    try {
      await downloadVerifiedDocumentsPdf({
        applicationReference: app.application_reference,
        verificationReference: v.verification_reference || `EMC-VER-${app.application_reference}`,
        applicantName: app.applicant_name,
        profession: app.profession,
        phone: app.phone,
        email: app.email,
        qualifications: app.qualifications,
        approvedAt: v.approved_at || app.reviewed_at || null,
        verifiedAt: v.verified_at,
        fingerLabel: v.finger_label || 'Right Thumb',
        fullNameConfirmed: v.full_name_confirmed || app.applicant_name,
        fingerprintDigest: v.fingerprint_digest,
        fingerprintDataUrl: v.fingerprint_data_url || null,
        verificationFormName: v.verification_form_name || null,
        verificationFormPath: v.verification_form_path || null,
        approvalNote: v.approval_note || app.decision_reason || null,
        submittedDocuments: {
          cvPath: parsedDocs.cv || null,
          licencePath: parsedDocs.licence || null,
          passportPath: parsedDocs.passport || null,
          legacyPath: parsedDocs.legacy || null,
        },
        companyName: companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD',
        managerName: companySettings?.manager_name || 'Francis Elikem Kosi Mawusi',
      });
      onNotify(`Verified PDF certificate downloaded for ${app.applicant_name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate verified PDF.', 'err');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const prepareSignedLink = async (cacheKey: string, storagePath: string) => {
    if (!supabase) {
      onNotify('Supabase storage is not configured.', 'err');
      return;
    }
    setLoadingLinkKey(cacheKey);
    const { data, error } = await supabase.storage
      .from('recruitment-documents')
      .createSignedUrl(storagePath, 300);
    setLoadingLinkKey(null);
    if (error || !data?.signedUrl) {
      onNotify(error?.message || 'Unable to generate document access link.', 'err');
      return;
    }
    setSignedLinks((prev) => ({ ...prev, [cacheKey]: data.signedUrl }));
  };

  const updateDecision = async (app: RecruitmentAppRow, status: 'rejected', note?: string) => {
    if (!supabase) return;
    await supabase
      .from('recruitment_applications')
      .update({
        status,
        decision_reason: note || null,
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', app.id);

    await authorizedFetch('/api/admin/notifications/dispatch', {
      method: 'POST',
      body: JSON.stringify({
        event_name: `recruitment_${status}`,
        recipient_type: 'applicant',
        recipient_reference: app.id,
        phone_number: app.phone,
        message_category: 'recruitment',
        message_content: `ELIS-McCORNIEL CONSULT LTD: Your recruitment application (${app.application_reference}) status has been updated to ${status}.`,
        idempotency_key: `rec_${app.id}_${status}`,
      }),
    });

    onNotify(`Application ${app.application_reference} updated to ${status}.`);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {approvalResult && (
        <div
          role="status"
          className={`rounded-2xl border p-5 space-y-3 shadow-sm ${
            approvalResult.smsStatus === 'failed'
              ? 'border-amber-300 bg-amber-50'
              : 'border-[#079D8B]/40 bg-[#F2FBF9]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5">
              <p className="flex items-center gap-2 text-sm font-bold text-[#092E69]">
                <CheckCircle2 className="h-4 w-4 text-[#079D8B]" />
                <span>
                  Approved: {approvalResult.applicantName} ({approvalResult.applicationReference})
                </span>
              </p>
              <p className="text-xs text-slate-700">
                Verification Ref: <strong className="font-mono">{approvalResult.verificationReference}</strong>
                {' · '}SMS to {approvalResult.phone}:{' '}
                <strong className="uppercase">{approvalResult.smsStatus.replace(/_/g, ' ')}</strong>
                {approvalResult.smsDetail ? ` (${approvalResult.smsDetail})` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setApprovalResult(null)}
              className="rounded-md p-1 text-slate-500 hover:bg-white/80 hover:text-[#092E69] cursor-pointer"
              aria-label="Dismiss approval summary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              readOnly
              value={approvalResult.verificationLink}
              aria-label="Verification link"
              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-[#092E69]"
            />
            <button
              type="button"
              onClick={() => void handleCopyVerificationLink(approvalResult.verificationLink)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#092E69] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
            >
              {copiedLink ? <ClipboardCheck className="h-3.5 w-3.5 text-[#F3DB16]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>
          {approvalResult.expiresAt && (
            <p className="text-[11px] text-slate-600">
              Link expires {formatGhanaDateTime(approvalResult.expiresAt)} (Africa/Accra). For security, this token is hashed in the database and only displayed here immediately after approval.
            </p>
          )}
        </div>
      )}

      {applications.length === 0 ? (
        <AdminSurfaceCard>
          <AdminEmptyState
            icon={Briefcase}
            title="No recruitment applications received yet"
            description="Healthcare professional applications submitted from the public Careers portal appear here for vetting."
          />
        </AdminSurfaceCard>
      ) : (
        applications.map((app) => {
          const parsedDocs = parseRecruitmentDocuments(app.supporting_document_path);
          const verification = parsedDocs.verification;
          const nursePacket = parsedDocs.nurse_packet;
          const isNurseApp = app.profession === 'nurse';
          const isNursePacketSigned = nursePacket?.status === 'signed';
          const isApproved = app.status === 'accepted' || app.status === 'verified';
          const isVerified = verification?.status === 'verified';

          const docItems: Array<{ key: string; label: string; path: string; Icon: React.ComponentType<{ className?: string }> }> = [];
          if (parsedDocs.cv) docItems.push({ key: `${app.id}:cv`, label: 'CV (Word / PDF)', path: parsedDocs.cv, Icon: FileText });
          if (parsedDocs.licence) docItems.push({ key: `${app.id}:licence`, label: 'Licence (PDF)', path: parsedDocs.licence, Icon: FileBadge2 });
          if (parsedDocs.passport) docItems.push({ key: `${app.id}:passport`, label: 'Passport', path: parsedDocs.passport, Icon: IdCard });
          if (parsedDocs.legacy) docItems.push({ key: `${app.id}:legacy`, label: 'Supporting Document', path: parsedDocs.legacy, Icon: FileText });
          if (verification?.verification_form_path) {
            docItems.push({
              key: `${app.id}:verification_form`,
              label: verification.verification_form_name
                ? `Verification Form (${verification.verification_form_name})`
                : 'Verification Form',
              path: verification.verification_form_path,
              Icon: ShieldCheck,
            });
          }

          return (
            <article
              key={app.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-[#092E69]">
                  {app.application_reference} · {app.applicant_name} ({app.profession})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {isNursePacketSigned ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                      <Fingerprint className="h-3.5 w-3.5" />
                      {nursePacket?.packet_type === 'collaborating_mou' || nursePacket?.collaborating_mou
                        ? 'Collaborating MoU Signed'
                        : isNurseApp
                          ? 'Nursing Packet Signed'
                          : 'Compliance Packet Signed'}
                    </span>
                  ) : isNurseApp ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      <FileText className="h-3.5 w-3.5" />
                      Awaiting Nurse Sign-Off
                    </span>
                  ) : isVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                      <Fingerprint className="h-3.5 w-3.5" />
                      Fingerprint Verified
                    </span>
                  ) : isApproved ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      <Fingerprint className="h-3.5 w-3.5" />
                      Awaiting Fingerprint
                    </span>
                  ) : null}
                  <span className="font-semibold text-[#079D8B] uppercase">{app.status}</span>
                </div>
              </div>

              <p className="text-xs text-slate-600">
                Phone: {app.phone} · Email: {app.email || '—'} · Qualifications: {app.qualifications}
              </p>
              <p className="text-xs leading-relaxed text-slate-700">{app.experience_summary}</p>

              {isNursePacketSigned && nursePacket && (
                <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4 flex flex-col sm:flex-row gap-4 items-start">
                  {nursePacket.fingerprint_data_url && (
                    <div className="shrink-0 overflow-hidden rounded-lg border border-[#079D8B]/50 bg-white p-1">
                      <img
                        src={nursePacket.fingerprint_data_url}
                        alt={`Thumbprint for ${app.applicant_name}`}
                        className="h-24 w-20 object-contain"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5 text-xs text-slate-700 min-w-0 flex-1">
                    {nursePacket.collaborating_mou ? (
                      <>
                        <p className="font-bold text-[#092E69]">
                          Collaborating Healthcare Professional MoU · {nursePacket.packet_reference}
                        </p>
                        <p>
                          Effective Date: <strong>{nursePacket.collaborating_mou.effective_date}</strong> ·
                          Category: <strong>{nursePacket.collaborating_mou.professional_category}</strong> ·
                          Finger: <strong>{nursePacket.collaborating_mou.finger_label}</strong>
                        </p>
                        <p>
                          Reg No: <strong>{nursePacket.collaborating_mou.professional_registration_number}</strong>{' '}
                          ({nursePacket.collaborating_mou.professional_registration_body})
                        </p>
                        {nursePacket.collaborating_mou.witness_full_name && (
                          <p>
                            Witness: <strong>{nursePacket.collaborating_mou.witness_full_name}</strong>
                            {nursePacket.collaborating_mou.witness_address_contact
                              ? ` · ${nursePacket.collaborating_mou.witness_address_contact}`
                              : ''}
                            {nursePacket.collaborating_mou.witness_date
                              ? ` · ${nursePacket.collaborating_mou.witness_date}`
                              : ''}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-[#092E69]">
                          {isNurseApp
                            ? `Nursing Department Compliance Packet · ${nursePacket.packet_reference}`
                            : `Staff Compliance Packet · ${nursePacket.packet_reference}`}
                        </p>
                        <p>
                          Signed on {nursePacket.signed_at ? formatGhanaDateTime(nursePacket.signed_at) : '—'}{' '}
                          · Finger: <strong>{nursePacket.finger_label || 'Recorded'}</strong> · Confirmed Name:{' '}
                          <strong>{nursePacket.full_name_confirmed || app.applicant_name}</strong>
                        </p>
                        {(nursePacket.nmc_pin || nursePacket.ghana_card_number) && (
                          <p>
                            {nursePacket.nmc_pin
                              ? `${isNurseApp ? 'NMC PIN' : 'Licence PIN'}: ${nursePacket.nmc_pin}`
                              : ''}
                            {nursePacket.nmc_pin && nursePacket.ghana_card_number ? ' · ' : ''}
                            {nursePacket.ghana_card_number ? `Ghana Card: ${nursePacket.ghana_card_number}` : ''}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {getOnboardingDocsForProfession(app.profession).map((doc) => (
                            <a
                              key={doc.key}
                              href={doc.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[#079D8B]/40 bg-white px-2 py-1 text-[11px] font-semibold text-[#057D6E] hover:bg-emerald-50"
                            >
                              <Check className="h-3 w-3" />
                              <span>{doc.shortTitle}</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                        </div>
                      </>
                    )}
                    {nursePacket.fingerprint_digest && (
                      <p className="font-mono text-[10px] text-slate-500 break-all pt-1">
                        SHA-256: {nursePacket.fingerprint_digest}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {isVerified && verification?.verified_at && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 space-y-1">
                  <p className="font-semibold">
                    Verified on {formatGhanaDateTime(verification.verified_at)} · Finger:{' '}
                    {verification.finger_label || 'Recorded'} · Confirmed Name:{' '}
                    {verification.full_name_confirmed || app.applicant_name}
                  </p>
                  {verification.fingerprint_digest && (
                    <p className="font-mono text-[11px] text-emerald-800 break-all">
                      SHA-256: {verification.fingerprint_digest}
                    </p>
                  )}
                </div>
              )}

              {docItems.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {docItems.map(({ key, label, path, Icon }) => {
                    const signedUrl = signedLinks[key];
                    const isBusy = loadingLinkKey === key;
                    const fileName = getFilenameFromStoragePath(path);
                    return signedUrl ? (
                      <a
                        key={key}
                        href={signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#079D8B]/50 bg-[#F2FBF9] px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:bg-[#EAF1FA] transition-colors"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#079D8B]" />
                        <span>Open {label}</span>
                        <ExternalLink className="h-3 w-3 text-[#079D8B]" />
                      </a>
                    ) : (
                      <button
                        key={key}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void prepareSignedLink(key, path)}
                        title={fileName}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F3F7FA] px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:border-[#079D8B]/60 hover:bg-[#EAF1FA] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#079D8B]" />
                        ) : (
                          <Icon className="h-3.5 w-3.5 text-[#079D8B]" />
                        )}
                        <span>{label}: {fileName}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {app.status !== 'rejected' && (
                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  {isNursePacketSigned && nursePacket &&
                    (nursePacket.collaborating_mou ? (
                      <DownloadCollaboratingMouButton
                        applicationReference={app.application_reference}
                        packetReference={nursePacket.packet_reference || undefined}
                        phone={app.phone}
                        email={app.email}
                        qualifications={app.qualifications}
                        mou={nursePacket.collaborating_mou}
                        companyName={companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD'}
                        managerName={companySettings?.manager_name || 'Francis Elikem Kosi Mawusi'}
                      />
                    ) : (
                      <DownloadNursePacketButton
                        applicationReference={app.application_reference}
                        applicantName={app.applicant_name}
                        phone={app.phone}
                        email={app.email}
                        profession={app.profession}
                        qualifications={app.qualifications}
                        packet={nursePacket}
                        companyName={companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD'}
                        managerName={companySettings?.manager_name || 'Francis Elikem Kosi Mawusi'}
                      />
                    ))}
                  {!isApproved ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openApproveModal(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{isNurseApp ? 'Approve Nurse & Send SMS' : 'Approve & Send SMS Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectApp(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {isVerified && (
                        <button
                          type="button"
                          disabled={downloadingPdfId === app.id}
                          onClick={() => void handleDownloadVerifiedPdf(app)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {downloadingPdfId === app.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5 text-[#F3DB16]" />
                          )}
                          <span>Download Verified PDF</span>
                        </button>
                      )}
                      {!isNurseApp && (
                        <button
                          type="button"
                          onClick={() => openApproveModal(app)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#079D8B]/60 bg-white px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-[#F2FBF9] transition-colors cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5 text-[#079D8B]" />
                          <span>Update Form &amp; Resend SMS</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <AdminDeleteButton
                  entity="recruitment_applications"
                  recordId={app.id}
                  recordLabel={`${app.applicant_name} (${app.application_reference})`}
                  warningText="This permanently deletes this recruitment application and removes its uploaded CV, licence, passport photo, and signed onboarding documents."
                  variant="button"
                  buttonLabel="Delete Application"
                  onDeleted={() => onRefresh()}
                  onNotify={onNotify}
                />
              </div>
            </article>
          );
        })
      )}

      {approveApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-rec-title"
        >
          <form
            onSubmit={handleApproveAndSendSms}
            className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="approve-rec-title" className="text-base font-bold text-[#092E69]">
                  {approveApp.profession === 'nurse'
                    ? 'Approve Nurse Application (Approval SMS Only)'
                    : 'Approve & Send Verification SMS Link'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  {approveApp.applicant_name} ({approveApp.application_reference}) · SMS to{' '}
                  <strong>{approveApp.phone}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={approving}
                onClick={closeApproveModal}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close approval modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {approveApp.profession === 'nurse' ? (
              <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4 space-y-2 text-xs text-slate-700">
                <p className="font-bold text-[#092E69]">No Portal Access Link Sent</p>
                <p className="leading-relaxed">
                  Approving this nursing application will send an{' '}
                  <strong>approval confirmation SMS</strong> to{' '}
                  <strong>{approveApp.phone}</strong> letting them know their recruitment
                  application has been approved and management will contact them with next steps.
                  Portal access will not be granted yet.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="admin-verification-form-input"
                  className="block text-xs font-semibold text-[#092E69]"
                >
                  Verification Form to Display to Applicant *
                </label>
                <label
                  htmlFor="admin-verification-form-input"
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#079D8B]/50 bg-[#F2FBF9]/70 px-4 py-5 text-center cursor-pointer hover:bg-[#EAF8F5] transition-colors"
                >
                  <Upload className="h-5 w-5 text-[#079D8B]" />
                  {verificationFile ? (
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#092E69]">{verificationFile.name}</p>
                      <p className="text-[11px] text-slate-600">
                        {formatFileSize(verificationFile.size)} · Ready to upload on approval
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-[#092E69]">
                        {parseRecruitmentDocuments(approveApp.supporting_document_path).verification
                          ?.verification_form_path
                          ? 'Choose a new file to replace existing verification form'
                          : 'Click to upload verification form'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        PDF, Word (.doc, .docx), JPG, or PNG · Max 20 MB
                      </p>
                    </div>
                  )}
                  <input
                    id="admin-verification-form-input"
                    type="file"
                    accept={VERIFICATION_FORM_ACCEPT}
                    disabled={approving}
                    onChange={(e) => handleSelectVerificationForm(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>
                {verificationFileError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {verificationFileError}
                  </p>
                )}
                {!verificationFile &&
                  parseRecruitmentDocuments(approveApp.supporting_document_path).verification
                    ?.verification_form_name && (
                    <p className="text-[11px] text-slate-600">
                      Current form on file:{' '}
                      <strong>
                        {
                          parseRecruitmentDocuments(approveApp.supporting_document_path).verification
                            ?.verification_form_name
                        }
                      </strong>
                    </p>
                  )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="admin-approval-note"
                className="block text-xs font-semibold text-[#092E69]"
              >
                Approval Note (Optional)
              </label>
              <textarea
                id="admin-approval-note"
                rows={3}
                disabled={approving}
                placeholder="Internal or approval note recorded with this decision..."
                value={approvalNote}
                onChange={(e) => setApprovalNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
              />
            </div>

            {approveApp.profession === 'nurse' && verificationFileError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {verificationFileError}
              </p>
            )}

            {approveApp.profession !== 'nurse' && (
              <div className="rounded-lg border border-slate-200 bg-[#F3F7FA] p-3 text-[11px] text-slate-600">
                Upon clicking <strong>Approve &amp; Send SMS</strong>, a single-use 7-day private link
                will be texted to <strong>{approveApp.phone}</strong> via SasuSync so the applicant
                can view this form, complete on-screen fingerprinting, and download their verified PDF.
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={approving}
                onClick={closeApproveModal}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={approving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {approving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Approving &amp; Sending SMS...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {approveApp.profession === 'nurse'
                        ? 'Approve Nurse & Send Approval SMS'
                        : 'Approve & Send SMS'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {rejectApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-3 shadow-xl">
            <h3 className="text-base font-bold text-[#092E69]">Reject Application</h3>
            <textarea
              rows={3}
              required
              placeholder="Reason for decision..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectApp(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reason.trim()}
                onClick={() => {
                  void updateDecision(rejectApp, 'rejected', reason.trim());
                  setRejectApp(null);
                  setReason('');
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface SettingsModuleProps {
  companySettings: CompanySettings | null;
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const CompanySettingsModule: React.FC<SettingsModuleProps> = ({
  companySettings,
  onRefresh,
  onNotify,
}) => {
  const { profile, systemStatus } = useAuth();
  const [form, setForm] = useState({
    company_name: companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD',
    manager_name: companySettings?.manager_name || 'Francis Elikem Kosi Mawusi',
    phone_primary: companySettings?.phone_primary || '',
    phone_secondary: companySettings?.phone_secondary || '',
    email_public: companySettings?.email_public || '',
    physical_address: companySettings?.physical_address || '',
    registration_number: companySettings?.registration_number || '',
    license_number: companySettings?.license_number || '',
    sasusync_sender_id: companySettings?.sasusync_sender_id || '',
    sasusync_mode: companySettings?.sasusync_mode || 'sandbox',
  });

  React.useEffect(() => {
    if (!companySettings) return;
    setForm({
      company_name: companySettings.company_name || 'ELIS-McCORNIEL CONSULT LTD',
      manager_name: companySettings.manager_name || 'Francis Elikem Kosi Mawusi',
      phone_primary: companySettings.phone_primary || '',
      phone_secondary: companySettings.phone_secondary || '',
      email_public: companySettings.email_public || '',
      physical_address: companySettings.physical_address || '',
      registration_number: companySettings.registration_number || '',
      license_number: companySettings.license_number || '',
      sasusync_sender_id: companySettings.sasusync_sender_id || '',
      sasusync_mode: companySettings.sasusync_mode || 'sandbox',
    });
  }, [companySettings]);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  const [newAdmin, setNewAdmin] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'admin' as 'admin' | 'super_admin',
  });

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    let logoUrl = companySettings?.logo_url || null;
    if (logoFile) {
      const path = `logo/company_logo_${Date.now()}_${logoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await supabase.storage.from('company-assets').upload(path, logoFile);
      if (!upErr) {
        logoUrl = supabase.storage.from('company-assets').getPublicUrl(path).data.publicUrl;
      }
    }

    if (companySettings?.id) {
      await supabase
        .from('company_settings')
        .update({
          ...form,
          logo_url: logoUrl,
          configuration_status: 'active',
          updated_by: profile?.id || null,
        })
        .eq('id', companySettings.id);
    } else {
      await supabase.from('company_settings').insert({
        ...form,
        logo_url: logoUrl,
        configuration_status: 'active',
        updated_by: profile?.id || null,
      });
    }
    invalidatePublicCache(PUBLIC_CACHE_KEYS.companySettings);
    onNotify('Company and integration settings saved.');
    onRefresh();
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authorizedFetch('/api/admin/users/create-admin', {
      method: 'POST',
      body: JSON.stringify(newAdmin),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Unable to create admin user.', 'err');
    } else {
      setNewAdmin({ fullName: '', email: '', phone: '', password: '', role: 'admin' });
      onNotify('New administrator account provisioned.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminSurfaceCard
        title="System Integration Status"
        subtitle="Live database schema and SasuSync SMS gateway readiness"
        icon={ShieldCheck}
        noPadding
      >
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-y-0 sm:divide-x text-xs">
          <div className="p-5 sm:p-6 space-y-1">
            <p className="text-slate-500">Supabase Database</p>
            <p className="text-sm font-bold text-[#092E69]">
              {systemStatus?.dbSchemaReady ? 'Active' : 'Requires Migration'}
            </p>
          </div>
          <div className="p-5 sm:p-6 space-y-1">
            <p className="text-slate-500">SasuSync SMS API</p>
            <p className="text-sm font-bold text-[#092E69]">
              {systemStatus?.sasusyncConfigured
                ? `Active (${systemStatus.sasusyncMode})`
                : 'Awaiting Credentials'}
            </p>
          </div>
          <div className="p-5 sm:p-6 space-y-1">
            <p className="text-slate-500">SasuSync Webhook</p>
            <p className="text-sm font-bold text-[#092E69]">
              {systemStatus?.sasusyncWebhookConfigured ? 'Active' : 'Not Configured'}
            </p>
          </div>
        </div>
      </AdminSurfaceCard>

      <AdminSurfaceCard
        title="Company Profile & SasuSync Sender Configuration"
        subtitle="Manage official corporate profile details displayed on the public portal and invoices"
        icon={Building2}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={form.company_name}
              onChange={(e) => setForm({ ...form, company_name: e.target.value })}
              placeholder="Company Name"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="text"
              value={form.manager_name}
              onChange={(e) => setForm({ ...form, manager_name: e.target.value })}
              placeholder="Company Manager"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="tel"
              value={form.phone_primary}
              onChange={(e) => setForm({ ...form, phone_primary: e.target.value })}
              placeholder="Official Telephone (e.g. +233 30 ...)"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="tel"
              value={form.phone_secondary}
              onChange={(e) => setForm({ ...form, phone_secondary: e.target.value })}
              placeholder="WhatsApp Care Desk Number (e.g. +233 24 ...)"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="email"
              value={form.email_public}
              onChange={(e) => setForm({ ...form, email_public: e.target.value })}
              placeholder="Official Public Email"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="text"
              value={form.physical_address}
              onChange={(e) => setForm({ ...form, physical_address: e.target.value })}
              placeholder="Company Address"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="text"
              value={form.registration_number}
              onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
              placeholder="Company Registration Number"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="text"
              value={form.license_number}
              onChange={(e) => setForm({ ...form, license_number: e.target.value })}
              placeholder="Healthcare Licence Number"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="text"
              value={form.sasusync_sender_id}
              onChange={(e) => setForm({ ...form, sasusync_sender_id: e.target.value })}
              placeholder="Approved SasuSync Sender ID"
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <select
              value={form.sasusync_mode}
              onChange={(e) => setForm({ ...form, sasusync_mode: e.target.value as 'sandbox' | 'production' })}
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            >
              <option value="sandbox">SasuSync Sandbox Mode</option>
              <option value="production">SasuSync Production Mode</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">
              Upload Official Company Logo (Optional Override)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              className="text-xs text-slate-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#079D8B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
          >
            Save Settings
          </button>
        </form>
      </AdminSurfaceCard>

      {profile?.role === 'super_admin' && (
        <AdminSurfaceCard
          title="Provision Additional Administrator (Super Admin Only)"
          subtitle="Create authorised management credentials with audited permission logs"
          icon={ShieldCheck}
        >
          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={newAdmin.fullName}
                onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Email *"
                value={newAdmin.email}
                onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="tel"
                placeholder="Phone"
                value={newAdmin.phone}
                onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Initial Password *"
                value={newAdmin.password}
                onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#092E69] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Create Admin Account
            </button>
          </form>
        </AdminSurfaceCard>
      )}
    </div>
  );
};

export const CommunicationSmsModule: React.FC<{
  smsOutbox: Array<{ id: string; event_name: string; phone_number: string; delivery_status: string; provider_mode: string; message_content: string; submitted_at: string; error_details: string | null }>;
  enquiries: Array<{ id: string; name: string; phone: string; subject: string; message: string; status: string; created_at: string }>;
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}> = ({ smsOutbox, enquiries, onRefresh, onNotify }) => {
  return (
    <div className="space-y-6">
      <AdminSurfaceCard
        title="SasuSync SMS Outbox & Delivery Logs"
        subtitle={`${smsOutbox.length} dispatched alerts recorded`}
        icon={MessageSquare}
        noPadding
      >
        {smsOutbox.length === 0 ? (
          <AdminEmptyState
            icon={MessageSquare}
            title="No SMS notifications dispatched yet"
            description="Automated booking, assignment, and shift completion alerts dispatched via SasuSync appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Event</th>
                  <th className="px-4 py-3 font-semibold">Recipient</th>
                  <th className="px-4 py-3 font-semibold">Mode</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Submitted</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {smsOutbox.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                    <td className="px-4 py-3 font-semibold text-[#092E69]">{row.event_name}</td>
                    <td className="px-4 py-3 font-mono">{row.phone_number}</td>
                    <td className="px-4 py-3 uppercase">{row.provider_mode}</td>
                    <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                      {row.delivery_status}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatGhanaDateTime(row.submitted_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <AdminDeleteButton
                        entity="sms_outbox"
                        recordId={row.id}
                        recordLabel={`SMS log (${row.event_name})`}
                        onDeleted={() => onRefresh()}
                        onNotify={onNotify}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSurfaceCard>

      <AdminSurfaceCard
        title="Public Contact Enquiries"
        subtitle={`${enquiries.length} general enquiries`}
        icon={MessageSquare}
        noPadding
      >
        {enquiries.length === 0 ? (
          <AdminEmptyState
            icon={MessageSquare}
            title="No general enquiries received yet"
            description="General messages submitted from the public website will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {enquiries.map((e) => (
              <div
                key={e.id}
                className="px-5 py-4 sm:px-6 text-xs flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="font-bold text-[#092E69]">
                    {e.subject} — {e.name} ({e.phone})
                  </p>
                  <p className="text-slate-600">{e.message}</p>
                </div>
                <AdminDeleteButton
                  entity="contact_enquiries"
                  recordId={e.id}
                  recordLabel={`Enquiry from ${e.name}`}
                  variant="button"
                  onDeleted={() => onRefresh()}
                  onNotify={onNotify}
                />
              </div>
            ))}
          </div>
        )}
      </AdminSurfaceCard>
    </div>
  );
};
