import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { ServiceRequestTermsSection } from '../../components/ServiceRequestTermsSection';
import {
  EMPTY_SERVICE_REQUEST_TERMS,
  validateServiceRequestTerms,
  type ServiceRequestTermsRecord,
  type ServiceRequestTermsSelection,
} from '../../utils/serviceRequestTerms';

interface ServiceRequestFormProps {
  onSuccess?: (reference: string) => void;
}

const GENERAL_SERVICES = [
  'Home Nursing Care',
  'Medical Doctor Consultation',
  'Physiotherapy & Rehabilitation',
  'Dietician & Nutrition Services',
  'Hospital Care (Day / Night)',
  'Day & Night Rotational Care',
  '24-Hour Live-In Care',
  'Recurring Home Healthcare',
];

export const ServiceRequestForm: React.FC<ServiceRequestFormProps> = ({ onSuccess }) => {
  const [form, setForm] = useState({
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
  });

  const [terms, setTerms] = useState<ServiceRequestTermsSelection>(EMPTY_SERVICE_REQUEST_TERMS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedTerms, setSubmittedTerms] = useState<ServiceRequestTermsRecord | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const termsValidation = validateServiceRequestTerms(terms);
    if (!termsValidation.ok) {
      setError(termsValidation.error);
      return;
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
          terms_and_conditions: termsValidation.record,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit request. Please review your entries.');
      } else {
        setSubmittedRef(data.request_reference);
        setSubmittedTerms(termsValidation.record);
        onSuccess?.(data.request_reference);
      }
    } catch {
      setError('Network error submitting request. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="rounded-xl border border-[#079D8B]/30 bg-[#F3F7FA] p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-[#079D8B] shrink-0 mt-0.5" />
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
              will receive an SMS containing a verification link requiring fingerprint confirmation
              as proof—after which you will print the hardcopy of the verified documents and submit
              them to <strong className="font-bold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setSubmittedTerms(null);
                setTerms(EMPTY_SERVICE_REQUEST_TERMS);
                setForm({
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
                });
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

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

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
            onChange={(e) => setForm({ ...form, requester_name: e.target.value })}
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
            onChange={(e) => setForm({ ...form, requester_phone: e.target.value })}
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
            onChange={(e) => setForm({ ...form, requester_email: e.target.value })}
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
            onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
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
            onChange={(e) => setForm({ ...form, general_service_required: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
          >
            {GENERAL_SERVICES.map((srv) => (
              <option key={srv} value={srv}>
                {srv}
              </option>
            ))}
          </select>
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
            onChange={(e) => setForm({ ...form, patient_location: e.target.value })}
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
            onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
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
            onChange={(e) => setForm({ ...form, preferred_time: e.target.value })}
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
          onChange={(e) => setForm({ ...form, general_care_requirements: e.target.value })}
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
          onChange={(e) => setForm({ ...form, additional_notes: e.target.value })}
          placeholder="Any scheduling preferences or accessibility notes"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#079D8B] focus:outline-none"
        />
      </div>

      <ServiceRequestTermsSection value={terms} onChange={setTerms} />

      <div className="rounded-lg border border-slate-200 bg-[#F3F7FA] p-4 space-y-3">
        <div className="flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-[#079D8B] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Privacy Notice:</strong> This public request captures initial coordination details
            only. Detailed clinical history and medical documents are collected securely after service
            confirmation through your authorised Family Portal. When approved by administration, you
            will receive an{' '}
            <strong className="font-bold text-[#092E69]">SMS with a verification link</strong> as
            proof that requires fingerprinting; you will then need to print the hardcopy of the
            verified documents and submit them to{' '}
            <strong className="font-bold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong>.
          </p>
        </div>
        <label className="flex items-start gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={form.privacy_consent_accepted}
            onChange={(e) => setForm({ ...form, privacy_consent_accepted: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#079D8B]"
          />
          <span>
            I consent to <strong className="font-extrabold text-[#092E69]">ELIS-McCORNIEL CONSULT LTD</strong> reviewing this initial request and contacting me to
            coordinate healthcare services.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto rounded-lg bg-[#079D8B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#057D6E] disabled:opacity-60 transition-colors cursor-pointer"
      >
        {submitting
          ? 'Submitting Request...'
          : 'Submit Healthcare Request & Wait for Admin Approval'}
      </button>
    </form>
  );
};
