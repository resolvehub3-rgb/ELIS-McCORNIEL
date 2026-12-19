import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileBadge2,
  FileText,
  IdCard,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  RECRUITMENT_DOC_ORDER,
  RECRUITMENT_DOC_SPECS,
  buildRecruitmentStoragePath,
  formatFileSize,
  validateRecruitmentFile,
  type RecruitmentDocSlot,
} from '../utils/recruitmentDocs';

export interface UploadedSlotState {
  status: 'idle' | 'uploading' | 'uploaded' | 'error';
  fileName: string | null;
  fileSize: number | null;
  storagePath: string | null;
  error: string | null;
  previewUrl: string | null;
}

export type RecruitmentUploadStateMap = Record<RecruitmentDocSlot, UploadedSlotState>;

export function createInitialUploadState(): RecruitmentUploadStateMap {
  return {
    cv: { status: 'idle', fileName: null, fileSize: null, storagePath: null, error: null, previewUrl: null },
    licence: { status: 'idle', fileName: null, fileSize: null, storagePath: null, error: null, previewUrl: null },
    passport: { status: 'idle', fileName: null, fileSize: null, storagePath: null, error: null, previewUrl: null },
  };
}

const SLOT_ICONS: Record<RecruitmentDocSlot, React.ComponentType<{ className?: string }>> = {
  cv: FileText,
  licence: FileBadge2,
  passport: IdCard,
};

interface RecruitmentDocumentUploaderProps {
  value: RecruitmentUploadStateMap;
  onChange: React.Dispatch<React.SetStateAction<RecruitmentUploadStateMap>>;
  disabled?: boolean;
}

export const RecruitmentDocumentUploader: React.FC<RecruitmentDocumentUploaderProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const inputRefs = useRef<Record<RecruitmentDocSlot, HTMLInputElement | null>>({
    cv: null,
    licence: null,
    passport: null,
  });
  const uploadSeqRef = useRef<Record<RecruitmentDocSlot, number>>({
    cv: 0,
    licence: 0,
    passport: 0,
  });
  const previewUrlsRef = useRef<string[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    const urlsRef = previewUrlsRef;
    return () => {
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = [];
    };
  }, []);

  const revokePreviewUrl = (url: string | null) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    previewUrlsRef.current = previewUrlsRef.current.filter((u) => u !== url);
  };

  const resetInput = (slot: RecruitmentDocSlot) => {
    const input = inputRefs.current[slot];
    if (input) input.value = '';
  };

  const handleClear = (slot: RecruitmentDocSlot) => {
    uploadSeqRef.current[slot] += 1;
    resetInput(slot);
    onChange((prev) => {
      revokePreviewUrl(prev[slot].previewUrl);
      return {
        ...prev,
        [slot]: {
          status: 'idle',
          fileName: null,
          fileSize: null,
          storagePath: null,
          error: null,
          previewUrl: null,
        },
      };
    });
    setLiveAnnouncement(`${RECRUITMENT_DOC_SPECS[slot].shortTitle} removed.`);
  };

  const handleFileSelect = async (slot: RecruitmentDocSlot, file: File | null) => {
    if (!file) return;
    const spec = RECRUITMENT_DOC_SPECS[slot];
    const seq = (uploadSeqRef.current[slot] += 1);
    resetInput(slot);

    const validation = validateRecruitmentFile(slot, file);
    if (!validation.ok) {
      onChange((prev) => {
        revokePreviewUrl(prev[slot].previewUrl);
        return {
          ...prev,
          [slot]: {
            status: 'error',
            fileName: file.name,
            fileSize: file.size,
            storagePath: null,
            error: validation.error,
            previewUrl: null,
          },
        };
      });
      setLiveAnnouncement(`${spec.shortTitle}: ${validation.error}`);
      return;
    }

    const previewUrl =
      slot === 'passport' && validation.contentType.startsWith('image/')
        ? URL.createObjectURL(file)
        : null;
    if (previewUrl) {
      previewUrlsRef.current.push(previewUrl);
    }

    if (!supabase) {
      revokePreviewUrl(previewUrl);
      const msg = 'File storage is unavailable until Supabase is configured.';
      onChange((prev) => {
        revokePreviewUrl(prev[slot].previewUrl);
        return {
          ...prev,
          [slot]: {
            status: 'error',
            fileName: file.name,
            fileSize: file.size,
            storagePath: null,
            error: msg,
            previewUrl: null,
          },
        };
      });
      setLiveAnnouncement(`${spec.shortTitle}: ${msg}`);
      return;
    }

    onChange((prev) => {
      revokePreviewUrl(prev[slot].previewUrl);
      return {
        ...prev,
        [slot]: {
          status: 'uploading',
          fileName: file.name,
          fileSize: file.size,
          storagePath: null,
          error: null,
          previewUrl,
        },
      };
    });
    setLiveAnnouncement(`Uploading ${spec.shortTitle}: ${file.name}.`);

    const storagePath = buildRecruitmentStoragePath(slot, file.name);

    try {
      const { error: uploadErr } = await supabase.storage
        .from('recruitment-documents')
        .upload(storagePath, file, {
          contentType: validation.contentType,
          upsert: false,
        });

      // Ignore stale upload completion if user replaced/removed file while uploading
      if (uploadSeqRef.current[slot] !== seq) {
        revokePreviewUrl(previewUrl);
        return;
      }

      if (uploadErr) {
        revokePreviewUrl(previewUrl);
        const message = `Upload failed: ${uploadErr.message}`;
        onChange((prev) => ({
          ...prev,
          [slot]: {
            status: 'error',
            fileName: file.name,
            fileSize: file.size,
            storagePath: null,
            error: message,
            previewUrl: null,
          },
        }));
        setLiveAnnouncement(`${spec.shortTitle}: ${message}`);
        return;
      }

      onChange((prev) => ({
        ...prev,
        [slot]: {
          status: 'uploaded',
          fileName: file.name,
          fileSize: file.size,
          storagePath,
          error: null,
          previewUrl,
        },
      }));
      setLiveAnnouncement(`${spec.shortTitle} uploaded successfully: ${file.name}.`);
    } catch {
      if (uploadSeqRef.current[slot] !== seq) {
        revokePreviewUrl(previewUrl);
        return;
      }
      revokePreviewUrl(previewUrl);
      const message = 'Network error while uploading file. Please try again.';
      onChange((prev) => ({
        ...prev,
        [slot]: {
          status: 'error',
          fileName: file.name,
          fileSize: file.size,
          storagePath: null,
          error: message,
          previewUrl: null,
        },
      }));
      setLiveAnnouncement(`${spec.shortTitle}: ${message}`);
    }
  };

  const uploadedCount = RECRUITMENT_DOC_ORDER.filter(
    (slot) => value[slot].status === 'uploaded' && Boolean(value[slot].storagePath)
  ).length;
  const allUploaded = uploadedCount === RECRUITMENT_DOC_ORDER.length;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#092E69]">
          <span>
            Supporting Documents <span className="text-red-600" aria-hidden="true">*</span>
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            (All 3 required)
          </span>
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
            allUploaded
              ? 'bg-[#079D8B]/15 text-[#057D6E]'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          {uploadedCount} of {RECRUITMENT_DOC_ORDER.length} uploaded
        </span>
      </div>

      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {RECRUITMENT_DOC_ORDER.map((slot) => {
          const spec = RECRUITMENT_DOC_SPECS[slot];
          const Icon = SLOT_ICONS[slot];
          const state = value[slot];
          const inputId = `rec-doc-${slot}`;

          const borderTone =
            state.status === 'uploaded'
              ? 'border-[#079D8B] bg-[#F2FBF9]'
              : state.status === 'error'
                ? 'border-red-300 bg-red-50/70'
                : state.status === 'uploading'
                  ? 'border-[#092E69]/40 bg-[#EAF1FA]/60'
                  : 'border-dashed border-slate-300 bg-[#F3F7FA] hover:border-[#079D8B] hover:bg-[#EAF1FA]/50';

          return (
            <div
              key={slot}
              data-testid={`upload-slot-${slot}`}
              data-status={state.status}
              className={`relative flex flex-col justify-between rounded-xl border p-3 transition-colors ${borderTone}`}
            >
              <input
                ref={(el) => {
                  inputRefs.current[slot] = el;
                }}
                id={inputId}
                type="file"
                accept={spec.accept}
                aria-required="true"
                disabled={disabled || state.status === 'uploading'}
                onChange={(e) => {
                  void handleFileSelect(slot, e.target.files?.[0] || null);
                }}
                className="sr-only"
              />

              {state.status === 'idle' && (
                <label
                  htmlFor={inputId}
                  className="flex min-h-[82px] flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#079D8B] shadow-xs border border-slate-200/80">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="text-xs font-bold text-[#092E69] leading-tight">
                    {spec.buttonLabel} <span className="text-red-600" aria-hidden="true">*</span>
                  </span>
                  <span className="text-[11px] text-slate-500 leading-tight">
                    {spec.formatHint}
                  </span>
                </label>
              )}

              {state.status === 'uploading' && (
                <div className="flex min-h-[82px] flex-col items-center justify-center gap-1.5 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-[#092E69]" />
                  <span className="text-xs font-bold text-[#092E69]">Uploading...</span>
                  <span className="max-w-full truncate text-[11px] text-slate-600 px-1">
                    {state.fileName}
                  </span>
                </div>
              )}

              {state.status === 'uploaded' && (
                <div className="flex min-h-[82px] flex-col justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {state.previewUrl ? (
                      <img
                        src={state.previewUrl}
                        alt="Uploaded passport preview"
                        className="h-10 w-10 rounded-lg border border-[#079D8B]/40 object-cover shrink-0 bg-white"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#079D8B]/15 text-[#079D8B] shrink-0">
                        <CheckCircle2 className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-[11px] font-bold text-[#079D8B]">
                        <span>{spec.shortTitle} Uploaded</span>
                      </p>
                      <p
                        className="truncate text-xs font-semibold text-[#092E69]"
                        title={state.fileName || ''}
                      >
                        {state.fileName}
                      </p>
                      {state.fileSize !== null && (
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          {formatFileSize(state.fileSize)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-[#079D8B]/20 pt-1.5">
                    <label
                      htmlFor={inputId}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#092E69] hover:bg-white cursor-pointer transition-colors"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Replace
                    </label>
                    <button
                      type="button"
                      onClick={() => handleClear(slot)}
                      aria-label={`Remove ${spec.shortTitle}`}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-white cursor-pointer transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {state.status === 'error' && (
                <div className="flex min-h-[82px] flex-col justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-red-800">{spec.buttonLabel}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-red-700">
                        {state.error}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-red-200 pt-1.5">
                    <label
                      htmlFor={inputId}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-[#092E69] border border-red-200 hover:border-[#079D8B] cursor-pointer transition-colors"
                    >
                      Try again
                    </label>
                    <button
                      type="button"
                      onClick={() => handleClear(slot)}
                      aria-label={`Clear ${spec.shortTitle} error`}
                      className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
