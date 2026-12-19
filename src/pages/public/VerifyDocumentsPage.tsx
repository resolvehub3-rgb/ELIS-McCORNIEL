import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileBadge2,
  FileCheck2,
  FileText,
  IdCard,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import {
  FingerprintCapturePad,
  type CapturedFingerprintResult,
} from '../../components/FingerprintCapturePad';
import { formatGhanaDateTime } from '../../utils/healthcare';
import {
  getFilenameFromStoragePath,
  type FingerOption,
} from '../../utils/recruitmentDocs';
import { downloadVerifiedDocumentsPdf } from '../../utils/verifiedDocPdf';

interface VerificationPacket {
  application: {
    id: string;
    application_reference: string;
    applicant_name: string;
    profession: string;
    phone: string;
    email: string | null;
    qualifications: string;
    approved_at: string | null;
  };
  verification: {
    verification_reference: string;
    status: 'pending' | 'verified' | 'expired';
    expires_at: string | null;
    approval_note: string | null;
    verification_form_path: string | null;
    verification_form_name: string | null;
    verification_form_url: string | null;
    finger_label: string | null;
    full_name_confirmed: string | null;
    fingerprint_digest: string | null;
    fingerprint_data_url: string | null;
    verified_at: string | null;
  };
  submitted_documents: {
    cv_path: string | null;
    cv_url: string | null;
    licence_path: string | null;
    licence_url: string | null;
    passport_path: string | null;
    passport_url: string | null;
    legacy_path: string | null;
    legacy_url: string | null;
  };
  company: {
    company_name: string;
    manager_name: string;
  };
}

interface VerifyDocumentsPageProps {
  onNavigate: (path: string) => void;
}

export const VerifyDocumentsPage: React.FC<VerifyDocumentsPageProps> = ({ onNavigate }) => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [packet, setPacket] = useState<VerificationPacket | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedFinger, setSelectedFinger] = useState<FingerOption>('Right Thumb');
  const [captured, setCaptured] = useState<CapturedFingerprintResult | null>(null);
  const [fullNameConfirmed, setFullNameConfirmed] = useState('');
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('No verification token was found in this link. Please open the exact link from your approval SMS.');
      setLoading(false);
      return;
    }

    const loadPacket = async () => {
      try {
        const res = await fetch(
          `/api/recruitment/verification-info?token=${encodeURIComponent(token)}`
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'This verification link is invalid or expired.');
        } else {
          const typed = data as VerificationPacket;
          setPacket(typed);
          setFullNameConfirmed(
            typed.verification.full_name_confirmed || typed.application.applicant_name
          );
        }
      } catch {
        setError('Unable to reach the verification service. Please check your connection and try again.');
      } finally {
        setLoading(false);
      }
    };

    void loadPacket();
  }, [token]);

  const handleCompleteVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packet) return;
    setSubmitError(null);

    if (!fullNameConfirmed.trim()) {
      setSubmitError('Please confirm your full name before completing verification.');
      return;
    }
    if (!declarationAccepted) {
      setSubmitError('Please tick the declaration confirming your review of the documents.');
      return;
    }
    if (!captured) {
      setSubmitError('Please complete the on-screen fingerprint scan before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/recruitment/verify-fingerprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          finger_label: captured.fingerLabel,
          full_name_confirmed: fullNameConfirmed.trim(),
          declaration_accepted: true,
          fingerprint_data_url: captured.dataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Unable to complete fingerprint verification.');
      } else {
        setPacket((prev) =>
          prev
            ? {
                ...prev,
                verification: {
                  ...prev.verification,
                  status: 'verified',
                  verification_reference:
                    data.verification.verification_reference ||
                    prev.verification.verification_reference,
                  finger_label: data.verification.finger_label,
                  full_name_confirmed: data.verification.full_name_confirmed,
                  fingerprint_digest: data.verification.fingerprint_digest,
                  fingerprint_data_url: data.verification.fingerprint_data_url,
                  verified_at: data.verification.verified_at,
                },
              }
            : prev
        );
      }
    } catch {
      setSubmitError('Network error saving your fingerprint verification. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!packet || packet.verification.status !== 'verified') return;
    setDownloadingPdf(true);
    try {
      await downloadVerifiedDocumentsPdf({
        applicationReference: packet.application.application_reference,
        verificationReference: packet.verification.verification_reference,
        applicantName: packet.application.applicant_name,
        profession: packet.application.profession,
        phone: packet.application.phone,
        email: packet.application.email,
        qualifications: packet.application.qualifications,
        approvedAt: packet.application.approved_at,
        verifiedAt: packet.verification.verified_at || new Date().toISOString(),
        fingerLabel: packet.verification.finger_label || 'Right Thumb',
        fullNameConfirmed:
          packet.verification.full_name_confirmed || packet.application.applicant_name,
        fingerprintDigest: packet.verification.fingerprint_digest || '',
        fingerprintDataUrl: packet.verification.fingerprint_data_url,
        verificationFormName: packet.verification.verification_form_name,
        verificationFormPath: packet.verification.verification_form_path,
        approvalNote: packet.verification.approval_note,
        submittedDocuments: {
          cvPath: packet.submitted_documents.cv_path,
          licencePath: packet.submitted_documents.licence_path,
          passportPath: packet.submitted_documents.passport_path,
          legacyPath: packet.submitted_documents.legacy_path,
        },
        companyName: packet.company.company_name,
        managerName: packet.company.manager_name,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const isVerified = packet?.verification.status === 'verified';

  const submittedDocItems = packet
    ? [
        packet.submitted_documents.cv_path
          ? {
              key: 'cv',
              label: 'CV (Word Document)',
              path: packet.submitted_documents.cv_path,
              url: packet.submitted_documents.cv_url,
              Icon: FileText,
            }
          : null,
        packet.submitted_documents.licence_path
          ? {
              key: 'licence',
              label: 'Licence (PDF)',
              path: packet.submitted_documents.licence_path,
              url: packet.submitted_documents.licence_url,
              Icon: FileBadge2,
            }
          : null,
        packet.submitted_documents.passport_path
          ? {
              key: 'passport',
              label: 'Passport',
              path: packet.submitted_documents.passport_path,
              url: packet.submitted_documents.passport_url,
              Icon: IdCard,
            }
          : null,
        packet.submitted_documents.legacy_path
          ? {
              key: 'legacy',
              label: 'Supporting Document',
              path: packet.submitted_documents.legacy_path,
              url: packet.submitted_documents.legacy_url,
              Icon: FileText,
            }
          : null,
      ].filter((item): item is NonNullable<typeof item> => item !== null)
    : [];

  return (
    <div className="min-h-screen bg-[#F3F7FA] py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Website
          </a>
          <BrandMark companyName={packet?.company.company_name} compact />
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 border-t-4 border-t-[#079D8B] bg-white shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 px-6 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#079D8B]" />
              <p className="text-sm font-semibold text-[#092E69]">
                Loading your approved verification packet...
              </p>
            </div>
          ) : error || !packet ? (
            <div className="flex flex-col items-center justify-center gap-4 py-14 px-6 text-center">
              <AlertCircle className="h-10 w-10 text-red-600" />
              <div className="space-y-1 max-w-md">
                <h1 className="text-xl font-bold text-[#092E69]">Verification Link Unavailable</h1>
                <p className="text-sm text-slate-600">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/careers')}
                className="rounded-lg bg-[#092E69] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                Return to Careers Portal
              </button>
            </div>
          ) : (
            <div className="p-6 sm:p-8 space-y-7">
              {/* Header Banner */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#079D8B]">
                    {packet.company.company_name} · Approved Recruitment Verification
                  </p>
                  <h1 className="text-2xl font-bold text-[#092E69]">
                    {isVerified
                      ? 'Documents & Fingerprint Verified'
                      : 'Verify Your Approved Documents'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Application{' '}
                    <strong className="font-mono text-[#092E69]">
                      {packet.application.application_reference}
                    </strong>{' '}
                    · Certificate{' '}
                    <strong className="font-mono text-[#092E69]">
                      {packet.verification.verification_reference}
                    </strong>
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    isVerified
                      ? 'border-[#079D8B]/50 bg-[#F2FBF9] text-[#079D8B]'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  {isVerified ? 'Verified & Ready to Print' : 'Awaiting Fingerprint'}
                </span>
              </div>

              {/* Applicant Details */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-[#F3F7FA] p-4 sm:grid-cols-3 text-xs">
                <div>
                  <p className="text-slate-500">Applicant Name</p>
                  <p className="font-bold text-[#092E69] mt-0.5">
                    {packet.application.applicant_name}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Profession / Role</p>
                  <p className="font-bold text-[#092E69] mt-0.5 capitalize">
                    {packet.application.profession}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Approval Date</p>
                  <p className="font-bold text-[#092E69] mt-0.5">
                    {formatGhanaDateTime(packet.application.approved_at)}
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-slate-500">Qualifications &amp; Registration / PIN</p>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {packet.application.qualifications}
                  </p>
                </div>
                {packet.verification.approval_note && (
                  <div className="sm:col-span-3 border-t border-slate-200 pt-2.5">
                    <p className="text-slate-500">Management Note</p>
                    <p className="text-slate-700 mt-0.5">{packet.verification.approval_note}</p>
                  </div>
                )}
              </div>

              {/* Official Verification Form Uploaded by Admin */}
              <div className="rounded-xl border border-[#092E69]/20 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF1FA] text-[#092E69] shrink-0">
                      <FileCheck2 className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-[#092E69]">
                        Official Verification Form ({packet.company.company_name})
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {packet.verification.verification_form_name ||
                          (packet.verification.verification_form_path
                            ? getFilenameFromStoragePath(packet.verification.verification_form_path)
                            : 'Verification form upload pending from management.')}
                      </p>
                    </div>
                  </div>
                  {packet.verification.verification_form_url ? (
                    <a
                      href={packet.verification.verification_form_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors"
                    >
                      <span>Open Verification Form</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
                      No file attached yet
                    </span>
                  )}
                </div>
              </div>

              {/* Submitted Documents Checklist */}
              {submittedDocItems.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
                    Your Submitted Documents on File
                  </h2>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {submittedDocItems.map(({ key, label, path, url, Icon }) => (
                      <div
                        key={key}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3"
                      >
                        <div className="flex items-start gap-2">
                          <Icon className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#092E69]">{label}</p>
                            <p className="truncate text-[11px] text-slate-500">
                              {getFilenameFromStoragePath(path)}
                            </p>
                          </div>
                        </div>
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#079D8B] hover:underline"
                          >
                            View file <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Verified Success + Download PDF Certificate OR Fingerprint Verification Form */}
              {isVerified ? (
                <div className="rounded-2xl border-2 border-[#079D8B] bg-[#F2FBF9] p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row items-center gap-5">
                    {packet.verification.fingerprint_data_url && (
                      <div className="shrink-0 overflow-hidden rounded-xl border border-[#079D8B]/50 bg-white p-1.5 shadow-sm">
                        <img
                          src={packet.verification.fingerprint_data_url}
                          alt="Verified digital fingerprint impression"
                          className="h-32 w-28 object-contain"
                        />
                      </div>
                    )}
                    <div className="flex-1 space-y-2 text-center sm:text-left">
                      <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#079D8B]">
                        <CheckCircle2 className="h-5 w-5" />
                        <span>Fingerprint Verification Completed</span>
                      </div>
                      <p className="text-sm text-slate-700">
                        Verified by <strong>{packet.verification.full_name_confirmed}</strong> using{' '}
                        <strong>{packet.verification.finger_label}</strong> on{' '}
                        <strong>
                          {formatGhanaDateTime(packet.verification.verified_at)} (Africa/Accra)
                        </strong>
                        .
                      </p>
                      {packet.verification.fingerprint_digest && (
                        <p className="break-all font-mono text-[10px] text-slate-500 bg-white/80 rounded-lg border border-[#079D8B]/20 px-3 py-1.5">
                          SHA-256: {packet.verification.fingerprint_digest}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 border-t border-[#079D8B]/20 pt-4 print:hidden">
                    <button
                      type="button"
                      disabled={downloadingPdf}
                      onClick={() => void handleDownloadPdf()}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {downloadingPdf ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#092E69]/30 bg-white px-5 py-3 text-sm font-semibold text-[#092E69] hover:bg-[#EAF1FA] transition-colors cursor-pointer"
                    >
                      <Printer className="h-4 w-4" />
                      <span>Print Page</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleCompleteVerification}
                  className="space-y-5 border-t border-slate-200 pt-6"
                >
                  <div>
                    <h2 className="text-lg font-bold text-[#092E69]">
                      On-Screen Fingerprint Verification
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      Review the verification form above, confirm your full name, and capture your
                      on-screen fingerprint below to unlock your downloadable verified PDF.
                    </p>
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
                    >
                      <AlertCircle className="h-5 w-5 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <FingerprintCapturePad
                    seedText={`${packet.application.application_reference}|${packet.verification.verification_reference}|${fullNameConfirmed}`}
                    selectedFinger={selectedFinger}
                    onSelectFinger={setSelectedFinger}
                    captured={captured}
                    onCapture={setCaptured}
                    disabled={submitting}
                  />

                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label
                        htmlFor="verify-fullname"
                        className="block text-xs font-semibold text-[#092E69] mb-1.5"
                      >
                        2. Confirm Full Name *
                      </label>
                      <input
                        id="verify-fullname"
                        type="text"
                        required
                        value={fullNameConfirmed}
                        onChange={(e) => setFullNameConfirmed(e.target.value)}
                        placeholder="Type your full legal name"
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                      />
                    </div>

                    <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F3F7FA] p-4 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={declarationAccepted}
                        onChange={(e) => setDeclarationAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#079D8B] focus:ring-[#079D8B]"
                      />
                      <span>
                        I confirm that I have reviewed my approved verification form and supporting
                        documents for <strong>{packet.company.company_name}</strong>, and that the
                        information provided is accurate.
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#079D8B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#057D6E] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>
                      {submitting
                        ? 'Completing Verification...'
                        : 'Complete Fingerprint Verification'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
