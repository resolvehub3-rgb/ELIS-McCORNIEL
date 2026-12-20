import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileSignature,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  MobileThumbprintPad,
  type VerifiedThumbprintResult,
} from './MobileThumbprintPad';
import { authorizedFetch } from '../lib/supabase';
import type { ClientAgreementRecord } from '../types/database';
import type { FingerOption } from '../utils/recruitmentDocs';
import {
  MARITAL_STATUS_OPTIONS,
  MOU_CONCLUSION_CLAUSES,
  MOU_FEEDING_LIVE_IN_OPTIONS,
  MOU_FEEDING_LIVE_OUT_OPTIONS,
  MOU_GENDER_OPTIONS,
  MOU_HOSPITAL_SHIFT_OPTIONS,
  MOU_SHIFT_OPTIONS,
  MOU_WORKING_DAYS_OPTIONS,
  TITLE_OPTIONS,
  buildAgreementWhatsAppMessage,
  buildEmptyAgreementData,
  calculateAgeFromDob,
  formatMouTermsSummary,
  getMouFeedingMeta,
  validateAgreementMouSection,
  validateAgreementSectionAB,
  validateClientAgreementComplete,
  type ApplicantInfo,
  type ClientAgreementFormData,
  type MouFeedingOption,
  type MouHospitalShiftOption,
  type MouPreferredGenderOption,
  type MouShiftOption,
  type MouWorkingDaysOption,
  type TitleOption,
} from '../utils/clientAgreement';
import { downloadClientAgreementPdf } from '../utils/clientAgreementPdf';
import { buildWhatsAppDeepLink } from '../utils/complianceAndWhatsapp';
import { formatGhanaDateTime } from '../utils/healthcare';

interface ClientRegistrationAgreementFormProps {
  agreement: ClientAgreementRecord;
  companyWhatsapp: string | null;
  companyName: string;
  onAgreementUpdated: (updated: ClientAgreementRecord) => void;
}

type AgreementStep = 1 | 2 | 3;

function mergeInitialData(raw: Record<string, unknown> | null | undefined): ClientAgreementFormData {
  const base = buildEmptyAgreementData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ClientAgreementFormData>;
  return {
    applicant1: { ...base.applicant1, ...(r.applicant1 || {}) },
    applicant2: { ...base.applicant2, ...(r.applicant2 || {}) },
    client: { ...base.client, ...(r.client || {}) },
    contractDate: { ...base.contractDate, ...(r.contractDate || {}) },
    terms: { ...base.terms, ...(r.terms || {}) },
    conclusionAccepted: Boolean(r.conclusionAccepted),
    signatories: {
      applicant1: { ...base.signatories.applicant1, ...(r.signatories?.applicant1 || {}) },
      applicant2: { ...base.signatories.applicant2, ...(r.signatories?.applicant2 || {}) },
      representative: { ...base.signatories.representative, ...(r.signatories?.representative || {}) },
      witness: { ...base.signatories.witness, ...(r.signatories?.witness || {}) },
    },
  };
}

const TickBox: React.FC<{ checked: boolean; rounded?: boolean }> = ({
  checked,
  rounded = false,
}) => (
  <span
    aria-hidden="true"
    className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center border transition-all ${
      rounded ? 'rounded-full' : 'rounded-[4px]'
    } ${
      checked
        ? 'border-[#079D8B] bg-[#079D8B] text-white'
        : 'border-slate-300 bg-white text-transparent'
    }`}
  >
    <Check className="h-3 w-3 stroke-[3]" />
  </span>
);

export const ClientRegistrationAgreementForm: React.FC<ClientRegistrationAgreementFormProps> = ({
  agreement,
  companyWhatsapp,
  companyName,
  onAgreementUpdated,
}) => {
  const [step, setStep] = useState<AgreementStep>(1);
  const [data, setData] = useState<ClientAgreementFormData>(() =>
    mergeInitialData(agreement.agreement_data)
  );
  const [selectedFinger, setSelectedFinger] = useState<FingerOption>(
    (agreement.finger_label as FingerOption) || 'Right Thumb'
  );
  const [capturedPrint, setCapturedPrint] = useState<VerifiedThumbprintResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [latestWhatsappUrl, setLatestWhatsappUrl] = useState<string | null>(null);
  const [ownerSmsNote, setOwnerSmsNote] = useState<string | null>(null);

  const isSigned = agreement.status === 'verified_signed';

  const signedData = useMemo(
    () => (isSigned ? mergeInitialData(agreement.agreement_data) : data),
    [agreement.agreement_data, data, isSigned]
  );

  const computedWhatsappUrl = useMemo(() => {
    if (latestWhatsappUrl) return latestWhatsappUrl;
    if (!isSigned || !companyWhatsapp || !agreement.fingerprint_digest) return null;
    const msg = buildAgreementWhatsAppMessage({
      agreementReference: agreement.agreement_reference,
      data: signedData,
      fingerLabel: agreement.finger_label || 'Right Thumb',
      fingerprintDigest: agreement.fingerprint_digest,
      signedAtDisplay: agreement.signed_at
        ? formatGhanaDateTime(agreement.signed_at)
        : new Date().toLocaleString('en-GB'),
      companyName,
    });
    return buildWhatsAppDeepLink(companyWhatsapp, msg);
  }, [
    agreement.agreement_reference,
    agreement.finger_label,
    agreement.fingerprint_digest,
    agreement.signed_at,
    companyName,
    companyWhatsapp,
    isSigned,
    latestWhatsappUrl,
    signedData,
  ]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const m = agreement.fingerprint_metrics as Record<string, unknown> | null;
      const shapeSummary =
        m && m.contactWidthPx && m.contactHeightPx
          ? `${m.contactWidthPx}×${m.contactHeightPx} px · Stability ${m.stabilityScore || 95}%`
          : null;
      await downloadClientAgreementPdf({
        agreementReference: agreement.agreement_reference,
        data: signedData,
        fingerLabel: agreement.finger_label,
        fingerprintDataUrl: agreement.fingerprint_data_url,
        fingerprintDigest: agreement.fingerprint_digest,
        signedAt: agreement.signed_at,
        shapeSummary,
        companyName,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleWhatsappClick = () => {
    void authorizedFetch('/api/family/agreement/mark-whatsapp-sent', {
      method: 'POST',
      body: JSON.stringify({ agreement_id: agreement.id }),
    }).catch(() => {});
  };

  const updateApplicant = (
    key: 'applicant1' | 'applicant2',
    patch: Partial<ApplicantInfo>
  ) => {
    setData((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
      signatories:
        key === 'applicant1' && patch.name !== undefined && !prev.signatories.applicant1.signature
          ? {
              ...prev.signatories,
              applicant1: { ...prev.signatories.applicant1, name: patch.name },
            }
          : key === 'applicant2' && patch.name !== undefined
            ? {
                ...prev.signatories,
                applicant2: { ...prev.signatories.applicant2, name: patch.name },
              }
            : prev.signatories,
    }));
    if (error) setError(null);
  };

  const handleNextFromStep1 = () => {
    const check = validateAgreementSectionAB(data);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextFromStep2 = () => {
    const check = validateAgreementMouSection(data);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError(null);
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShiftSelect = (shift: MouShiftOption) => {
    const feedingMeta = getMouFeedingMeta(data.terms.feeding_arrangement);
    const shouldClearFeeding = feedingMeta && feedingMeta.group !== shift;
    setData((prev) => ({
      ...prev,
      terms: {
        ...prev.terms,
        shift_required: shift,
        feeding_arrangement: shouldClearFeeding ? '' : prev.terms.feeding_arrangement,
      },
    }));
    if (error) setError(null);
  };

  const handleSubmitAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const check = validateClientAgreementComplete(data);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    if (!capturedPrint) {
      setError('Please complete mobile thumbprint verification before submitting the agreement.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authorizedFetch('/api/family/agreement/submit', {
        method: 'POST',
        body: JSON.stringify({
          agreement_id: agreement.id,
          agreement_data: data,
          finger_label: capturedPrint.fingerLabel,
          fingerprint_data_url: capturedPrint.dataUrl,
          fingerprint_metrics: capturedPrint.metrics,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Unable to submit agreement. Please try again.');
        return;
      }

      if (json.whatsapp_url) {
        setLatestWhatsappUrl(json.whatsapp_url);
      }
      setOwnerSmsNote(
        json.owner_sms_dispatched
          ? 'The company owner has been notified via SMS and admin portal.'
          : 'Your signed agreement is saved and visible to administration.'
      );
      onAgreementUpdated(json.agreement as ClientAgreementRecord);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error submitting agreement. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // SIGNED / VERIFIED CONFIRMATION STATE
  // =========================================================================
  if (isSigned) {
    const termsSummary = formatMouTermsSummary(signedData.terms);
    const metrics = agreement.fingerprint_metrics as Record<string, unknown> | null;
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#079D8B]/40 bg-[#F2FBF9] p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-8 w-8 text-[#079D8B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[#079D8B]">
                  Agreement Completed &amp; Thumbprint Verified
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-[#092E69]">
                  Client Registration &amp; Memorandum of Understanding
                </h2>
                <p className="text-xs text-slate-600 tabular-nums">
                  Reference: <strong className="font-mono text-[#092E69]">{agreement.agreement_reference}</strong>
                  {agreement.signed_at ? ` · Verified ${formatGhanaDateTime(agreement.signed_at)}` : ''}
                </p>
                {ownerSmsNote && (
                  <p className="text-xs font-medium text-[#057D6E] pt-1">{ownerSmsNote}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Applicant 1</p>
              <p className="mt-0.5 font-bold text-[#092E69]">{signedData.applicant1.name}</p>
              <p className="text-slate-600">{signedData.applicant1.phone}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Client (Patient)</p>
              <p className="mt-0.5 font-bold text-[#092E69]">{signedData.client.name}</p>
              <p className="text-slate-600">{signedData.client.healthCondition}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500">Selected MOU Terms</p>
              <p className="mt-0.5 font-semibold text-[#092E69]">{termsSummary.shiftLabel}</p>
              <p className="text-slate-600">
                {termsSummary.workingLabel} · {termsSummary.genderLabel} · {termsSummary.feedingLabel}
              </p>
            </div>
          </div>

          {/* Embedded verified thumbprint proof */}
          <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl border border-slate-200 bg-white p-4">
            {agreement.fingerprint_data_url && (
              <div className="shrink-0 rounded-lg border-2 border-[#079D8B] bg-white p-1">
                <img
                  src={agreement.fingerprint_data_url}
                  alt="Verified client thumbprint"
                  className="h-28 w-24 object-contain"
                />
              </div>
            )}
            <div className="space-y-1.5 text-center sm:text-left text-xs min-w-0">
              <p className="font-bold text-[#092E69]">
                Verified Finger: {agreement.finger_label || 'Right Thumb'}
              </p>
              {metrics?.contactWidthPx ? (
                <p className="text-slate-600 tabular-nums">
                  Shape profile: {String(metrics.contactWidthPx)}×{String(metrics.contactHeightPx)} px
                  · Stability {String(metrics.stabilityScore || 95)}%
                </p>
              ) : null}
              <p className="text-slate-500 font-semibold">SHA-256 Verification Digest:</p>
              <p className="font-mono text-[11px] text-[#092E69] break-all">
                {agreement.fingerprint_digest}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {computedWhatsappUrl && (
              <a
                href={computedWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsappClick}
                className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#1EBE5B] transition-colors cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Send Report via WhatsApp to Admin</span>
              </a>
            )}
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#092E69] px-5 py-3 text-sm font-semibold text-white hover:bg-[#06214D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>{downloadingPdf ? 'Generating PDF...' : 'Download / Print Signed 3-Page PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // INTERACTIVE 3-STEP REGISTRATION & AGREEMENT WIZARD
  // =========================================================================
  const isLiveInActive = data.terms.shift_required === 'live_in_24h';
  const isLiveOutActive = data.terms.shift_required === 'live_out_12h';

  return (
    <div className="rounded-2xl border border-[#092E69]/15 bg-white shadow-sm overflow-hidden">
      {/* Header matching attached PDF */}
      <div className="bg-[#092E69] px-5 py-5 sm:px-7 text-white border-b-4 border-[#079D8B]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7EF0DF]">
              Bringing Hospital-Level Care Home · P. O. BOX 1037 Adabraka Accra
            </p>
            <h2 className="text-lg sm:text-2xl font-bold flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-[#F3DB16] shrink-0" />
              <span>Client Registration &amp; Agreement (MOU)</span>
            </h2>
            <p className="text-xs text-slate-200">
              Complete all 3 steps and verify with your thumbprint on your mobile device to finalize
              your service agreement.
            </p>
          </div>
          <span className="rounded-md bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white tabular-nums">
            {agreement.agreement_reference}
          </span>
        </div>
      </div>

      {/* Stepper */}
      <nav
        aria-label="Client registration and agreement steps"
        className="grid grid-cols-3 border-b border-slate-200 bg-[#F3F7FA]"
      >
        {(
          [
            { id: 1 as const, label: 'Registration', sub: 'Sections A & B' },
            { id: 2 as const, label: 'MOU & Terms', sub: 'Agreement' },
            { id: 3 as const, label: 'Sign & Verify', sub: 'Thumbprint' },
          ] as const
        ).map((s) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id < step) {
                  setError(null);
                  setStep(s.id);
                } else if (s.id === 2 && step === 1) {
                  handleNextFromStep1();
                } else if (s.id === 3 && step === 2) {
                  handleNextFromStep2();
                }
              }}
              className={`flex items-center gap-2 px-3 py-3 text-left transition-colors cursor-pointer sm:px-5 ${
                active
                  ? 'bg-white border-b-2 border-[#079D8B] text-[#092E69]'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  done
                    ? 'bg-[#079D8B] text-white'
                    : active
                      ? 'bg-[#092E69] text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : s.id}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold">{s.label}</span>
                <span className="hidden sm:block text-[10px] text-slate-500">{s.sub}</span>
              </span>
            </button>
          );
        })}
      </nav>

      <form onSubmit={handleSubmitAgreement} noValidate className="p-5 sm:p-7 space-y-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* ================= STEP 1: SECTION A & B ================= */}
        {step === 1 && (
          <div className="space-y-6">
            {/* A. Applicant Information */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-extrabold uppercase tracking-wide text-[#092E69]">
                A. Applicant Information – Family Members
              </legend>

              {/* Applicant 1 */}
              <div className="rounded-xl border border-slate-200 bg-[#F3F7FA]/50 p-4 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#079D8B]">
                  Applicant 1 (Primary — Required)
                </h3>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[#092E69]">Title:</span>
                  {TITLE_OPTIONS.map((t) => (
                    <label key={t} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name="app1_title"
                        checked={data.applicant1.title === t}
                        onChange={() => updateApplicant('applicant1', { title: t as TitleOption })}
                        className="text-[#079D8B]"
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                  {data.applicant1.title === 'Other' && (
                    <input
                      type="text"
                      placeholder="Please specify"
                      value={data.applicant1.titleOther}
                      onChange={(e) => updateApplicant('applicant1', { titleOther: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    />
                  )}
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">
                      Name of applicant *
                    </label>
                    <input
                      type="text"
                      required
                      value={data.applicant1.name}
                      onChange={(e) => updateApplicant('applicant1', { name: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">
                      Telephone number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={data.applicant1.phone}
                      onChange={(e) => updateApplicant('applicant1', { phone: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">
                      Email address (if any)
                    </label>
                    <input
                      type="email"
                      value={data.applicant1.email}
                      onChange={(e) => updateApplicant('applicant1', { email: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">
                      Relationship to client *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Daughter, Son, Spouse"
                      value={data.applicant1.relationship}
                      onChange={(e) => updateApplicant('applicant1', { relationship: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">
                      Residential / Digital Address *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Street / Area / GhanaPost GPS"
                      value={data.applicant1.address}
                      onChange={(e) => updateApplicant('applicant1', { address: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Applicant 2 (Optional) */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Applicant 2 (Optional)
                </h3>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[#092E69]">Title:</span>
                  {TITLE_OPTIONS.map((t) => (
                    <label key={t} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name="app2_title"
                        checked={data.applicant2.title === t}
                        onChange={() => updateApplicant('applicant2', { title: t as TitleOption })}
                        className="text-[#079D8B]"
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                  {data.applicant2.title === 'Other' && (
                    <input
                      type="text"
                      placeholder="Please specify"
                      value={data.applicant2.titleOther}
                      onChange={(e) => updateApplicant('applicant2', { titleOther: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    />
                  )}
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Name of applicant"
                    value={data.applicant2.name}
                    onChange={(e) => updateApplicant('applicant2', { name: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                  <input
                    type="tel"
                    placeholder="Telephone number"
                    value={data.applicant2.phone}
                    onChange={(e) => updateApplicant('applicant2', { phone: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                  <input
                    type="email"
                    placeholder="Email address (if any)"
                    value={data.applicant2.email}
                    onChange={(e) => updateApplicant('applicant2', { email: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Relationship to client"
                    value={data.applicant2.relationship}
                    onChange={(e) => updateApplicant('applicant2', { relationship: e.target.value })}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Residential / Digital Address"
                    value={data.applicant2.address}
                    onChange={(e) => updateApplicant('applicant2', { address: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* B. Client Information */}
            <fieldset className="space-y-4 border-t border-slate-200 pt-5">
              <legend className="text-sm font-extrabold uppercase tracking-wide text-[#092E69]">
                B. Client Information – Person to Receive Care
              </legend>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-[#092E69]">Title:</span>
                {TITLE_OPTIONS.map((t) => (
                  <label key={t} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="radio"
                      name="client_title"
                      checked={data.client.title === t}
                      onChange={() =>
                        setData((prev) => ({
                          ...prev,
                          client: { ...prev.client, title: t as TitleOption },
                        }))
                      }
                      className="text-[#079D8B]"
                    />
                    <span>{t}</span>
                  </label>
                ))}
                {data.client.title === 'Other' && (
                  <input
                    type="text"
                    placeholder="Please specify"
                    value={data.client.titleOther}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, titleOther: e.target.value },
                      }))
                    }
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                  />
                )}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Name of client *
                  </label>
                  <input
                    type="text"
                    required
                    value={data.client.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, name: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={data.client.dateOfBirth}
                    onChange={(e) => {
                      const dob = e.target.value;
                      setData((prev) => ({
                        ...prev,
                        client: {
                          ...prev.client,
                          dateOfBirth: dob,
                          age: calculateAgeFromDob(dob) || prev.client.age,
                        },
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Age
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-filled from DOB"
                    value={data.client.age}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, age: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Profession
                  </label>
                  <input
                    type="text"
                    value={data.client.profession}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, profession: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Marital Status
                  </span>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {MARITAL_STATUS_OPTIONS.map((ms) => (
                      <label key={ms} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="radio"
                          name="client_marital"
                          checked={data.client.maritalStatus === ms}
                          onChange={() =>
                            setData((prev) => ({
                              ...prev,
                              client: { ...prev.client, maritalStatus: ms },
                            }))
                          }
                          className="text-[#079D8B]"
                        />
                        <span>{ms}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Religion
                  </label>
                  <input
                    type="text"
                    value={data.client.religion}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, religion: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Languages spoken
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. English, Twi, Ga, Ewe"
                    value={data.client.languagesSpoken}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, languagesSpoken: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Telephone number
                  </label>
                  <input
                    type="tel"
                    value={data.client.phone}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, phone: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Email address (if any)
                  </label>
                  <input
                    type="email"
                    value={data.client.email}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, email: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Residential / Digital address (if different from Applicant 1)
                  </label>
                  <input
                    type="text"
                    value={data.client.addressIfDifferent}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, addressIfDifferent: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Health condition of client *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={data.client.healthCondition}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        client: { ...prev.client, healthCondition: e.target.value },
                      }))
                    }
                    placeholder="Describe the client's health condition and care needs"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#079D8B] focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleNextFromStep1}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                <span>Continue to Memorandum of Understanding</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= STEP 2: MOU & TERMS ================= */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-[#F3F7FA] p-4 sm:p-5 text-xs sm:text-sm leading-relaxed text-slate-700 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                The Contract
              </h3>
              <p>
                This Memorandum of Understanding is made this{' '}
                <strong className="text-[#092E69]">{data.contractDate.day}</strong> day of{' '}
                <strong className="text-[#092E69]">{data.contractDate.month}</strong>,{' '}
                <strong className="text-[#092E69]">{data.contractDate.year}</strong>, between{' '}
                <strong className="text-[#092E69]">Elis-McCorniel Consult Ltd</strong> and{' '}
                <strong className="text-[#092E69]">{data.applicant1.name || 'Applicant'}</strong>.
              </p>
              <p className="text-xs text-slate-600">
                Having undergone a preliminary needs assessment, the applicant hereby accepts the
                contract with Elis-McCorniel Consult Ltd on the terms and conditions below.
              </p>
            </div>

            {/* A. Shift Required */}
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                A. Shift Required *
              </legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {MOU_SHIFT_OPTIONS.map((opt) => {
                  const checked = data.terms.shift_required === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                        checked
                          ? 'border-[#079D8B] bg-[#079D8B]/5 font-semibold text-[#092E69]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F3F7FA]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="mou_shift"
                        checked={checked}
                        onChange={() => handleShiftSelect(opt.value)}
                        className="sr-only"
                      />
                      <TickBox checked={checked} />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* B. Working Days */}
            <fieldset className="space-y-2.5 border-t border-slate-100 pt-4">
              <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                B. Working Days *
              </legend>
              <div className="space-y-2">
                {MOU_WORKING_DAYS_OPTIONS.map((opt) => {
                  const checked = data.terms.working_days === opt.value;
                  return (
                    <div
                      key={opt.value}
                      className={`rounded-lg border ${
                        checked ? 'border-[#079D8B] bg-[#079D8B]/5' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <label className="flex cursor-pointer items-center gap-2.5 p-3 text-xs">
                        <input
                          type="radio"
                          name="mou_working_days"
                          checked={checked}
                          onChange={() =>
                            setData((prev) => ({
                              ...prev,
                              terms: {
                                ...prev.terms,
                                working_days: opt.value as MouWorkingDaysOption,
                                hospital_care_shift:
                                  opt.value === 'hospital_care'
                                    ? prev.terms.hospital_care_shift
                                    : '',
                              },
                            }))
                          }
                          className="sr-only"
                        />
                        <TickBox checked={checked} />
                        <span className={checked ? 'font-semibold text-[#092E69]' : 'text-slate-700'}>
                          {opt.label}
                        </span>
                      </label>
                      {opt.value === 'hospital_care' && (
                        <div className="border-t border-slate-100 px-3 pb-3 pt-2 pl-10 flex flex-wrap gap-2">
                          {MOU_HOSPITAL_SHIFT_OPTIONS.map((sub) => {
                            const subChecked =
                              data.terms.working_days === 'hospital_care' &&
                              data.terms.hospital_care_shift === sub.value;
                            return (
                              <label
                                key={sub.value}
                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs ${
                                  subChecked
                                    ? 'border-[#079D8B] bg-[#079D8B] text-white font-semibold'
                                    : 'border-slate-300 bg-white text-slate-700'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="mou_hospital_shift"
                                  checked={subChecked}
                                  onChange={() =>
                                    setData((prev) => ({
                                      ...prev,
                                      terms: {
                                        ...prev.terms,
                                        working_days: 'hospital_care',
                                        hospital_care_shift: sub.value as MouHospitalShiftOption,
                                      },
                                    }))
                                  }
                                  className="sr-only"
                                />
                                <span>{sub.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {/* C. Preferred Gender */}
            <fieldset className="space-y-2.5 border-t border-slate-100 pt-4">
              <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                C. Preferred Gender of Care Providers *
              </legend>
              <div className="grid grid-cols-3 gap-2.5">
                {MOU_GENDER_OPTIONS.map((opt) => {
                  const checked = data.terms.preferred_gender === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                        checked
                          ? 'border-[#079D8B] bg-[#079D8B]/5 font-bold text-[#092E69]'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="mou_gender"
                        checked={checked}
                        onChange={() =>
                          setData((prev) => ({
                            ...prev,
                            terms: {
                              ...prev.terms,
                              preferred_gender: opt.value as MouPreferredGenderOption,
                            },
                          }))
                        }
                        className="sr-only"
                      />
                      <TickBox checked={checked} rounded />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* D. Feeding Arrangement (PDF rates: GH₵80 live-in / GH₵40 live-out) */}
            <fieldset className="space-y-3 border-t border-slate-100 pt-4">
              <legend className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                D. Nurse/Caregiver Feeding Arrangement *
              </legend>
              <div className="space-y-3">
                <div
                  className={`rounded-lg border p-3.5 space-y-2 ${
                    isLiveInActive ? 'border-[#079D8B] bg-[#079D8B]/[0.03]' : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <p className="text-xs font-bold text-[#092E69]">LIVE-IN 24-HOURS SHIFT</p>
                  {MOU_FEEDING_LIVE_IN_OPTIONS.map((opt) => {
                    const checked = data.terms.feeding_arrangement === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? 'border-[#079D8B] bg-white font-semibold text-[#092E69]'
                            : 'border-slate-200 bg-white/90 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mou_feeding"
                          checked={checked}
                          onChange={() =>
                            setData((prev) => ({
                              ...prev,
                              terms: {
                                ...prev.terms,
                                shift_required: 'live_in_24h',
                                feeding_arrangement: opt.value as MouFeedingOption,
                              },
                            }))
                          }
                          className="sr-only"
                        />
                        <TickBox checked={checked} />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>

                <div
                  className={`rounded-lg border p-3.5 space-y-2 ${
                    isLiveOutActive ? 'border-[#079D8B] bg-[#079D8B]/[0.03]' : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <p className="text-xs font-bold text-[#092E69]">LIVE-OUT 12-HOURS SHIFT</p>
                  {MOU_FEEDING_LIVE_OUT_OPTIONS.map((opt) => {
                    const checked = data.terms.feeding_arrangement === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? 'border-[#079D8B] bg-white font-semibold text-[#092E69]'
                            : 'border-slate-200 bg-white/90 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="mou_feeding"
                          checked={checked}
                          onChange={() =>
                            setData((prev) => ({
                              ...prev,
                              terms: {
                                ...prev.terms,
                                shift_required: 'live_out_12h',
                                feeding_arrangement: opt.value as MouFeedingOption,
                              },
                            }))
                          }
                          className="sr-only"
                        />
                        <TickBox checked={checked} />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </fieldset>

            {/* Conclusion Clauses */}
            <div className="rounded-xl border border-[#092E69]/15 bg-[#F3F7FA] p-4 sm:p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#092E69]">
                Conclusion &amp; Binding Terms
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed text-slate-700">
                {MOU_CONCLUSION_CLAUSES.map((clause) => (
                  <li key={clause}>{clause}</li>
                ))}
              </ul>
              <label className="flex items-start gap-2.5 pt-2 border-t border-slate-200 text-xs font-semibold text-[#092E69] cursor-pointer">
                <input
                  type="checkbox"
                  checked={data.conclusionAccepted}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, conclusionAccepted: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#079D8B]"
                />
                <span>
                  I confirm that I have read, understood, and agree to the Memorandum of
                  Understanding and all terms above.
                </span>
              </label>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#092E69] hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Registration</span>
              </button>
              <button
                type="button"
                onClick={handleNextFromStep2}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                <span>Continue to Signatories &amp; Thumbprint</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= STEP 3: SIGNATORIES & THUMBPRINT ================= */}
        {step === 3 && (
          <div className="space-y-6">
            <fieldset className="space-y-4">
              <legend className="text-sm font-extrabold uppercase tracking-wide text-[#092E69]">
                Signatories (Anyone to Sign)
              </legend>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Applicant 1 Signatory */}
                <div className="rounded-xl border border-slate-200 bg-[#F3F7FA]/60 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#092E69]">Applicant 1 *</p>
                  <input
                    type="text"
                    required
                    placeholder="Full Name *"
                    value={data.signatories.applicant1.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant1: { ...prev.signatories.applicant1, name: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Type Full Name as Signature *"
                    value={data.signatories.applicant1.signature}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant1: { ...prev.signatories.applicant1, signature: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs italic font-semibold"
                  />
                  <input
                    type="date"
                    value={data.signatories.applicant1.date}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant1: { ...prev.signatories.applicant1, date: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>

                {/* Applicant 2 Signatory */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <p className="text-xs font-bold text-slate-600">Applicant 2 (Optional)</p>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={data.signatories.applicant2.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant2: { ...prev.signatories.applicant2, name: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Signature"
                    value={data.signatories.applicant2.signature}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant2: { ...prev.signatories.applicant2, signature: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs italic"
                  />
                  <input
                    type="date"
                    value={data.signatories.applicant2.date}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          applicant2: { ...prev.signatories.applicant2, date: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                {/* Representative */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <p className="text-xs font-bold text-slate-600">
                    Elis-McCorniel Consult Ltd Representative
                  </p>
                  <input
                    type="text"
                    placeholder="Representative Name"
                    value={data.signatories.representative.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          representative: { ...prev.signatories.representative, name: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Pending counter-sign (optional)"
                    value={data.signatories.representative.signature}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          representative: {
                            ...prev.signatories.representative,
                            signature: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs italic"
                  />
                  <input
                    type="date"
                    value={data.signatories.representative.date}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          representative: { ...prev.signatories.representative, date: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                {/* Witness / Name of Nurse */}
                <div className="rounded-xl border border-slate-200 bg-[#F3F7FA]/60 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#092E69]">Witness / Name of Nurse *</p>
                  <input
                    type="text"
                    required
                    placeholder="Witness / Nurse Name *"
                    value={data.signatories.witness.name}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          witness: { ...prev.signatories.witness, name: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Witness Signature"
                    value={data.signatories.witness.signature}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          witness: { ...prev.signatories.witness, signature: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs italic"
                  />
                  <input
                    type="date"
                    value={data.signatories.witness.date}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        signatories: {
                          ...prev.signatories,
                          witness: { ...prev.signatories.witness, date: e.target.value },
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </fieldset>

            {/* Mobile Thumbprint Pad */}
            <div className="border-t border-slate-200 pt-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#079D8B]" />
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#092E69]">
                  Mobile Thumbprint Verification *
                </h3>
              </div>
              <MobileThumbprintPad
                seedText={`${agreement.agreement_reference}|${data.applicant1.name}`}
                selectedFinger={selectedFinger}
                onSelectFinger={setSelectedFinger}
                captured={capturedPrint}
                onCapture={setCapturedPrint}
                disabled={submitting}
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F3F7FA] px-4 py-3 text-xs text-slate-600">
              Upon submission, your thumbprint verification will be sealed, an SMS notification will
              be sent to the company owner, and you will be able to send your signed report via{' '}
              <strong className="text-[#092E69]">WhatsApp to Admin</strong> and download your
              official 3-page PDF.
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#092E69] hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to MOU</span>
              </button>
              <button
                type="submit"
                disabled={submitting || !capturedPrint}
                className="w-full sm:w-auto rounded-lg bg-[#079D8B] px-6 py-3 text-sm font-bold text-white hover:bg-[#057D6E] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Verifying & Submitting Agreement...'
                  : 'Submit Signed Agreement & Notify Owner'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
