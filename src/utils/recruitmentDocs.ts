import type { NurseComplianceMeta } from './nurseOnboardingDocs';

export type RecruitmentDocSlot = 'cv' | 'licence' | 'passport';

export type FingerOption =
  | 'Right Thumb'
  | 'Left Thumb'
  | 'Right Index'
  | 'Left Index';

export const FINGER_OPTIONS: readonly FingerOption[] = [
  'Right Thumb',
  'Left Thumb',
  'Right Index',
  'Left Index',
] as const;

export interface RecruitmentVerificationMeta {
  verification_reference?: string;
  token_hash?: string;
  verification_form_path?: string | null;
  verification_form_name?: string | null;
  approval_note?: string | null;
  status?: 'pending' | 'verified' | 'expired';
  expires_at?: string | null;
  finger_label?: string | null;
  full_name_confirmed?: string | null;
  declaration_accepted?: boolean;
  fingerprint_digest?: string | null;
  fingerprint_data_url?: string | null;
  verified_at?: string | null;
  approved_at?: string | null;
}

export interface RecruitmentDocumentPaths {
  cv?: string;
  licence?: string;
  passport?: string;
  legacy?: string;
  verification?: RecruitmentVerificationMeta;
  nurse_packet?: NurseComplianceMeta;
}

export interface RecruitmentDocSpec {
  slot: RecruitmentDocSlot;
  buttonLabel: string;
  shortTitle: string;
  formatHint: string;
  accept: string;
  allowedExtensions: readonly string[];
  allowedMimeTypes: readonly string[];
  extensionMimeMap: Readonly<Record<string, string>>;
  maxBytes: number;
  invalidTypeMessage: string;
}

export const RECRUITMENT_MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB (matches Supabase bucket limit)
export const MAX_FINGERPRINT_DATA_URL_LENGTH = 180_000;

export const RECRUITMENT_DOC_SPECS: Record<RecruitmentDocSlot, RecruitmentDocSpec> = {
  cv: {
    slot: 'cv',
    buttonLabel: 'Choose CV file',
    shortTitle: 'CV (Word / PDF)',
    formatHint: 'DOC, DOCX, or PDF',
    accept:
      '.doc,.docx,.pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf',
    allowedExtensions: ['.doc', '.docx', '.pdf'],
    allowedMimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/pdf',
    ],
    extensionMimeMap: {
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.pdf': 'application/pdf',
    },
    maxBytes: RECRUITMENT_MAX_FILE_BYTES,
    invalidTypeMessage: 'Please upload your CV as a Word document (.doc, .docx) or PDF (.pdf).',
  },
  licence: {
    slot: 'licence',
    buttonLabel: 'Licence PDF file',
    shortTitle: 'Licence (PDF)',
    formatHint: 'PDF file (.pdf)',
    accept: '.pdf,application/pdf',
    allowedExtensions: ['.pdf'],
    allowedMimeTypes: ['application/pdf'],
    extensionMimeMap: {
      '.pdf': 'application/pdf',
    },
    maxBytes: RECRUITMENT_MAX_FILE_BYTES,
    invalidTypeMessage: 'Please upload your licence as a PDF file (.pdf).',
  },
  passport: {
    slot: 'passport',
    buttonLabel: 'Upload Passport',
    shortTitle: 'Passport',
    formatHint: 'JPG, PNG, or PDF',
    accept: '.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf',
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.pdf'],
    allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
    extensionMimeMap: {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.pdf': 'application/pdf',
    },
    maxBytes: RECRUITMENT_MAX_FILE_BYTES,
    invalidTypeMessage: 'Please upload your passport as a JPG, PNG, or PDF file.',
  },
};

export const VERIFICATION_FORM_ALLOWED_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.jpg',
  '.jpeg',
  '.png',
] as const;

export const VERIFICATION_FORM_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
] as const;

const VERIFICATION_FORM_EXT_MIME: Readonly<Record<string, string>> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

export const VERIFICATION_FORM_ACCEPT =
  '.pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

export const RECRUITMENT_DOC_ORDER: readonly RecruitmentDocSlot[] = ['cv', 'licence', 'passport'];

export function getFileExtension(fileName: string): string {
  const base = fileName.trim().split(/[\\/]/).pop() || '';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
  return base.slice(dotIdx).toLowerCase();
}

export function validateRecruitmentFile(
  slot: RecruitmentDocSlot,
  file: { name: string; type: string; size: number }
): { ok: true; contentType: string } | { ok: false; error: string } {
  const spec = RECRUITMENT_DOC_SPECS[slot];

  if (!file.name || file.size <= 0) {
    return { ok: false, error: 'The selected file is empty. Please choose a valid file.' };
  }

  if (file.size > spec.maxBytes) {
    return {
      ok: false,
      error: `File exceeds the 20 MB limit (${formatFileSize(file.size)} selected).`,
    };
  }

  const ext = getFileExtension(file.name);
  if (!ext || !spec.allowedExtensions.includes(ext)) {
    return { ok: false, error: spec.invalidTypeMessage };
  }

  const normalizedMime = (file.type || '').trim().toLowerCase();
  if (normalizedMime && !spec.allowedMimeTypes.includes(normalizedMime)) {
    return { ok: false, error: spec.invalidTypeMessage };
  }

  return {
    ok: true,
    contentType: normalizedMime || spec.extensionMimeMap[ext],
  };
}

export function validateVerificationFormFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; contentType: string } | { ok: false; error: string } {
  if (!file.name || file.size <= 0) {
    return { ok: false, error: 'The selected verification form is empty.' };
  }
  if (file.size > RECRUITMENT_MAX_FILE_BYTES) {
    return {
      ok: false,
      error: `Verification form exceeds the 20 MB limit (${formatFileSize(file.size)} selected).`,
    };
  }
  const ext = getFileExtension(file.name);
  if (!ext || !(VERIFICATION_FORM_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      error: 'Please upload the verification form as a PDF, Word (.doc/.docx), JPG, or PNG file.',
    };
  }
  const normalizedMime = (file.type || '').trim().toLowerCase();
  if (
    normalizedMime &&
    !(VERIFICATION_FORM_ALLOWED_MIME_TYPES as readonly string[]).includes(normalizedMime)
  ) {
    return {
      ok: false,
      error: 'Please upload the verification form as a PDF, Word (.doc/.docx), JPG, or PNG file.',
    };
  }
  return {
    ok: true,
    contentType: normalizedMime || VERIFICATION_FORM_EXT_MIME[ext],
  };
}

export function buildRecruitmentStoragePath(
  slot: RecruitmentDocSlot,
  fileName: string,
  timestamp: number = Date.now(),
  nonce?: string
): string {
  const baseName = fileName.trim().split(/[\\/]/).pop() || `${slot}_file`;
  const safeBase = baseName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  const finalName = safeBase || `${slot}_document`;
  const suffix = nonce || Math.random().toString(36).slice(2, 10);
  return `applications/${slot}/${timestamp}_${suffix}_${finalName}`;
}

export function buildVerificationFormStoragePath(
  applicationId: string,
  fileName: string,
  timestamp: number = Date.now(),
  nonce?: string
): string {
  const safeAppId = applicationId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'app';
  const baseName = fileName.trim().split(/[\\/]/).pop() || 'verification_form.pdf';
  const safeBase = baseName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  const finalName = safeBase || 'verification_form.pdf';
  const suffix = nonce || Math.random().toString(36).slice(2, 10);
  return `verifications/${safeAppId}/${timestamp}_${suffix}_${finalName}`;
}

export function isSafeRecruitmentStoragePath(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return false;
  if (
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    trimmed.includes('\0') ||
    trimmed.includes('://')
  ) {
    return false;
  }
  return (
    /^applications\/(cv\/|licence\/|passport\/)?[a-zA-Z0-9._-]+$/.test(trimmed) ||
    /^verifications\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(trimmed)
  );
}

export function isSafePngDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_FINGERPRINT_DATA_URL_LENGTH) return false;
  return /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

export function serializeRecruitmentDocuments(docs: {
  cv?: string | null;
  licence?: string | null;
  passport?: string | null;
  legacy?: string | null;
  verification?: RecruitmentVerificationMeta | null;
  nurse_packet?: NurseComplianceMeta | null;
}): string | null {
  const cleaned: {
    v: 1;
    cv?: string;
    licence?: string;
    passport?: string;
    legacy?: string;
    verification?: RecruitmentVerificationMeta;
    nurse_packet?: NurseComplianceMeta;
  } = { v: 1 };
  let count = 0;

  if (docs.cv && isSafeRecruitmentStoragePath(docs.cv)) {
    cleaned.cv = docs.cv.trim();
    count += 1;
  }
  if (docs.licence && isSafeRecruitmentStoragePath(docs.licence)) {
    cleaned.licence = docs.licence.trim();
    count += 1;
  }
  if (docs.passport && isSafeRecruitmentStoragePath(docs.passport)) {
    cleaned.passport = docs.passport.trim();
    count += 1;
  }
  if (docs.legacy && isSafeRecruitmentStoragePath(docs.legacy)) {
    cleaned.legacy = docs.legacy.trim();
    count += 1;
  }
  if (docs.verification && typeof docs.verification === 'object') {
    const v = docs.verification;
    const sanitizedVerification: RecruitmentVerificationMeta = {};
    if (typeof v.verification_reference === 'string' && v.verification_reference.trim()) {
      sanitizedVerification.verification_reference = v.verification_reference.trim();
    }
    if (typeof v.token_hash === 'string' && /^[a-f0-9]{64}$/i.test(v.token_hash.trim())) {
      sanitizedVerification.token_hash = v.token_hash.trim().toLowerCase();
    }
    if (v.verification_form_path && isSafeRecruitmentStoragePath(v.verification_form_path)) {
      sanitizedVerification.verification_form_path = v.verification_form_path.trim();
    }
    if (typeof v.verification_form_name === 'string' && v.verification_form_name.trim()) {
      sanitizedVerification.verification_form_name = v.verification_form_name.trim().slice(0, 180);
    }
    if (typeof v.approval_note === 'string' && v.approval_note.trim()) {
      sanitizedVerification.approval_note = v.approval_note.trim().slice(0, 600);
    }
    if (v.status === 'pending' || v.status === 'verified' || v.status === 'expired') {
      sanitizedVerification.status = v.status;
    }
    if (typeof v.expires_at === 'string' && v.expires_at.trim()) {
      sanitizedVerification.expires_at = v.expires_at.trim();
    }
    if (typeof v.approved_at === 'string' && v.approved_at.trim()) {
      sanitizedVerification.approved_at = v.approved_at.trim();
    }
    if (typeof v.finger_label === 'string' && v.finger_label.trim()) {
      sanitizedVerification.finger_label = v.finger_label.trim().slice(0, 40);
    }
    if (typeof v.full_name_confirmed === 'string' && v.full_name_confirmed.trim()) {
      sanitizedVerification.full_name_confirmed = v.full_name_confirmed.trim().slice(0, 160);
    }
    if (typeof v.declaration_accepted === 'boolean') {
      sanitizedVerification.declaration_accepted = v.declaration_accepted;
    }
    if (typeof v.fingerprint_digest === 'string' && /^[a-f0-9]{64}$/i.test(v.fingerprint_digest.trim())) {
      sanitizedVerification.fingerprint_digest = v.fingerprint_digest.trim().toLowerCase();
    }
    if (v.fingerprint_data_url && isSafePngDataUrl(v.fingerprint_data_url)) {
      sanitizedVerification.fingerprint_data_url = v.fingerprint_data_url.trim();
    }
    if (typeof v.verified_at === 'string' && v.verified_at.trim()) {
      sanitizedVerification.verified_at = v.verified_at.trim();
    }

    if (Object.keys(sanitizedVerification).length > 0) {
      cleaned.verification = sanitizedVerification;
      count += 1;
    }
  }
  if (docs.nurse_packet && typeof docs.nurse_packet === 'object') {
    const np = docs.nurse_packet;
    const sanitizedPacket: NurseComplianceMeta = {};
    if (np.status === 'awaiting_signoff' || np.status === 'signed') {
      sanitizedPacket.status = np.status;
    }
    if (typeof np.packet_reference === 'string' && np.packet_reference.trim()) {
      sanitizedPacket.packet_reference = np.packet_reference.trim().slice(0, 80);
    }
    if (typeof np.token_hash === 'string' && /^[a-f0-9]{64}$/i.test(np.token_hash.trim())) {
      sanitizedPacket.token_hash = np.token_hash.trim().toLowerCase();
    }
    if (typeof np.token_expires_at === 'string' && np.token_expires_at.trim()) {
      sanitizedPacket.token_expires_at = np.token_expires_at.trim();
    }
    if (np.acknowledged_docs && typeof np.acknowledged_docs === 'object') {
      sanitizedPacket.acknowledged_docs = {
        code_of_conduct: Boolean(np.acknowledged_docs.code_of_conduct),
        mou_undertaking: Boolean(np.acknowledged_docs.mou_undertaking),
        individual_care_plan: Boolean(np.acknowledged_docs.individual_care_plan),
      };
    }
    if (typeof np.full_name_confirmed === 'string' && np.full_name_confirmed.trim()) {
      sanitizedPacket.full_name_confirmed = np.full_name_confirmed.trim().slice(0, 160);
    }
    if (typeof np.nmc_pin === 'string' && np.nmc_pin.trim()) {
      sanitizedPacket.nmc_pin = np.nmc_pin.trim().slice(0, 80);
    }
    if (typeof np.ghana_card_number === 'string' && np.ghana_card_number.trim()) {
      sanitizedPacket.ghana_card_number = np.ghana_card_number.trim().slice(0, 60);
    }
    if (typeof np.finger_label === 'string' && np.finger_label.trim()) {
      sanitizedPacket.finger_label = np.finger_label.trim().slice(0, 40);
    }
    if (
      typeof np.fingerprint_digest === 'string' &&
      /^[a-f0-9]{64}$/i.test(np.fingerprint_digest.trim())
    ) {
      sanitizedPacket.fingerprint_digest = np.fingerprint_digest.trim().toLowerCase();
    }
    if (np.fingerprint_data_url && isSafePngDataUrl(np.fingerprint_data_url)) {
      sanitizedPacket.fingerprint_data_url = np.fingerprint_data_url.trim();
    }
    if (np.thumbprint_metrics && typeof np.thumbprint_metrics === 'object') {
      sanitizedPacket.thumbprint_metrics = np.thumbprint_metrics;
    }
    if (typeof np.signed_at === 'string' && np.signed_at.trim()) {
      sanitizedPacket.signed_at = np.signed_at.trim();
    }
    if (typeof np.admin_sms_sent_at === 'string' && np.admin_sms_sent_at.trim()) {
      sanitizedPacket.admin_sms_sent_at = np.admin_sms_sent_at.trim();
    }
    if (typeof np.approval_sms_sent_at === 'string' && np.approval_sms_sent_at.trim()) {
      sanitizedPacket.approval_sms_sent_at = np.approval_sms_sent_at.trim();
    }

    if (Object.keys(sanitizedPacket).length > 0) {
      cleaned.nurse_packet = sanitizedPacket;
      count += 1;
    }
  }

  return count > 0 ? JSON.stringify(cleaned) : null;
}

export function parseRecruitmentDocuments(
  raw: string | null | undefined
): RecruitmentDocumentPaths {
  if (typeof raw !== 'string') return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const result: RecruitmentDocumentPaths = {};
      if (isSafeRecruitmentStoragePath(parsed.cv)) result.cv = parsed.cv.trim();
      if (isSafeRecruitmentStoragePath(parsed.licence)) result.licence = parsed.licence.trim();
      if (isSafeRecruitmentStoragePath(parsed.passport)) result.passport = parsed.passport.trim();
      if (isSafeRecruitmentStoragePath(parsed.legacy)) result.legacy = parsed.legacy.trim();
      if (parsed.verification && typeof parsed.verification === 'object') {
        const v = parsed.verification as Record<string, unknown>;
        const verification: RecruitmentVerificationMeta = {};
        if (typeof v.verification_reference === 'string') {
          verification.verification_reference = v.verification_reference;
        }
        if (typeof v.token_hash === 'string' && /^[a-f0-9]{64}$/i.test(v.token_hash)) {
          verification.token_hash = v.token_hash.toLowerCase();
        }
        if (isSafeRecruitmentStoragePath(v.verification_form_path)) {
          verification.verification_form_path = v.verification_form_path;
        }
        if (typeof v.verification_form_name === 'string') {
          verification.verification_form_name = v.verification_form_name;
        }
        if (typeof v.approval_note === 'string') {
          verification.approval_note = v.approval_note;
        }
        if (v.status === 'pending' || v.status === 'verified' || v.status === 'expired') {
          verification.status = v.status;
        }
        if (typeof v.expires_at === 'string') {
          verification.expires_at = v.expires_at;
        }
        if (typeof v.approved_at === 'string') {
          verification.approved_at = v.approved_at;
        }
        if (typeof v.finger_label === 'string') {
          verification.finger_label = v.finger_label;
        }
        if (typeof v.full_name_confirmed === 'string') {
          verification.full_name_confirmed = v.full_name_confirmed;
        }
        if (typeof v.declaration_accepted === 'boolean') {
          verification.declaration_accepted = v.declaration_accepted;
        }
        if (typeof v.fingerprint_digest === 'string' && /^[a-f0-9]{64}$/i.test(v.fingerprint_digest)) {
          verification.fingerprint_digest = v.fingerprint_digest.toLowerCase();
        }
        if (isSafePngDataUrl(v.fingerprint_data_url)) {
          verification.fingerprint_data_url = v.fingerprint_data_url;
        }
        if (typeof v.verified_at === 'string') {
          verification.verified_at = v.verified_at;
        }
        if (Object.keys(verification).length > 0) {
          result.verification = verification;
        }
      }
      if (parsed.nurse_packet && typeof parsed.nurse_packet === 'object') {
        const np = parsed.nurse_packet as Record<string, unknown>;
        const packet: NurseComplianceMeta = {};
        if (np.status === 'awaiting_signoff' || np.status === 'signed') {
          packet.status = np.status;
        }
        if (typeof np.packet_reference === 'string') {
          packet.packet_reference = np.packet_reference;
        }
        if (typeof np.token_hash === 'string' && /^[a-f0-9]{64}$/i.test(np.token_hash)) {
          packet.token_hash = np.token_hash.toLowerCase();
        }
        if (typeof np.token_expires_at === 'string') {
          packet.token_expires_at = np.token_expires_at;
        }
        if (np.acknowledged_docs && typeof np.acknowledged_docs === 'object') {
          const ack = np.acknowledged_docs as Record<string, unknown>;
          packet.acknowledged_docs = {
            code_of_conduct: Boolean(ack.code_of_conduct),
            mou_undertaking: Boolean(ack.mou_undertaking),
            individual_care_plan: Boolean(ack.individual_care_plan),
          };
        }
        if (typeof np.full_name_confirmed === 'string') {
          packet.full_name_confirmed = np.full_name_confirmed;
        }
        if (typeof np.nmc_pin === 'string') {
          packet.nmc_pin = np.nmc_pin;
        }
        if (typeof np.ghana_card_number === 'string') {
          packet.ghana_card_number = np.ghana_card_number;
        }
        if (typeof np.finger_label === 'string') {
          packet.finger_label = np.finger_label;
        }
        if (typeof np.fingerprint_digest === 'string' && /^[a-f0-9]{64}$/i.test(np.fingerprint_digest)) {
          packet.fingerprint_digest = np.fingerprint_digest.toLowerCase();
        }
        if (isSafePngDataUrl(np.fingerprint_data_url)) {
          packet.fingerprint_data_url = np.fingerprint_data_url;
        }
        if (np.thumbprint_metrics && typeof np.thumbprint_metrics === 'object') {
          packet.thumbprint_metrics = np.thumbprint_metrics as NurseComplianceMeta['thumbprint_metrics'];
        }
        if (typeof np.signed_at === 'string') {
          packet.signed_at = np.signed_at;
        }
        if (typeof np.admin_sms_sent_at === 'string') {
          packet.admin_sms_sent_at = np.admin_sms_sent_at;
        }
        if (typeof np.approval_sms_sent_at === 'string') {
          packet.approval_sms_sent_at = np.approval_sms_sent_at;
        }
        if (Object.keys(packet).length > 0) {
          result.nurse_packet = packet;
        }
      }
      return result;
    } catch {
      return {};
    }
  }

  if (isSafeRecruitmentStoragePath(trimmed)) {
    return { legacy: trimmed };
  }

  return {};
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFilenameFromStoragePath(storagePath: string): string {
  const leaf = storagePath.split('/').pop() || storagePath;
  // Strip leading timestamp and random nonce prefix if present
  return leaf.replace(/^\d+_[a-z0-9]{4,12}_/i, '').replace(/^\d+_/, '') || leaf;
}

export function buildApprovalSmsMessage(params: {
  applicantName: string;
  applicationReference: string;
  verificationLink: string;
}): string {
  const firstName = params.applicantName.trim().split(/\s+/)[0] || 'Applicant';
  return `ELIS-McCORNIEL CONSULT LTD: Congratulations ${firstName}, your recruitment application (${params.applicationReference}) has been approved. Open this link to review your verification form and complete on-screen fingerprinting:\n${params.verificationLink}`;
}

export function getMissingRecruitmentDocs(docs: {
  cv?: string | null;
  licence?: string | null;
  passport?: string | null;
}): RecruitmentDocSlot[] {
  const missing: RecruitmentDocSlot[] = [];
  if (!docs.cv || !isSafeRecruitmentStoragePath(docs.cv) || !docs.cv.startsWith('applications/cv/')) {
    missing.push('cv');
  }
  if (
    !docs.licence ||
    !isSafeRecruitmentStoragePath(docs.licence) ||
    !docs.licence.startsWith('applications/licence/')
  ) {
    missing.push('licence');
  }
  if (
    !docs.passport ||
    !isSafeRecruitmentStoragePath(docs.passport) ||
    !docs.passport.startsWith('applications/passport/')
  ) {
    missing.push('passport');
  }
  return missing;
}

export function areAllRecruitmentDocsUploaded(docs: {
  cv?: string | null;
  licence?: string | null;
  passport?: string | null;
}): boolean {
  return getMissingRecruitmentDocs(docs).length === 0;
}
