import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Fingerprint,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { MobileThumbprintPad, type VerifiedThumbprintResult } from './MobileThumbprintPad';
import {
  ALL_NURSE_DOC_KEYS,
  NURSE_OFFICIAL_DOCUMENTS,
  areAllNurseDocsAcknowledged,
  type NurseComplianceMeta,
  type NurseDocKey,
} from '../utils/nurseOnboardingDocs';
import { downloadNurseOnboardingPdf } from '../utils/nurseOnboardingPdf';
import type { FingerOption } from '../utils/recruitmentDocs';

export interface NurseSignedPacketResult {
  packet_reference: string;
  signed_at: string;
  fingerprint_digest: string;
  admin_sms_sent: boolean;
  packet: NurseComplianceMeta;
}

interface NurseOnboardingPacketSignProps {
  mode: 'sign';
  applicationReference: string;
  nursePacketToken: string;
  applicantName: string;
  phone: string;
  email?: string | null;
  qualifications: string;
  onSubmitted: (result: NurseSignedPacketResult) => void;
}

interface NurseOnboardingPacketPortalProps {
  mode: 'portal';
  applicantName?: string;
}

type NurseOnboardingPacketProps =
  | NurseOnboardingPacketSignProps
  | NurseOnboardingPacketPortalProps;

export const NurseOnboardingPacket: React.FC<NurseOnboardingPacketProps> = (props) => {
  const [activeDocKey, setActiveDocKey] = useState<NurseDocKey>('code_of_conduct');
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  // Signing state (used only when mode === 'sign')
  const [acked, setAcked] = useState<Record<NurseDocKey, boolean>>({
    code_of_conduct: false,
    mou_undertaking: false,
    individual_care_plan: false,
  });
  const [fullNameConfirmed, setFullNameConfirmed] = useState(
    props.mode === 'sign' ? props.applicantName : ''
  );
  const [nmcPin, setNmcPin] = useState('');
  const [ghanaCardNumber, setGhanaCardNumber] = useState('');
  const [selectedFinger, setSelectedFinger] = useState<FingerOption>('Right Thumb');
  const [thumbprint, setThumbprint] = useState<VerifiedThumbprintResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDoc =
    NURSE_OFFICIAL_DOCUMENTS.find((d) => d.key === activeDocKey) || NURSE_OFFICIAL_DOCUMENTS[0];
  const allAcked = areAllNurseDocsAcknowledged(acked);
  const ackCount = ALL_NURSE_DOC_KEYS.filter((k) => acked[k]).length;

  const handleToggleAck = (key: NurseDocKey) => {
    setAcked((prev) => ({ ...prev, [key]: !prev[key] }));
    if (error) setError(null);
  };

  const handleSelectTab = (key: NurseDocKey) => {
    setActiveDocKey(key);
    setShowPdfPreview(false);
  };

  const handleSubmitPacket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (props.mode !== 'sign') return;
    setError(null);

    if (!allAcked) {
      setError('Please read and accept all 3 official Nursing Department documents before signing.');
      return;
    }
    if (!fullNameConfirmed.trim() || fullNameConfirmed.trim().length < 2) {
      setError('Please confirm your full name before submitting.');
      return;
    }
    if (!thumbprint || !thumbprint.dataUrl) {
      setError('Please complete the on-screen thumbprint verification before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/recruitment/nurse-packet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          application_reference: props.applicationReference,
          nurse_packet_token: props.nursePacketToken,
          acknowledged_docs: acked,
          full_name_confirmed: fullNameConfirmed.trim(),
          nmc_pin: nmcPin.trim() || null,
          ghana_card_number: ghanaCardNumber.trim() || null,
          finger_label: thumbprint.fingerLabel,
          fingerprint_data_url: thumbprint.dataUrl,
          thumbprint_metrics: thumbprint.metrics,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit signed nursing documents. Please try again.');
        return;
      }

      props.onSubmitted({
        packet_reference: data.packet_reference,
        signed_at: data.signed_at,
        fingerprint_digest: data.fingerprint_digest,
        admin_sms_sent: Boolean(data.admin_sms_sent),
        packet: data.packet,
      });
    } catch {
      setError('Network error submitting your signed nursing packet. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner header */}
      <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#079D8B] shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-[#092E69]">
              {props.mode === 'sign'
                ? 'Nursing Department Documents — Read & Sign with Thumbprint'
                : 'Official Nursing Department Documents'}
            </h3>
          </div>
          {props.mode === 'sign' && (
            <span className="inline-flex items-center rounded-md bg-white border border-[#079D8B]/40 px-2.5 py-1 text-[11px] font-bold text-[#057D6E] tabular-nums">
              {ackCount} / 3 Accepted
            </span>
          )}
        </div>
        <p className="text-xs leading-relaxed text-slate-700">
          {props.mode === 'sign' ? (
            <>
              Application <strong className="font-mono text-[#092E69]">{props.applicationReference}</strong>{' '}
              saved. Before finalizing, please carefully read all <strong>3 Nursing Department PDFs</strong>{' '}
              below, confirm each document, and sign off with your thumbprint. This packet will be
              submitted <strong>directly through the portal</strong> to{' '}
              <strong className="text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> — no hardcopy needed.
            </>
          ) : (
            <>
              Reference copies of the 3 official ELIS-McCORNIEL CONSULT LTD Nursing Department
              policies and care plan standard. Read online or download the original PDFs anytime.
            </>
          )}
        </p>
      </div>

      {/* Document selector tabs */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {NURSE_OFFICIAL_DOCUMENTS.map((doc) => {
          const active = doc.key === activeDocKey;
          const isAcked = acked[doc.key];
          return (
            <button
              key={doc.key}
              type="button"
              onClick={() => handleSelectTab(doc.key)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                active
                  ? 'border-[#092E69] bg-[#092E69] text-white shadow-sm'
                  : isAcked
                    ? 'border-[#079D8B]/50 bg-[#F2FBF9] text-[#092E69] hover:border-[#079D8B]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#079D8B]/50 hover:bg-[#F3F7FA]'
              }`}
            >
              <div className="min-w-0">
                <p
                  className={`text-[10px] font-bold uppercase tracking-wide ${
                    active ? 'text-[#F3DB16]' : 'text-[#079D8B]'
                  }`}
                >
                  Document {doc.order} · {doc.pageCount}p PDF
                </p>
                <p className="truncate text-xs font-bold">{doc.shortTitle}</p>
              </div>
              {props.mode === 'sign' && isAcked ? (
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    active ? 'bg-[#079D8B] text-white' : 'bg-[#079D8B] text-white'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </span>
              ) : (
                <FileText
                  className={`h-4 w-4 shrink-0 ${active ? 'text-white/80' : 'text-slate-400'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Document Reader */}
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-[#F3F7FA] px-5 py-4">
          <div className="space-y-0.5 min-w-0">
            <h4 className="text-sm sm:text-base font-bold text-[#092E69]">{activeDoc.title}</h4>
            <p className="text-xs text-slate-600">{activeDoc.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPdfPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:border-[#079D8B] hover:text-[#079D8B] transition-colors cursor-pointer"
            >
              {showPdfPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPdfPreview ? 'Show Text View' : 'Preview PDF'}</span>
            </button>
            <a
              href={activeDoc.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:border-[#079D8B] hover:text-[#079D8B] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open PDF</span>
            </a>
            <a
              href={activeDoc.pdfUrl}
              download={activeDoc.pdfFileName}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-[#F3DB16]" />
              <span>Download</span>
            </a>
          </div>
        </div>

        {showPdfPreview ? (
          <div className="bg-slate-100 p-2 sm:p-4">
            <iframe
              src={activeDoc.pdfUrl}
              title={activeDoc.title}
              className="h-[520px] w-full rounded-lg border border-slate-300 bg-white"
            />
          </div>
        ) : (
          <div className="max-h-[460px] overflow-y-auto px-5 py-5 space-y-5 text-xs sm:text-[13px] leading-relaxed text-slate-700">
            {activeDoc.sections.map((section) => (
              <section key={section.heading} className="space-y-2">
                <h5 className="text-xs sm:text-sm font-bold text-[#092E69] border-b border-slate-100 pb-1">
                  {section.heading}
                </h5>
                {section.paragraphs?.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
                {section.bullets && (
                  <ul className="space-y-1.5 pl-4 list-disc marker:text-[#079D8B]">
                    {section.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.table && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 mt-2">
                    <table className="w-full text-left text-[11px] sm:text-xs">
                      <thead className="bg-[#092E69] text-white">
                        <tr>
                          {section.table.headers.map((h) => (
                            <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#F3F7FA]/60' : 'bg-white'}>
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`px-3 py-2 align-top ${
                                  cIdx === 0 ? 'font-bold text-[#092E69] whitespace-nowrap' : ''
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        {/* Per-document acceptance checkbox (sign mode only) */}
        {props.mode === 'sign' && (
          <div className="border-t border-slate-200 bg-[#F3F7FA] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <label className="flex items-start gap-2.5 text-xs font-medium text-slate-800 cursor-pointer flex-1">
              <input
                type="checkbox"
                checked={acked[activeDoc.key]}
                onChange={() => handleToggleAck(activeDoc.key)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#079D8B] accent-[#079D8B]"
              />
              <span>{activeDoc.checkboxLabel}</span>
            </label>
            {activeDoc.order < 3 && (
              <button
                type="button"
                onClick={() => {
                  const next = NURSE_OFFICIAL_DOCUMENTS.find((d) => d.order === activeDoc.order + 1);
                  if (next) handleSelectTab(next.key);
                }}
                className="shrink-0 rounded-lg bg-[#092E69] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
              >
                Next Document ({activeDoc.order + 1}/3)
              </button>
            )}
          </div>
        )}
      </article>

      {/* Sign-off summary & Thumbprint pad (sign mode only) */}
      {props.mode === 'sign' && (
        <form onSubmit={handleSubmitPacket} className="space-y-5">
          {/* Quick checklist showing all 3 acknowledgments */}
          <div className="rounded-xl border border-slate-200 bg-[#F3F7FA] p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
              Declaration Checklist (All 3 Required)
            </p>
            <div className="space-y-2">
              {NURSE_OFFICIAL_DOCUMENTS.map((doc) => (
                <label
                  key={doc.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs cursor-pointer hover:border-[#079D8B]/60"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={acked[doc.key]}
                      onChange={() => handleToggleAck(doc.key)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-[#079D8B] accent-[#079D8B]"
                    />
                    <span className="font-semibold text-[#092E69] truncate">
                      {doc.order}. {doc.title}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[11px] font-bold ${
                      acked[doc.key] ? 'text-[#057D6E]' : 'text-amber-700'
                    }`}
                  >
                    {acked[doc.key] ? 'Accepted' : 'Pending'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Identity confirmation fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="nurse-confirm-name"
                className="block text-xs font-semibold text-[#092E69] mb-1.5"
              >
                Confirmed Full Name *
              </label>
              <input
                id="nurse-confirm-name"
                type="text"
                required
                value={fullNameConfirmed}
                onChange={(e) => setFullNameConfirmed(e.target.value)}
                placeholder="Type your full name"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#079D8B] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="nurse-nmc-pin"
                className="block text-xs font-semibold text-[#092E69] mb-1.5"
              >
                NMC PIN (Recommended)
              </label>
              <input
                id="nurse-nmc-pin"
                type="text"
                value={nmcPin}
                onChange={(e) => setNmcPin(e.target.value)}
                placeholder="e.g. NMC-..."
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#079D8B] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="nurse-ghana-card"
                className="block text-xs font-semibold text-[#092E69] mb-1.5"
              >
                Ghana Card Number (Optional)
              </label>
              <input
                id="nurse-ghana-card"
                type="text"
                value={ghanaCardNumber}
                onChange={(e) => setGhanaCardNumber(e.target.value)}
                placeholder="GHA-XXXXXXXXX-X"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#079D8B] focus:outline-none"
              />
            </div>
          </div>

          {/* Thumbprint capture */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#092E69]">
              <Fingerprint className="h-4 w-4 text-[#079D8B]" />
              <span>Thumbprint Sign-Off (Submitted Electronically — No Hardcopy)</span>
            </div>
            <MobileThumbprintPad
              seedText={`${props.applicationReference}|${fullNameConfirmed.trim() || props.applicantName}`}
              selectedFinger={selectedFinger}
              onSelectFinger={setSelectedFinger}
              captured={thumbprint}
              onCapture={setThumbprint}
              disabled={submitting}
              readyLabel="Ready to Submit Nursing Packet"
              caption="Your verified thumb impression captures contact shape and stability metadata together with a server-computed SHA-256 verification digest inside your signed Nursing Department Compliance PDF. No hardcopy submission required."
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4">
            <div className="flex items-start gap-2 text-xs text-slate-700">
              <ClipboardCheck className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
              <span>
                Once submitted, your signed nursing packet is delivered immediately to the{' '}
                <strong className="text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> Admin Portal
                and management is alerted via SMS.
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting || !allAcked || !thumbprint}
              className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-lg bg-[#079D8B] px-5 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#057D6E] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Submitting Signed Packet...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Submit Signed Nursing Packet</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Convenience download grid in portal mode */}
      {props.mode === 'portal' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {NURSE_OFFICIAL_DOCUMENTS.map((doc) => (
            <a
              key={doc.key}
              href={doc.pdfUrl}
              download={doc.pdfFileName}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-[#079D8B] hover:bg-[#F2FBF9] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#079D8B]">PDF · {doc.pageCount} pages</p>
                <p className="text-xs font-bold text-[#092E69] truncate">{doc.shortTitle}</p>
              </div>
              <Download className="h-4 w-4 text-[#092E69] shrink-0" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

interface DownloadNursePacketButtonProps {
  applicationReference: string;
  applicantName: string;
  phone: string;
  email?: string | null;
  qualifications: string;
  packet: NurseComplianceMeta;
  companyName?: string;
  managerName?: string;
  className?: string;
  label?: string;
}

export const DownloadNursePacketButton: React.FC<DownloadNursePacketButtonProps> = ({
  applicationReference,
  applicantName,
  phone,
  email,
  qualifications,
  packet,
  companyName,
  managerName,
  className,
  label = 'Download Signed Nursing PDF',
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      await downloadNurseOnboardingPdf({
        applicationReference,
        applicantName,
        phone,
        email,
        qualifications,
        packet,
        companyName,
        managerName,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleDownload()}
      className={
        className ||
        'inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer'
      }
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 text-[#F3DB16]" />}
      <span>{label}</span>
    </button>
  );
};
