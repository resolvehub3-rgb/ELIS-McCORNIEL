export type RecruitmentDocSlot = 'cv' | 'licence' | 'passport';

export interface RecruitmentDocumentPaths {
  cv?: string;
  licence?: string;
  passport?: string;
  legacy?: string;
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

export const RECRUITMENT_DOC_SPECS: Record<RecruitmentDocSlot, RecruitmentDocSpec> = {
  cv: {
    slot: 'cv',
    buttonLabel: 'Choose CV file',
    shortTitle: 'CV (Word)',
    formatHint: 'Word (.doc, .docx)',
    accept:
      '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    allowedExtensions: ['.doc', '.docx'],
    allowedMimeTypes: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    extensionMimeMap: {
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
    maxBytes: RECRUITMENT_MAX_FILE_BYTES,
    invalidTypeMessage: 'Please upload your CV as a Word document (.doc or .docx).',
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

export function isSafeRecruitmentStoragePath(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return false;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('\0') || trimmed.includes('://')) {
    return false;
  }
  return /^applications\/(cv\/|licence\/|passport\/)?[a-zA-Z0-9._-]+$/.test(trimmed);
}

export function serializeRecruitmentDocuments(docs: {
  cv?: string | null;
  licence?: string | null;
  passport?: string | null;
}): string | null {
  const cleaned: { v: 1; cv?: string; licence?: string; passport?: string } = { v: 1 };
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
