import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import {
  RecruitmentDocumentUploader,
  createInitialUploadState,
  type RecruitmentUploadStateMap,
} from '../../components/RecruitmentDocumentUploader';
import {
  DownloadNursePacketButton,
  NurseOnboardingPacket,
  type NurseSignedPacketResult,
} from '../../components/NurseOnboardingPacket';
import {
  CollaboratingProfessionalMouForm,
  DownloadCollaboratingMouButton,
  type SignedCollaboratingMouResult,
} from '../../components/CollaboratingProfessionalMouForm';
import {
  formatProfessionLabel,
  isRegisteredNurseProfession,
} from '../../utils/nurseOnboardingDocs';
import {
  RECRUITMENT_DOC_SPECS,
  getMissingRecruitmentDocs,
  serializeRecruitmentDocuments,
} from '../../utils/recruitmentDocs';
import { CLINICAL_JOB_OPENINGS } from '../../utils/seo';
import { OPTIMIZED_IMAGES } from '../../utils/optimizedImages';

interface RecruitmentPageProps {
  onNavigate: (path: string) => void;
}

export const RecruitmentPage: React.FC<RecruitmentPageProps> = ({ onNavigate }) => {
  const cardTopRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState({
    applicant_name: '',
    phone: '',
    email: '',
    profession: 'nurse',
    qualifications: '',
    years_experience: '',
    experience_summary: '',
    additional_info: '',
  });
  const [documents, setDocuments] = useState<RecruitmentUploadStateMap>(createInitialUploadState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appRef, setAppRef] = useState<string | null>(null);
  const [nursePacketToken, setNursePacketToken] = useState<string | null>(null);
  const [submittedNurseInfo, setSubmittedNurseInfo] = useState<{
    applicantName: string;
    phone: string;
    email: string;
    profession: string;
    qualifications: string;
  } | null>(null);
  const [signedNursePacket, setSignedNursePacket] = useState<NurseSignedPacketResult | null>(null);
  const [signedCollaboratingMou, setSignedCollaboratingMou] =
    useState<SignedCollaboratingMouResult | null>(null);

  const isNurse = isRegisteredNurseProfession(form.profession);
  const submittedIsNurse = isRegisteredNurseProfession(submittedNurseInfo?.profession ?? form.profession);
  const isUploadingAny =
    documents.cv.status === 'uploading' ||
    documents.licence.status === 'uploading' ||
    documents.passport.status === 'uploading';

  const uploadedDocs = {
    cv: documents.cv.status === 'uploaded' ? documents.cv.storagePath : null,
    licence: documents.licence.status === 'uploaded' ? documents.licence.storagePath : null,
    passport: documents.passport.status === 'uploaded' ? documents.passport.storagePath : null,
  };
  const missingDocs = getMissingRecruitmentDocs(uploadedDocs);
  const allDocsUploaded = missingDocs.length === 0;
  const missingDocLabels = missingDocs.map((slot) => RECRUITMENT_DOC_SPECS[slot].shortTitle);

  const scrollCardTop = () => {
    window.requestAnimationFrame(() => {
      cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isUploadingAny) {
      setError('Please wait for your documents to finish uploading before submitting.');
      return;
    }

    if (!allDocsUploaded) {
      setError(
        `Please upload all 3 required supporting documents before submitting. Missing: ${missingDocLabels.join(', ')}.`
      );
      return;
    }

    setSubmitting(true);

    try {
      const uploadedPaths = {
        cv: documents.cv.storagePath,
        licence: documents.licence.storagePath,
        passport: documents.passport.storagePath,
      };
      const serializedPath = serializeRecruitmentDocuments(uploadedPaths);

      const res = await fetch('/api/public/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          years_experience: form.years_experience ? Number(form.years_experience) : null,
          supporting_document_path: serializedPath,
          documents: {
            cv: uploadedPaths.cv || undefined,
            licence: uploadedPaths.licence || undefined,
            passport: uploadedPaths.passport || undefined,
          },
        }),
      });
      const rawText = await res.text();
      let data: {
        error?: string;
        application_reference?: string;
        nurse_packet_token?: string;
        profession?: string;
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
            `Unable to submit application (server returned HTTP ${res.status}). Please try again shortly.`
        );
      } else if (!data.application_reference) {
        setError('Server did not return an application reference. Please try again.');
      } else {
        setAppRef(data.application_reference);
        if (data.nurse_packet_token) {
          setNursePacketToken(data.nurse_packet_token);
          setSubmittedNurseInfo({
            applicantName: form.applicant_name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            profession: data.profession || form.profession,
            qualifications: form.qualifications.trim(),
          });
        }
        setDocuments(createInitialUploadState());
        scrollCardTop();
      }
    } catch {
      setError('Network error submitting recruitment application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="relative min-h-[calc(100vh-4.25rem)] overflow-hidden bg-[#092E69] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      {/* Full-bleed atmospheric clinical team background */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-br from-[#092E69] via-[#0B3A82] to-[#079D8B]">
        <picture>
          <source
            type="image/webp"
            srcSet={OPTIMIZED_IMAGES.careersTeamBackdrop.webpSrcSet}
            sizes="100vw"
          />
          <img
            src={OPTIMIZED_IMAGES.careersTeamBackdrop.fallbackSrc}
            alt=""
            aria-hidden="true"
            width={OPTIMIZED_IMAGES.careersTeamBackdrop.width}
            height={OPTIMIZED_IMAGES.careersTeamBackdrop.height}
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-br from-[#092E69]/90 via-[#092E69]/74 to-[#079D8B]/56" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="mb-6 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3DB16] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Website</span>
        </a>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Editorial context column */}
          <div className="min-w-0 lg:col-span-5 text-white space-y-6 lg:sticky lg:top-24">
            <div className="space-y-3">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide">
                <span className="inline-block rounded-md bg-white px-2.5 py-1 font-extrabold text-[#092E69] shadow-sm">
                  ELIS-McCORNIEL CONSULT LTD
                </span>
                <span className="text-[#F3DB16]">Healthcare Careers</span>
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white [text-wrap:balance]">
                Join Our Multidisciplinary Clinical Team
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-slate-100">
                <strong className="inline-block rounded bg-white px-1.5 py-0.5 font-extrabold text-[#092E69]">
                  ELIS-McCORNIEL CONSULT LTD
                </strong>{' '}
                welcomes applications from licensed Nurses, Medical Doctors, Physiotherapists, and
                Dieticians committed to dignified home and bedside care.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/20 bg-white/10 backdrop-blur-md">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <picture>
                  <source
                    type="image/webp"
                    srcSet={OPTIMIZED_IMAGES.heroHomeNursing.webpSrcSet}
                    sizes="(max-width: 1024px) 100vw, 42vw"
                  />
                  <img
                    src={OPTIMIZED_IMAGES.heroHomeNursing.fallbackSrc}
                    alt="Home care nurse reviewing patient care plan"
                    width={OPTIMIZED_IMAGES.heroHomeNursing.width}
                    height={OPTIMIZED_IMAGES.heroHomeNursing.height}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center"
                  />
                </picture>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-[11px] font-semibold text-[#F3DB16]">
                  Clinical Practice Standards
                </p>
                <div className="space-y-2.5 text-xs text-slate-100">
                  <div className="flex items-start gap-2.5">
                    <Stethoscope className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Open to Registered Nurses, Medical Doctors, Physiotherapists, and Clinical
                      Dieticians
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Registered Nurses sign the 3-document Nursing Department packet; Medical
                      Doctors, Physiotherapists, Clinical Dieticians, and other roles complete the
                      Collaborating Healthcare Professionals MoU form with witness details and
                      thumbprint sign-off
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="h-4 w-4 text-[#F3DB16] shrink-0 mt-0.5" />
                    <span>
                      Coordinated home visits, hospital bedside care, day/night shifts, and live-in
                      clinical assignments
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-md space-y-2.5">
              <p className="text-[11px] font-semibold text-[#F3DB16]">
                Active Clinical Recruitment Tracks
              </p>
              <ul className="space-y-2 text-xs text-slate-100">
                {CLINICAL_JOB_OPENINGS.map((job) => (
                  <li key={job.slug} className="rounded-lg bg-white/5 px-3 py-2 border border-white/10">
                    <p className="font-bold text-white">{job.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-200">{job.qualifications}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Application form / Nurse compliance packet card */}
          <div
            ref={cardTopRef}
            className="min-w-0 lg:col-span-7 scroll-mt-24 rounded-2xl border border-white/25 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-9 shadow-2xl"
          >
            <div className="border-b border-slate-200 pb-5 mb-6">
              <p className="text-xs font-semibold text-[#079D8B]">
                Healthcare Careers · Recruitment
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#092E69]">
                {signedNursePacket
                  ? 'Nursing Application & Signed Documents Submitted'
                  : signedCollaboratingMou
                    ? 'Application & Signed MoU Submitted'
                    : appRef && nursePacketToken && submittedNurseInfo
                      ? submittedIsNurse
                        ? 'Step 2: Review & Sign Nursing Department Documents'
                        : 'Step 2: Collaborating Healthcare Professional MoU'
                      : 'Apply as a Healthcare Professional'}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                {signedNursePacket
                  ? 'Your application and thumbprint-signed compliance packet have been delivered directly to management.'
                  : signedCollaboratingMou
                    ? 'Your application, Memorandum of Understanding, witness details, and verified thumbprint have been delivered directly to management.'
                    : appRef && nursePacketToken && submittedNurseInfo
                      ? submittedIsNurse
                        ? 'Review all 3 documents — Staff Codes of Conduct, MOU & Undertaking, and your Registered Nurse Care Plan — then sign with your thumbprint.'
                        : `Complete the Memorandum of Understanding (MoU) for ${formatProfessionLabel(submittedNurseInfo.profession)} — read all 16 clauses, fill your details and optional witness, then sign with your thumbprint.`
                      : 'Submit your qualifications, registration PIN, and supporting CV or licence below for administrative credential verification.'}
              </p>
            </div>

            {appRef && signedCollaboratingMou && submittedNurseInfo ? (
              <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#057D6E] font-bold text-base">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <span>Collaborating Healthcare Professional MoU Submitted</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 rounded-lg border border-[#079D8B]/20 bg-white p-4 text-xs">
                  <div>
                    <p className="text-slate-500">Application Reference</p>
                    <p className="font-mono font-bold text-[#092E69]">{appRef}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">MoU Packet Reference</p>
                    <p className="font-mono font-bold text-[#092E69]">
                      {signedCollaboratingMou.packet_reference}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Professional Category</p>
                    <p className="font-semibold text-[#092E69]">
                      {signedCollaboratingMou.mou.professional_category}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Registration</p>
                    <p className="font-semibold text-slate-800">
                      {signedCollaboratingMou.mou.professional_registration_number} (
                      {signedCollaboratingMou.mou.professional_registration_body})
                    </p>
                  </div>
                  {signedCollaboratingMou.mou.witness_full_name && (
                    <div className="sm:col-span-2">
                      <p className="text-slate-500">Witness Recorded</p>
                      <p className="font-semibold text-slate-800">
                        {signedCollaboratingMou.mou.witness_full_name}
                        {signedCollaboratingMou.mou.witness_address_contact
                          ? ` · ${signedCollaboratingMou.mou.witness_address_contact}`
                          : ''}
                      </p>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <p className="text-slate-500">SHA-256 Verification Seal</p>
                    <p className="font-mono text-[11px] text-slate-700 break-all">
                      {signedCollaboratingMou.fingerprint_digest}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">
                  Your signed <strong>Collaborating Healthcare Professionals MoU</strong> along with
                  your verified thumbprint has been submitted directly to{' '}
                  <strong className="text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> through
                  the portal. Management has been notified to review your application.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <DownloadCollaboratingMouButton
                    applicationReference={appRef}
                    packetReference={signedCollaboratingMou.packet_reference}
                    phone={submittedNurseInfo.phone}
                    email={submittedNurseInfo.email || null}
                    qualifications={submittedNurseInfo.qualifications}
                    mou={signedCollaboratingMou.mou}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAppRef(null);
                      setNursePacketToken(null);
                      setSubmittedNurseInfo(null);
                      setSignedNursePacket(null);
                      setSignedCollaboratingMou(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 cursor-pointer"
                  >
                    Return to Application Form
                  </button>
                </div>
              </div>
            ) : appRef && signedNursePacket && submittedNurseInfo ? (
              <div className="rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#057D6E] font-bold text-base">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <span>
                    {submittedIsNurse
                      ? 'Nursing Packet Submitted via Portal'
                      : 'Compliance Packet Submitted via Portal'}
                  </span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-[#079D8B]/20 bg-white p-4 text-xs">
                  <div>
                    <p className="text-slate-500">Application Reference</p>
                    <p className="font-mono font-bold text-[#092E69]">{appRef}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Compliance Packet Reference</p>
                    <p className="font-mono font-bold text-[#092E69]">
                      {signedNursePacket.packet_reference}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-slate-500">SHA-256 Verification Seal</p>
                    <p className="font-mono text-[11px] text-slate-700 break-all">
                      {signedNursePacket.fingerprint_digest}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">
                  {submittedIsNurse ? (
                    <>
                      Your <strong>Staff Codes of Conduct</strong>,{' '}
                      <strong>MOU &amp; Professional Undertaking</strong>, and{' '}
                      <strong>Registered Nurse Care Plan</strong> along with your verified
                      thumbprint
                    </>
                  ) : (
                    <>
                      Your <strong>Staff Codes of Conduct</strong> and{' '}
                      <strong>MOU &amp; Professional Undertaking</strong> along with your verified
                      thumbprint
                    </>
                  )}{' '}
                  have been submitted directly to{' '}
                  <strong className="text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> through
                  the portal — <strong>no hardcopy submission is needed</strong>. Management has
                  been notified to review your application. Once approved, you will receive an{' '}
                  <strong>approval SMS</strong> confirming your application status.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <DownloadNursePacketButton
                    applicationReference={appRef}
                    applicantName={submittedNurseInfo.applicantName}
                    phone={submittedNurseInfo.phone}
                    email={submittedNurseInfo.email || null}
                    profession={submittedNurseInfo.profession}
                    qualifications={submittedNurseInfo.qualifications}
                    packet={signedNursePacket.packet}
                    label="Download Your Signed Copy (PDF)"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAppRef(null);
                      setNursePacketToken(null);
                      setSubmittedNurseInfo(null);
                      setSignedNursePacket(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 cursor-pointer"
                  >
                    Return to Application Form
                  </button>
                </div>
              </div>
            ) : appRef && nursePacketToken && submittedNurseInfo ? (
              submittedIsNurse ? (
                <NurseOnboardingPacket
                  mode="sign"
                  profession={submittedNurseInfo.profession}
                  applicationReference={appRef}
                  nursePacketToken={nursePacketToken}
                  applicantName={submittedNurseInfo.applicantName}
                  phone={submittedNurseInfo.phone}
                  email={submittedNurseInfo.email || null}
                  qualifications={submittedNurseInfo.qualifications}
                  onSubmitted={(result) => {
                    setSignedNursePacket(result);
                    scrollCardTop();
                  }}
                />
              ) : (
                <CollaboratingProfessionalMouForm
                  mode="sign"
                  profession={submittedNurseInfo.profession}
                  applicationReference={appRef}
                  nursePacketToken={nursePacketToken}
                  applicantName={submittedNurseInfo.applicantName}
                  phone={submittedNurseInfo.phone}
                  email={submittedNurseInfo.email || null}
                  qualifications={submittedNurseInfo.qualifications}
                  onSubmitted={(result) => {
                    setSignedCollaboratingMou(result);
                    scrollCardTop();
                  }}
                />
              )
            ) : appRef ? (
              <div className="rounded-xl border border-[#079D8B]/30 bg-[#F3F7FA] p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#079D8B] font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Application Submitted</span>
                </div>
                <p className="text-sm text-slate-700">
                  Reference number: <strong className="font-mono">{appRef}</strong>
                </p>
                <p className="text-xs leading-relaxed text-slate-600">
                  Your application has been received by{' '}
                  <strong>ELIS-McCORNIEL CONSULT LTD</strong> for management review. Once approved,
                  you will receive an SMS notification confirming your application approval and next
                  steps.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="rec-name" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="rec-name"
                      type="text"
                      required
                      value={form.applicant_name}
                      onChange={(e) => setForm({ ...form, applicant_name: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-phone" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                      Phone Number *
                    </label>
                    <input
                      id="rec-phone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="rec-email" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="rec-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-prof" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                      Profession *
                    </label>
                    <select
                      id="rec-prof"
                      value={form.profession}
                      onChange={(e) => setForm({ ...form, profession: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                    >
                      <option value="nurse">Registered Nurse</option>
                      <option value="doctor">Medical Doctor</option>
                      <option value="physiotherapist">Physiotherapist</option>
                      <option value="dietician">Clinical Dietician</option>
                      <option value="other">Other Healthcare Role</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="rec-exp" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                      Years of Experience
                    </label>
                    <input
                      id="rec-exp"
                      type="number"
                      min="0"
                      value={form.years_experience}
                      onChange={(e) => setForm({ ...form, years_experience: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                    />
                  </div>
                </div>

                {isNurse ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-3.5 text-xs text-slate-700">
                    <FileText className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
                    <div className="space-y-2 leading-relaxed">
                      <p>
                        <strong className="text-[#092E69]">Step 2 (All 3 Nursing Documents):</strong>{' '}
                        After you fill this form and click{' '}
                        <strong>Continue to Nursing Documents &amp; Thumbprint Sign-Off</strong>, you
                        will read all 3 documents (<strong>Staff Codes of Conduct</strong>,{' '}
                        <strong>MOU &amp; Professional Undertaking</strong>, and{' '}
                        <strong>Home Care Service — Individual Care Plan</strong>), complete your{' '}
                        <strong>thumbprint sign-off</strong> online, and submit directly through the
                        portal — no hardcopy required.
                      </p>
                      <p className="border-t border-[#079D8B]/20 pt-2 font-semibold text-[#092E69]">
                        This document is confidential and property of Elis-McCorniel Consult Ltd.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#079D8B]/30 bg-[#F2FBF9] p-3.5 text-xs text-slate-700">
                    <FileText className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
                    <div className="space-y-2 leading-relaxed">
                      <p>
                        <strong className="text-[#092E69]">
                          Step 2 (Collaborating Healthcare Professionals MoU):
                        </strong>{' '}
                        Because you selected{' '}
                        <strong>{formatProfessionLabel(form.profession)}</strong>, the next step
                        opens the official{' '}
                        <strong>Memorandum of Understanding (MoU)</strong> form (all 16 clauses)
                        for you to fill your registration details, optional witness details, and
                        complete your <strong>thumbprint sign-off</strong> online.
                      </p>
                      <p className="border-t border-[#079D8B]/20 pt-2 font-semibold text-[#092E69]">
                        ELIS-McCORNIEL CONSULT LTD · Care with Dignity, Service with Excellence.
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="rec-qual" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Qualifications &amp; Registration / PIN *
                  </label>
                  <input
                    id="rec-qual"
                    type="text"
                    required
                    value={form.qualifications}
                    onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                    placeholder="Degree, clinical certification, and regulatory body registration"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>

                <div>
                  <label htmlFor="rec-summary" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Relevant Clinical Experience *
                  </label>
                  <textarea
                    id="rec-summary"
                    rows={4}
                    required
                    value={form.experience_summary}
                    onChange={(e) => setForm({ ...form, experience_summary: e.target.value })}
                    placeholder="Describe your clinical background, home care experience, and areas of practice."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>

                <RecruitmentDocumentUploader
                  value={documents}
                  onChange={setDocuments}
                  disabled={submitting}
                />

                <div>
                  <label htmlFor="rec-info" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Additional Information
                  </label>
                  <input
                    id="rec-info"
                    type="text"
                    value={form.additional_info}
                    onChange={(e) => setForm({ ...form, additional_info: e.target.value })}
                    placeholder="Availability, preferred shifts, or regions"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#079D8B] focus:outline-none focus:ring-2 focus:ring-[#079D8B]/20"
                  />
                </div>

                <div className="space-y-3 pt-1">
                  {!allDocsUploaded ? (
                    <p
                      data-testid="docs-required-notice"
                      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                      <span>
                        Upload all 3 required documents to unlock submission. Still needed:{' '}
                        <strong>{missingDocLabels.join(', ')}</strong>.
                      </span>
                    </p>
                  ) : (
                    <p
                      data-testid="docs-ready-notice"
                      className="flex items-center gap-2 rounded-lg border border-[#079D8B]/40 bg-[#F2FBF9] px-3.5 py-2.5 text-xs font-medium text-[#057D6E]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#079D8B]" />
                      <span>All 3 required documents uploaded — ready to continue.</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || isUploadingAny || !allDocsUploaded}
                    title={
                      !allDocsUploaded
                        ? `Upload all required documents first: ${missingDocLabels.join(', ')}`
                        : undefined
                    }
                    className="w-full sm:w-auto min-h-[44px] rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white hover:bg-[#06214D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {isUploadingAny
                      ? 'Uploading Documents...'
                      : submitting
                        ? 'Saving Application...'
                        : isNurse
                          ? 'Continue to Nursing Documents & Thumbprint Sign-Off'
                          : 'Continue to MoU Form & Thumbprint Sign-Off'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
