import React, { useState } from 'react';
import { Loader2, Trash2, AlertTriangle } from 'lucide-react';
import { authorizedFetch } from '../lib/supabase';

export type AdminDeletableEntity =
  | 'patients'
  | 'service_requests'
  | 'care_arrangements'
  | 'staff_profiles'
  | 'professional_assignments'
  | 'shifts'
  | 'clinical_reports'
  | 'service_completion_submissions'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'professional_payments'
  | 'recruitment_applications'
  | 'media_assets'
  | 'document_records'
  | 'sms_outbox'
  | 'contact_enquiries';

interface AdminDeleteButtonProps {
  entity: AdminDeletableEntity;
  recordId: string;
  recordLabel: string;
  warningText?: string;
  variant?: 'inline' | 'button';
  buttonLabel?: string;
  onDeleted: (id: string) => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const AdminDeleteButton: React.FC<AdminDeleteButtonProps> = ({
  entity,
  recordId,
  recordLabel,
  warningText,
  variant = 'inline',
  buttonLabel = 'Delete',
  onDeleted,
  onNotify,
}) => {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await authorizedFetch(`/api/admin/records/${entity}/${encodeURIComponent(recordId)}`, {
        method: 'DELETE',
      });
      const rawText = await res.text();
      let payload: { error?: string; deleted?: boolean } = {};
      if (rawText) {
        try {
          payload = JSON.parse(rawText) as typeof payload;
        } catch {
          payload = {};
        }
      }
      if (!res.ok) {
        const message =
          payload.error || `Unable to delete record (HTTP ${res.status}). Please try again.`;
        setError(message);
        onNotify(message, 'err');
        return;
      }
      setOpen(false);
      onNotify(`${recordLabel} permanently deleted.`);
      onDeleted(recordId);
    } catch {
      const msg = 'Network error deleting record. Please check your connection.';
      setError(msg);
      onNotify(msg, 'err');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={
          variant === 'button'
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap'
            : 'inline-flex items-center gap-1 text-red-700 font-semibold hover:underline cursor-pointer whitespace-nowrap'
        }
        aria-label={`Delete ${recordLabel}`}
      >
        <Trash2 className="h-3.5 w-3.5 shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-modal-title-${recordId}`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-2xl space-y-4 text-left">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3
                  id={`delete-modal-title-${recordId}`}
                  className="text-base font-bold text-[#092E69]"
                >
                  Permanently Delete Record
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  Are you sure you want to permanently delete{' '}
                  <strong className="font-bold text-[#092E69]">{recordLabel}</strong>? This action
                  removes the record immediately from the database and cannot be undone.
                </p>
              </div>
            </div>

            {warningText && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
                {warningText}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
