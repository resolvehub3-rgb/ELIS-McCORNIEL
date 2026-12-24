import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSignature,
  Fingerprint,
  Loader2,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { MobileThumbprintPad, type VerifiedThumbprintResult } from './MobileThumbprintPad';
import {
  COLLABORATING_MOU_CLAUSES,
  COLLABORATING_MOU_HEADER,
  getDefaultProfessionalCategory,
  getDefaultRegistrationBody,
  validateCollaboratingMouFields,
  type CollaboratingMouRecord,
} from '../utils/collaboratingMou';
import type { FingerOption } from '../utils/recruitmentDocs';

export interface SignedCollaboratingMouResult {
  packet_reference: string;
  signed_at: string;
  fingerprint_digest: string;
  admin_sms_sent: boolean;
  mou: CollaboratingMouRecord;
}

interface CollaboratingMouSignProps {
  mode: 'sign';
  profession: string;
  applicationReference: string;
  nursePacketToken: string;
  applicantName: string;
  phone: string;
  email?: string | null;
  qualifications: string;
  companyName?: string;
  managerName?: string;
  onSubmitted: (result: SignedCollaboratingMouResult) => void;
}

interface CollaboratingMouPortalProps {
  mode: 'portal';
  profession?: string;
  applicantName?: string;
  companyName?: string;
  managerName?: string;
}

type CollaboratingProfessionalMouFormProps =
  | CollaboratingMouSignProps
  | CollaboratingMouPortalProps;

function getTodayIsoDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Accra',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const CollaboratingProfessionalMouForm: React.FC<CollaboratingProfessionalMouFormProps> = (
  props
) => {
  const today = useMemo(() => getTodayIsoDate(), []);
  const companyName = props.companyName?.trim() || COLLABORATING_MOU_HEADER.companyName;
  const managerName = props.managerName?.trim() || COLLABORATING_MOU_HEADER.companySignatoryName;
  const effectiveProfession = props.profession ?? 'doctor';
  const docScrollRef = useRef<HTMLDivElement | null>(null);

  const [effectiveDate, setEffectiveDate] = useState(today);
  const [professionalFullName, setProfessionalFullName] = useState(
    props.mode === 'sign' ? props.applicantName : props.applicantName || ''
  );
  const [professionalCategory, setProfessionalCategory] = useState(() =>
    getDefaultProfessionalCategory(effectiveProfession)
  );
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [registrationBody, setRegistrationBody] = useState(() =>
    getDefaultRegistrationBody(effectiveProfession)
  );
  const [signatureDate, setSignatureDate] = useState(today);

  const [witnessFullName, setWitnessFullName] = useState('');
  const [witnessAddressContact, setWitnessAddressContact] = useState('');
  const [witnessSignatureName, setWitnessSignatureName] = useState('');
  const [witnessDate, setWitnessDate] = useState(today);

  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [selectedFinger, setSelectedFinger] = useState<FingerOption>('Right Thumb');
  const [thumbprint, setThumbprint] = useState<VerifiedThumbprintResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingPreview, setDownloadingPreview] = useState(false);

  const detailsComplete =
    Boolean(effectiveDate) &&
    professionalFullName.trim().length >= 2 &&
    professionalCategory.trim().length >= 2 &&
    registrationNumber.trim().length >= 2 &&
    registrationBody.trim().length >= 2;

  const completedSteps = [
    declarationAccepted,
    detailsComplete,
    Boolean(thumbprint),
  ].filter(Boolean).length;

  const jumpToClause = (targetId: string) => {
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDownloadPreview = async () => {
    setDownloadingPreview(true);
    try {
      const { downloadCollaboratingMouPdf } = await import('../utils/collaboratingMouPdf');
      await downloadCollaboratingMouPdf({
        applicationReference: props.mode === 'sign' ? props.applicationReference : 'REFERENCE',
        previewOnly: true,
        companyName,
        managerName,
      });
    } finally {
      setDownloadingPreview(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (props.mode !== 'sign') return;
    setError(null);

    const validation = validateCollaboratingMouFields({
      effective_date: effectiveDate,
      professional_full_name: professionalFullName,
      professional_category: professionalCategory,
      professional_registration_number: registrationNumber,
      professional_registration_body: registrationBody,
      professional_signature_date: signatureDate,
      witness_full_name: witnessFullName,
      witness_address_contact: witnessAddressContact,
      witness_signature_name: witnessSignatureName,
      witness_date: witnessDate,
      declaration_accepted: declarationAccepted,
    });

    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    if (!thumbprint || !thumbprint.dataUrl) {
      setError('Please complete the on-screen thumbprint verification before submitting your MoU.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/recruitment/collaborating-mou', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          application_reference: props.applicationReference,
          nurse_packet_token: props.nursePacketToken,
          ...validation.data,
          finger_label: thumbprint.fingerLabel,
          fingerprint_data_url: thumbprint.dataUrl,
          thumbprint_metrics: thumbprint.metrics,
        }),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        packet_reference?: string;
        signed_at?: string;
        fingerprint_digest?: string;
        admin_sms_sent?: boolean;
        mou?: SignedCollaboratingMouResult['mou'];
      } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          data = {};
        }
      }
      if (!res.ok) {
        setError(
          data.error ||
            `Unable to submit signed MoU (HTTP ${res.status}). Please review your details and try again.`
        );
        return;
      }
      if (!data.packet_reference || !data.signed_at || !data.fingerprint_digest || !data.mou) {
        setError('Server returned an incomplete confirmation. Please try again.');
        return;
      }

      props.onSubmitted({
        packet_reference: data.packet_reference,
        signed_at: data.signed_at,
        fingerprint_digest: data.fingerprint_digest,
        admin_sms_sent: Boolean(data.admin_sms_sent),
        mou: data.mou,
      });
    } catch {
      setError('Network error submitting your Memorandum of Understanding. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  const formContent = (
    <div className="space-y-6">
      {/* Official Branded Letterhead Card */}
      <div className="overflow-hidden rounded-2xl border border-[#092E69]/20 bg-[#092E69] text-white shadow-lg">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#079D8B] via-[#7EF0DF] to-[#F3DB16]" />
        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="shrink-0 rounded-xl bg-white p-1.5 shadow-sm">
                <img
                  src="/assets/aistudio/Elikem_10cb03e0.png"
                  alt="ELIS-McCORNIEL CONSULT LTD logo"
                  className="h-11 w-11 object-contain"
                />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#F3DB16]">
                  {COLLABORATING_MOU_HEADER.companyName}
                </p>
                <h3 className="text-lg sm:text-xl font-bold leading-snug text-white">
                  {COLLABORATING_MOU_HEADER.title}
                </h3>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {COLLABORATING_MOU_HEADER.betweenLabel}{' '}
                  <strong className="text-white">{COLLABORATING_MOU_HEADER.partyOne}</strong> AND{' '}
                  <strong className="text-white">{COLLABORATING_MOU_HEADER.partyTwo}</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={downloadingPreview}
              onClick={() => void handleDownloadPreview()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              {downloadingPreview ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F3DB16]" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#F3DB16]" />
              )}
              <span>Download Blank PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs">
            <span className="inline-flex items-center gap-2 rounded-lg bg-white/10 border border-white/20 px-3 py-1.5 font-semibold text-[#7EF0DF]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {COLLABORATING_MOU_HEADER.categoriesLine}
            </span>

            {props.mode === 'sign' ? (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="mou-effective-date"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100 whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#F3DB16]" />
                  <span>Effective Date *</span>
                </label>
                <input
                  id="mou-effective-date"
                  type="date"
                  required
                  value={effectiveDate}
                  onChange={(e) => {
                    setEffectiveDate(e.target.value);
                    if (!signatureDate || signatureDate === effectiveDate) {
                      setSignatureDate(e.target.value);
                    }
                    if (!witnessDate || witnessDate === effectiveDate) {
                      setWitnessDate(e.target.value);
                    }
                    if (error) setError(null);
                  }}
                  className="rounded-lg border border-white/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#092E69] focus:border-[#F3DB16] focus:outline-none"
                />
              </div>
            ) : (
              <span className="text-slate-200 font-medium">Official Collaboration Framework</span>
            )}
          </div>
        </div>
      </div>

      {/* Sign-mode Progress Indicator & Reference Notice */}
      {props.mode === 'sign' && (
        <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#092E69]">
              Application <span className="font-mono font-bold">{props.applicationReference}</span>{' '}
              saved — review the full MoU below, fill your details, add witness (optional), and
              verify with your thumbprint.
            </p>
            <span className="inline-flex items-center rounded-md border border-[#079D8B]/40 bg-white px-2.5 py-1 text-[11px] font-bold text-[#057D6E] tabular-nums">
              {completedSteps} / 3 Steps Ready
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            {[
              { label: '1. Read & Accept Section 16', done: declarationAccepted },
              { label: '2. Complete Professional Details', done: detailsComplete },
              { label: '3. Verify Thumbprint', done: Boolean(thumbprint) },
            ].map((step) => (
              <div
                key={step.label}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${
                  step.done
                    ? 'border-[#079D8B]/50 bg-white text-[#057D6E]'
                    : 'border-slate-200 bg-white/70 text-slate-600'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    step.done ? 'bg-[#079D8B] text-white' : 'border border-slate-300 bg-white'
                  }`}
                >
                  {step.done && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Section Jump Strip */}
      <div className="rounded-xl border border-slate-200 bg-[#F3F7FA] p-3 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#092E69]">
          Quick Jump to Clauses (1–16)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {COLLABORATING_MOU_CLAUSES.map((clause) => (
            <button
              key={clause.number}
              type="button"
              onClick={() => jumpToClause(`mou-clause-${clause.number}`)}
              title={`${clause.number}. ${clause.title}`}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#092E69] hover:border-[#079D8B] hover:text-[#057D6E] transition-colors cursor-pointer tabular-nums"
            >
              {clause.number}
            </button>
          ))}
          {props.mode === 'sign' && (
            <button
              type="button"
              onClick={() => jumpToClause('mou-signatures-section')}
              className="rounded-md border border-[#079D8B]/40 bg-[#F2FBF9] px-2.5 py-1 text-[11px] font-bold text-[#057D6E] hover:bg-[#079D8B] hover:text-white transition-colors cursor-pointer"
            >
              Signatures &amp; Witness
            </button>
          )}
        </div>
      </div>

      {/* Full Verbatim MoU Document Reader */}
      <div
        ref={docScrollRef}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="border-b border-slate-200 bg-slate-50/90 px-5 py-3 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
            Official Agreement Terms — Full Text (Clauses 1 to 16)
          </span>
          <span className="text-[11px] font-medium text-slate-500">Laws of the Republic of Ghana</span>
        </div>

        <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto px-5 sm:px-7 py-2">
          {COLLABORATING_MOU_CLAUSES.map((clause) => {
            const isDeclaration = clause.number === 16;
            return (
              <section
                key={clause.number}
                id={`mou-clause-${clause.number}`}
                className={`scroll-mt-4 py-5 space-y-2.5 ${
                  isDeclaration
                    ? 'my-3 rounded-xl border border-[#079D8B]/35 bg-[#F2FBF9] px-4 sm:px-5'
                    : ''
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md bg-[#092E69] px-1.5 text-[11px] font-bold text-white tabular-nums mt-0.5">
                    {clause.number}
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold tracking-wide text-[#092E69] leading-snug pt-0.5">
                    {clause.title}
                  </h4>
                </div>

                <div className="pl-0 sm:pl-8 space-y-2 text-xs sm:text-[13px] leading-relaxed text-slate-700">
                  {clause.introParagraphs?.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}

                  {clause.letteredItems && (
                    <ul className="space-y-1.5">
                      {clause.letteredItems.map((item) => (
                        <li key={item.letter} className="flex items-start gap-2.5">
                          <span className="w-4 shrink-0 font-bold text-[#057D6E]">
                            {item.letter}
                          </span>
                          <span>{item.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {clause.numberedItems && (
                    <div className="space-y-2">
                      {clause.numberedItems.map((item) => (
                        <div key={item.id} className="space-y-1.5">
                          <p className="flex items-start gap-2.5">
                            <span className="w-7 shrink-0 font-bold text-[#092E69] tabular-nums">
                              {item.id}
                            </span>
                            <span>{item.text}</span>
                          </p>
                          {clause.nestedLetteredItems?.afterNumberedId === item.id && (
                            <ul className="space-y-1 pl-9">
                              {clause.nestedLetteredItems.items.map((sub) => (
                                <li key={sub.letter} className="flex items-start gap-2">
                                  <span className="w-4 shrink-0 font-bold text-[#057D6E]">
                                    {sub.letter}
                                  </span>
                                  <span>{sub.text}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {isDeclaration && props.mode === 'sign' && (
                    <label className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#079D8B]/40 bg-white p-3.5 text-xs font-semibold text-[#092E69] cursor-pointer hover:border-[#079D8B]">
                      <input
                        type="checkbox"
                        checked={declarationAccepted}
                        onChange={(e) => {
                          setDeclarationAccepted(e.target.checked);
                          if (error) setError(null);
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#079D8B] accent-[#079D8B]"
                      />
                      <span>
                        I have read, understood, and voluntarily agree to all terms, responsibilities,
                        ethical standards, confidentiality rules, and governing provisions in this
                        Memorandum of Understanding (Clauses 1–16).
                      </span>
                    </label>
                  )}
                </div>
              </section>
            );
          })}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 text-center">
          <p className="text-xs font-bold text-[#092E69]">{COLLABORATING_MOU_HEADER.tagline}</p>
          <p className="text-[11px] font-medium tracking-wide text-slate-500 mt-0.5">
            {COLLABORATING_MOU_HEADER.endMarker}
          </p>
        </div>
      </div>

      {/* Sign Mode Interactive Execution Section */}
      {props.mode === 'sign' && (
        <div id="mou-signatures-section" className="scroll-mt-4 space-y-6">
          <div className="border-b border-slate-200 pb-2 flex items-center gap-2">
            <FileSignature className="h-5 w-5 text-[#079D8B]" />
            <h4 className="text-sm sm:text-base font-bold uppercase tracking-wide text-[#092E69]">
              Signatures &amp; Witness Execution
            </h4>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Company Signatory Card */}
            <div className="rounded-2xl border border-[#092E69]/20 bg-[#F3F7FA] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#092E69]" />
                  <h5 className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
                    For {companyName}
                  </h5>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-[#079D8B]/40 bg-[#F2FBF9] px-2 py-0.5 text-[10px] font-bold text-[#057D6E]">
                  <BadgeCheck className="h-3 w-3" />
                  Pre-Authorised
                </span>
              </div>

              <dl className="space-y-3 text-xs">
                <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Full Name</dt>
                  <dd className="font-bold text-[#092E69] mt-0.5">{managerName}</dd>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Position</dt>
                  <dd className="font-semibold text-slate-800 mt-0.5">
                    {COLLABORATING_MOU_HEADER.companySignatoryPosition}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                    <dt className="text-[11px] font-medium text-slate-500">Date</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                      {effectiveDate || today}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-dashed border-[#079D8B] bg-[#F2FBF9] px-3 py-2 text-center">
                    <dt className="text-[10px] font-bold uppercase tracking-wide text-[#057D6E]">
                      Official Stamp
                    </dt>
                    <dd className="text-[10px] font-semibold text-[#092E69] mt-0.5">
                      Portal Seal on Submit
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            {/* Collaborating Professional Fillable Card */}
            <div className="rounded-2xl border border-[#079D8B]/40 bg-white p-5 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <UserCheck className="h-4 w-4 text-[#079D8B]" />
                <h5 className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
                  For the Collaborating Healthcare Professional *
                </h5>
              </div>

              <div>
                <label
                  htmlFor="mou-prof-name"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="mou-prof-name"
                  type="text"
                  required
                  value={professionalFullName}
                  onChange={(e) => {
                    setProfessionalFullName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your full legal name"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="mou-prof-category"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Professional Category *
                </label>
                <input
                  id="mou-prof-category"
                  type="text"
                  required
                  value={professionalCategory}
                  onChange={(e) => {
                    setProfessionalCategory(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Medical Doctor, Physiotherapist, Clinical Dietitian"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="mou-reg-number"
                    className="block text-xs font-semibold text-[#092E69] mb-1"
                  >
                    Registration Number *
                  </label>
                  <input
                    id="mou-reg-number"
                    type="text"
                    required
                    value={registrationNumber}
                    onChange={(e) => {
                      setRegistrationNumber(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. MDC/RN/..."
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="mou-sig-date"
                    className="block text-xs font-semibold text-[#092E69] mb-1"
                  >
                    Date *
                  </label>
                  <input
                    id="mou-sig-date"
                    type="date"
                    required
                    value={signatureDate}
                    onChange={(e) => {
                      setSignatureDate(e.target.value);
                      if (error) setError(null);
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="mou-reg-body"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Professional Registration Body *
                </label>
                <input
                  id="mou-reg-body"
                  type="text"
                  required
                  value={registrationBody}
                  onChange={(e) => {
                    setRegistrationBody(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Medical and Dental Council / Allied Health Professions Council"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>
            </div>
          </div>

          {/* Witness (Optional) Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#079D8B]" />
                <h5 className="text-xs font-bold uppercase tracking-wide text-[#092E69]">
                  Witness Details
                </h5>
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Optional
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mou-witness-name"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Witness Full Name
                </label>
                <input
                  id="mou-witness-name"
                  type="text"
                  value={witnessFullName}
                  onChange={(e) => {
                    setWitnessFullName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter witness full name"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="mou-witness-contact"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Address / Contact
                </label>
                <input
                  id="mou-witness-contact"
                  type="text"
                  value={witnessAddressContact}
                  onChange={(e) => {
                    setWitnessAddressContact(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Phone number or residential address"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="mou-witness-sig"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Witness Signature (Typed Name)
                </label>
                <input
                  id="mou-witness-sig"
                  type="text"
                  value={witnessSignatureName}
                  onChange={(e) => setWitnessSignatureName(e.target.value)}
                  placeholder="Leave blank to match Witness Full Name"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm italic text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="mou-witness-date"
                  className="block text-xs font-semibold text-[#092E69] mb-1"
                >
                  Date
                </label>
                <input
                  id="mou-witness-date"
                  type="date"
                  value={witnessDate}
                  onChange={(e) => setWitnessDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                />
              </div>
            </div>
          </div>

          {/* Thumbprint Verification Section */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#092E69]">
              <Fingerprint className="h-4 w-4 text-[#079D8B]" />
              <span>Thumbprint Sign-Off (Collaborating Healthcare Professional) *</span>
            </div>
            <MobileThumbprintPad
              seedText={`${props.applicationReference}|${professionalFullName.trim() || props.applicantName}|${registrationNumber.trim()}`}
              selectedFinger={selectedFinger}
              onSelectFinger={setSelectedFinger}
              captured={thumbprint}
              onCapture={(result) => {
                setThumbprint(result);
                if (error) setError(null);
              }}
              disabled={submitting}
              readyLabel="Ready to Submit Signed MoU"
              caption="Your verified thumb impression captures contact shape and stability metadata together with a server-computed SHA-256 verification digest inside your signed Collaborating Healthcare Professionals Memorandum of Understanding PDF."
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

          {/* Final Submission Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-4">
            <div className="flex items-start gap-2 text-xs text-slate-700">
              <ClipboardCheck className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
              <span>
                Once submitted, your signed MoU, witness record, and verified thumbprint are sent
                directly to the <strong className="text-[#092E69]">{companyName}</strong> Admin
                Portal and management is alerted via SMS.
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting || !declarationAccepted || !detailsComplete || !thumbprint}
              className="inline-flex min-h-[44px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-lg bg-[#057D6E] px-5 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#04685B] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Submitting Signed MoU...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Submit Signed MoU</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (props.mode === 'sign') {
    return <form onSubmit={handleSubmit} noValidate>{formContent}</form>;
  }

  return formContent;
};

interface DownloadCollaboratingMouButtonProps {
  applicationReference: string;
  packetReference?: string;
  phone?: string;
  email?: string | null;
  qualifications?: string;
  mou: CollaboratingMouRecord;
  companyName?: string;
  managerName?: string;
  className?: string;
  label?: string;
}

export const DownloadCollaboratingMouButton: React.FC<DownloadCollaboratingMouButtonProps> = ({
  applicationReference,
  packetReference,
  phone,
  email,
  qualifications,
  mou,
  companyName,
  managerName,
  className,
  label = 'Download Signed MoU (PDF)',
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    try {
      const { downloadCollaboratingMouPdf } = await import('../utils/collaboratingMouPdf');
      await downloadCollaboratingMouPdf({
        applicationReference,
        packetReference,
        phone,
        email,
        qualifications,
        mou,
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
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5 text-[#F3DB16]" />
      )}
      <span>{label}</span>
    </button>
  );
};
