import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  ExternalLink,
  FileBadge2,
  FileText,
  FileUp,
  Globe,
  IdCard,
  Loader2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { AdminEmptyState, AdminSurfaceCard } from '../../../components/AdminCardPrimitives';
import { authorizedFetch, supabase } from '../../../lib/supabase';
import { useAuth } from '../../../hooks/useAuth';
import type { CompanySettings, MediaAsset, Patient, StaffProfile } from '../../../types/database';
import { formatGhanaDateTime } from '../../../utils/healthcare';
import {
  getFilenameFromStoragePath,
  parseRecruitmentDocuments,
} from '../../../utils/recruitmentDocs';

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

  const deleteMedia = async (item: MediaAsset) => {
    if (!supabase) return;
    await supabase.from('media_assets').delete().eq('id', item.id);
    onNotify('Media entry removed.');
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
                <button
                  type="button"
                  onClick={() => void deleteMedia(item)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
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
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const RecruitmentAdminModule: React.FC<RecruitmentAdminProps> = ({
  applications,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [rejectApp, setRejectApp] = useState<RecruitmentAppRow | null>(null);
  const [reason, setReason] = useState('');
  const [signedLinks, setSignedLinks] = useState<Record<string, string>>({});
  const [loadingLinkKey, setLoadingLinkKey] = useState<string | null>(null);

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

  const updateDecision = async (app: RecruitmentAppRow, status: 'verified' | 'accepted' | 'rejected', note?: string) => {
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
          const docItems: Array<{ key: string; label: string; path: string; Icon: React.ComponentType<{ className?: string }> }> = [];
          if (parsedDocs.cv) docItems.push({ key: `${app.id}:cv`, label: 'CV (Word)', path: parsedDocs.cv, Icon: FileText });
          if (parsedDocs.licence) docItems.push({ key: `${app.id}:licence`, label: 'Licence (PDF)', path: parsedDocs.licence, Icon: FileBadge2 });
          if (parsedDocs.passport) docItems.push({ key: `${app.id}:passport`, label: 'Passport', path: parsedDocs.passport, Icon: IdCard });
          if (parsedDocs.legacy) docItems.push({ key: `${app.id}:legacy`, label: 'Supporting Document', path: parsedDocs.legacy, Icon: FileText });

          return (
          <article
            key={app.id}
            className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-bold text-[#092E69]">
                {app.application_reference} · {app.applicant_name} ({app.profession})
              </span>
              <span className="font-semibold text-[#079D8B] uppercase">{app.status}</span>
            </div>
            <p className="text-xs text-slate-600">
              Phone: {app.phone} · Email: {app.email || '—'} · Qualifications: {app.qualifications}
            </p>
            <p className="text-xs leading-relaxed text-slate-700">{app.experience_summary}</p>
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
            {app.status !== 'accepted' && app.status !== 'rejected' && (
              <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void updateDecision(app, 'accepted', 'Qualifications verified')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept Application
                </button>
                <button
                  type="button"
                  onClick={() => setRejectApp(app)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            )}
          </article>
          );
        })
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
}> = ({ smsOutbox, enquiries }) => {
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
              <div key={e.id} className="px-5 py-4 sm:px-6 text-xs space-y-1">
                <p className="font-bold text-[#092E69]">
                  {e.subject} — {e.name} ({e.phone})
                </p>
                <p className="text-slate-600">{e.message}</p>
              </div>
            ))}
          </div>
        )}
      </AdminSurfaceCard>
    </div>
  );
};
