import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import { ServiceRequestTermsSection } from '../../components/ServiceRequestTermsSection';
import {
  EMPTY_SERVICE_REQUEST_TERMS,
  GENERAL_REQUEST_SERVICES,
  resolveGeneralServiceFromSelection,
  serviceRequiresTermsAndConditions,
  validateServiceRequestTerms,
  type ServiceRequestTermsRecord,
  type ServiceRequestTermsSelection,
} from '../../utils/serviceRequestTerms';

interface ServiceRequestFormProps {
  onSuccess?: (reference: string) => void;
  selectedService?: string | null;
  onShowAllServices?: () => void;
}

type FormSectionStep = 1 | 2;

const INITIAL_FORM_STATE = {
  requester_name: '',
  requester_phone: '',
  requester_email: '',
  patient_name: '',
  general_service_required: 'Home Nursing Care',
  patient_location: '',
  preferred_date: '',
  preferred_time: '',
  general_care_requirements: '',
  additional_notes: '',
  privacy_consent_accepted: false,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ServiceRequestForm: React.FC<ServiceRequestFormProps> = ({
  onSuccess,
  selectedService,
  onShowAllServices,
}) => {
  const lockedService = resolveGeneralServiceFromSelection(selectedService);
  const serviceOptions: ReadonlyArray<string> = lockedService
    ? [lockedService]
    : GENERAL_REQUEST_SERVICES;
  const formTopRef = useRef<HTMLDivElement | null>(null);
  const [step, setStep] = useState<FormSectionStep>(1);
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM_STATE,
    general_service_required: lockedService ?? INITIAL_FORM_STATE.general_service_required,
  }));
  const [terms, setTerms] = useState<ServiceRequestTermsSelection>(EMPTY_SERVICE_REQUEST_TERMS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedTerms, setSubmittedTerms] = useState<ServiceRequestTermsRecord | null>(null);
  const requiresTerms = serviceRequiresTermsAndConditions(form.general_service_required);

  useEffect(() => {
    if (!lockedService) return;
    setForm((prev) =>
      prev.general_service_required === lockedService
        ? prev
        : { ...prev, general_service_required: lockedService }
    );
    if (!serviceRequiresTermsAndConditions(lockedService)) {
      setStep(1);
    }
  }, [lockedService]);

  const scrollToFormTop = () => {
    window.requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const focusFieldById = (id: string) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el instanceof HTMLElement) {
        el.focus();
      }
    });
  };

  const validateBookingDetails = (): { ok: true } | { ok: false; error: string; fieldId: string } => {
    const suffix = requiresTerms
      ? 'before continuing to Terms & Conditions.'
      : 'before submitting your request.';
    if (!form.requester_name.trim()) {
      return {
        ok: false,
        error: `Please enter the requester full name ${suffix}`,
        fieldId: 'req-name',
      };
    }
    if (!form.requester_phone.trim()) {
      return {
        ok: false,
        error: `Please enter a contact phone number ${suffix}`,
        fieldId: 'req-phone',
      };
    }
    const emailTrimmed = form.requester_email.trim();
    if (emailTrimmed && !EMAIL_PATTERN.test(emailTrimmed)) {
      return {
        ok: false,
        error: 'Please enter a valid email address or leave the email field blank.',
        fieldId: 'req-email',
      };
    }
    if (!form.patient_name.trim()) {
      return {
        ok: false,
        error: `Please enter the patient name ${suffix}`,
        fieldId: 'patient-name',
      };
    }
    if (!form.general_service_required.trim()) {
      return {
        ok: false,
        error: 'Please select the general service required before continuing.',
        fieldId: 'req-service',
      };
    }
    if (!form.patient_location.trim()) {
      return {
        ok: false,
        error: `Please enter the patient location or area ${suffix}`,
        fieldId: 'req-location',
      };
    }
    return { ok: true };
  };

  const handleContinueToTerms = () => {
    const check = validateBookingDetails();
    if (!check.ok) {
      setError(check.error);
      focusFieldById(check.fieldId);
      return;
    }
    setError(null);
    setStep(2);
    scrollToFormTop();
  };

  const handleBackToDetails = () => {
    setError(null);
    setStep(1);
    scrollToFormTop();
  };

  const handleFieldChange = <K extends keyof typeof INITIAL_FORM_STATE>(
    key: K,
    value: (typeof INITIAL_FORM_STATE)[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'general_service_required' && !serviceRequiresTermsAndConditions(String(value))) {
      setStep(1);
    }
    if (error) setError(null);
  };

  const handleTermsChange = (nextTerms: ServiceRequestTermsSelection) => {
    setTerms(nextTerms);
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // For Home Nursing Care, pressing Enter inside Section 1 advances cleanly to Section 2
    if (requiresTerms && step === 1) {
      handleContinueToTerms();
      return;
    }

    setError(null);

    const detailsCheck = validateBookingDetails();
    if (!detailsCheck.ok) {
      if (requiresTerms) setStep(1);
      setError(detailsCheck.error);
      focusFieldById(detailsCheck.fieldId);
      return;
    }

    let termsRecord: ServiceRequestTermsRecord | null = null;
    if (requiresTerms) {
      const termsValidation = validateServiceRequestTerms(terms);
      if (!termsValidation.ok) {
        setError(termsValidation.error);
        scrollToFormTop();
        return;
      }
      termsRecord = termsValidation.record;
    }

    if (!form.privacy_consent_accepted) {
      setError('Please confirm that you agree to our privacy notice before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/service-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          terms_and_conditions: termsRecord,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit request. Please review your entries.');
      } else {
        setSubmittedRef(data.request_reference);
        setSubmittedTerms(termsRecord);
        onSuccess?.(data.request_reference);
        scrollToFormTop();
      }
    } catch {
      setError('Network error submitting request. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div
        ref={formTopRef}
        className="scroll-mt-24 rounded-xl border border-[#079D8B]/30 bg-[#F3F7FA] p-6 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-[#057D6E] shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-[#092E69]">Service Request Received</h3>
            <p className="text-sm text-slate-700">
              Your request has been logged for management review. Please retain your reference number:
            </p>
            <p className="inline-block rounded-md bg-white border border-slate-200 px-3 py-1.5 font-mono text-sm font-bold text-[#092E69] tabular-nums">
              {submittedRef}
            </p>
            {submittedTerms && (
              <div className="mt-2 rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-700 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#092E69]">
                  Recorded Terms &amp; Conditions
                </p>
                <p>
                  <strong className="text-[#092E69]">A. Shift:</strong>{' '}
                  {submittedTerms.shift_required_label}
                </p>
                <p>
                  <strong className="text-[#092E69]">B. Working Days:</strong>{' '}
                  {submittedTerms.working_days_label}
                  {submittedTerms.hospital_care_shift_label
                    ? ` — ${submittedTerms.hospital_care_shift_label}`
                    : ''}
                </p>
                <p>
                  <strong className="text-[#092E69]">C. Preferred Gender:</strong>{' '}
                  {submittedTerms.preferred_gender_label}
                </p>
                <p>
                  <strong className="text-[#092E69]">D. Feeding Arrangement:</strong>{' '}
                  {submittedTerms.feeding_arrangement_label}
                </p>
              </div>
            )}
            <p className="text-xs leading-relaxed text-slate-600">
              Please wait for admin approval. Once our management team approves your request, you
              will receive an SMS with a secure account activation link so you can set your
              password and access your Family Portal in real time with{' '}
              <strong className="font-bold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setSubmittedTerms(null);
                setTerms(EMPTY_SERVICE_REQUEST_TERMS);
                setForm({
                  ...INITIAL_FORM_STATE,
                  general_service_required:
                    lockedService ?? INITIAL_FORM_STATE.general_service_required,
                });
                setError(null);
                setStep(1);
              }}
              className="mt-3 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#092E69] hover:bg-slate-50 cursor-pointer"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    );
  }

  const privacyNoticeBlock = (
    <div className="rounded-lg border border-slate-200 bg-[#F3F7FA] p-4 space-y-3">
      <div className="flex items-start gap-2.5 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Privacy Notice:</strong> This public request captures initial coordination details
          only. Detailed clinical history and medical documents are collected securely after service
          confirmation through your authorised Family Portal. When approved by administration, you
          will receive an{' '}
          <strong className="font-bold text-[#092E69]">SMS with a secure account activation link</strong>{' '}
          so you can set your password and access your account in real time with{' '}
          <strong className="font-bold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>.
        </p>
      </div>
      <label className="flex items-start gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
        <input
          type="checkbox"
          checked={form.privacy_consent_accepted}
          onChange={(e) => handleFieldChange('privacy_consent_accepted', e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#079D8B]"
        />
        <span>
          I consent to <strong className="font-extrabold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> reviewing this initial request and contacting me to
          coordinate healthcare services.
        </span>
      </label>
    </div>
  );

  return (
    <div ref={formTopRef} className="scroll-mt-24 space-y-5">
      {/* Two-section progress indicator (Home Nursing Care only) */}
      {requiresTerms && (
        <nav aria-label="Service request steps" className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleBackToDetails}
            aria-current={step === 1 ? 'step' : undefined}
            className={`flex min-h-[48px] items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] cursor-pointer ${
              step === 1
                ? 'border-[#057D6E] bg-[#057D6E]/10 text-[#092E69] ring-1 ring-[#057D6E]/25'
                : 'border-[#057D6E]/35 bg-[#F3F7FA] text-[#092E69] hover:border-[#057D6E]/70'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                step === 2 ? 'bg-[#057D6E] text-white' : 'bg-[#092E69] text-white'
              }`}
            >
              {step === 2 ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : '1'}
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#057D6E]">
                Section 1
              </span>
              <span className="block truncate text-xs font-bold">Booking Details</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (step === 1) handleContinueToTerms();
            }}
            aria-current={step === 2 ? 'step' : undefined}
            className={`flex min-h-[48px] items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] cursor-pointer ${
              step === 2
                ? 'border-[#057D6E] bg-[#057D6E]/10 text-[#092E69] ring-1 ring-[#057D6E]/25'
                : 'border-slate-300 bg-white text-slate-700 hover:border-[#057D6E]/60 hover:bg-[#F3F7FA]'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                step === 2 ? 'bg-[#092E69] text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              2
            </span>
            <span className="min-w-0">
              <span
                className={`block text-[10px] font-semibold uppercase tracking-wide ${
                  step === 2 ? 'text-[#057D6E]' : 'text-slate-600'
                }`}
              >
                Section 2
              </span>
              <span className="block truncate text-xs font-bold">Terms &amp; Conditions</span>
            </span>
          </button>
        </nav>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!requiresTerms || step === 1 ? (
          <section aria-labelledby="booking-details-heading" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3
                  id="booking-details-heading"
                  className="text-sm font-bold uppercase tracking-wide text-[#092E69]"
                >
                  {requiresTerms ? '1. Requester & Patient Details' : 'Requester & Patient Details'}
                </h3>
                <p className="text-xs text-slate-600">
                  {requiresTerms
                    ? 'Fill in the required fields below, then continue to Terms & Conditions.'
                    : 'Complete the booking details below and submit your request.'}
                </p>
              </div>
              {requiresTerms && (
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  Step 1 of 2
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="req-name" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Requester Full Name *
                </label>
                <input
                  id="req-name"
                  type="text"
                  required
                  value={form.requester_name}
                  onChange={(e) => handleFieldChange('requester_name', e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="req-phone" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Phone Number *
                </label>
                <input
                  id="req-phone"
                  type="tel"
                  required
                  value={form.requester_phone}
                  onChange={(e) => handleFieldChange('requester_phone', e.target.value)}
                  placeholder="+233 ..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="req-email" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Email Address (Optional)
                </label>
                <input
                  id="req-email"
                  type="email"
                  value={form.requester_email}
                  onChange={(e) => handleFieldChange('requester_email', e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="patient-name" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Patient Name *
                </label>
                <input
                  id="patient-name"
                  type="text"
                  required
                  value={form.patient_name}
                  onChange={(e) => handleFieldChange('patient_name', e.target.value)}
                  placeholder="Name of person receiving care"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="req-service" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  General Service Required *
                </label>
                <select
                  id="req-service"
                  value={form.general_service_required}
                  onChange={(e) => handleFieldChange('general_service_required', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                >
                  {serviceOptions.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                </select>
                {lockedService && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600">
                    <span>Selected from Our Services.</span>
                    {onShowAllServices && (
                      <button
                        type="button"
                        onClick={onShowAllServices}
                        className="font-semibold text-[#057D6E] underline underline-offset-2 hover:text-[#04685B] cursor-pointer"
                      >
                        Show all services
                      </button>
                    )}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="req-location" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Patient Location / Area *
                </label>
                <input
                  id="req-location"
                  type="text"
                  required
                  value={form.patient_location}
                  onChange={(e) => handleFieldChange('patient_location', e.target.value)}
                  placeholder="Neighborhood / City / Hospital"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="req-date" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Preferred Start Date
                </label>
                <input
                  id="req-date"
                  type="date"
                  value={form.preferred_date}
                  onChange={(e) => handleFieldChange('preferred_date', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="req-time" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                  Preferred Time / Shift Preference
                </label>
                <input
                  id="req-time"
                  type="text"
                  value={form.preferred_time}
                  onChange={(e) => handleFieldChange('preferred_time', e.target.value)}
                  placeholder="e.g. Morning 08:00, Day shift, 24-hour"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="req-care" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                General Care Requirements (Avoid sensitive medical details here)
              </label>
              <textarea
                id="req-care"
                rows={3}
                value={form.general_care_requirements}
                onChange={(e) => handleFieldChange('general_care_requirements', e.target.value)}
                placeholder="Briefly describe support needed (e.g. post-discharge nursing visits, mobility support, meal guidance)."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="req-notes" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                Additional Notes
              </label>
              <input
                id="req-notes"
                type="text"
                value={form.additional_notes}
                onChange={(e) => handleFieldChange('additional_notes', e.target.value)}
                placeholder="Any scheduling preferences or accessibility notes"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
              />
            </div>

            {requiresTerms ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-600">
                  Next: Select your preferred shift, working days, gender, and feeding terms.
                </p>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white hover:bg-[#06214D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] transition-colors cursor-pointer shrink-0"
                >
                  <span>Continue to Terms &amp; Conditions</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                {privacyNoticeBlock}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] w-full sm:w-auto rounded-lg bg-[#057D6E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#04685B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Submitting Request...'
                      : 'Submit Healthcare Request & Wait for Admin Approval'}
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : (
          <section aria-label="Terms and Conditions and Submission" className="space-y-5">
            {/* Compact summary of Section 1 */}
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[#079D8B]/25 bg-[#F3F7FA] px-4 py-3 text-xs">
              <div className="space-y-1 text-slate-700 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#057D6E]">
                  Booking Summary (Step 1 of 2 Complete)
                </p>
                <p className="font-semibold text-[#092E69]">
                  {form.patient_name.trim()} &middot; {form.general_service_required}
                </p>
                <p className="text-slate-600">
                  {form.requester_name.trim()} ({form.requester_phone.trim()}) &middot;{' '}
                  {form.patient_location.trim()}
                  {form.preferred_date ? ` · Starts ${form.preferred_date}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleBackToDetails}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:border-[#057D6E] hover:text-[#057D6E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] transition-colors cursor-pointer shrink-0"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Details</span>
              </button>
            </div>

            <ServiceRequestTermsSection value={terms} onChange={handleTermsChange} />

            {privacyNoticeBlock}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleBackToDetails}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#092E69] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#057D6E] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Booking Details</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] w-full sm:w-auto rounded-lg bg-[#057D6E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#04685B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Submitting Request...'
                  : 'Submit Healthcare Request & Wait for Admin Approval'}
              </button>
            </div>
          </section>
        )}
      </form>
    </div>
  );
};

