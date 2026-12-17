import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileUp,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CLINICAL_JOB_OPENINGS } from '../../utils/seo';

interface RecruitmentPageProps {
  onNavigate: (path: string) => void;
}

export const RecruitmentPage: React.FC<RecruitmentPageProps> = ({ onNavigate }) => {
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
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appRef, setAppRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let documentPath: string | undefined;
      if (file) {
        if (!supabase) {
          setError('File storage requires Supabase configuration. Submit without file or configure Supabase first.');
          setSubmitting(false);
          return;
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `applications/${Date.now()}_${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from('recruitment-documents')
          .upload(path, file);
        if (uploadErr) {
          setError(`Document upload failed: ${uploadErr.message}`);
          setSubmitting(false);
          return;
        }
        documentPath = path;
      }

      const res = await fetch('/api/public/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          years_experience: form.years_experience ? Number(form.years_experience) : null,
          supporting_document_path: documentPath,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit application.');
      } else {
        setAppRef(data.application_reference);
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
        <img
          src="/src/assets/images/careers_team_backdrop_1796399642629.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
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
                <img
                  src="/src/assets/images/hero_home_nursing_1796395292639.jpg"
                  alt="Home care nurse reviewing patient care plan"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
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
                      All qualifications and regulatory body PINs are verified by administration
                      prior to portal activation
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

          {/* Application form card */}
          <div className="min-w-0 lg:col-span-7 rounded-2xl border border-white/25 border-t-4 border-t-[#079D8B] bg-white p-6 sm:p-9 shadow-2xl">
            <div className="border-b border-slate-200 pb-5 mb-6">
              <p className="text-xs font-semibold text-[#079D8B]">
                Healthcare Careers · Recruitment
              </p>
              <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#092E69]">
                Apply as a Healthcare Professional
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                Submit your qualifications, registration PIN, and supporting CV or licence below for
                administrative credential verification.
              </p>
            </div>

            {appRef ? (
              <div className="rounded-xl border border-[#079D8B]/30 bg-[#F3F7FA] p-6 space-y-3">
                <div className="flex items-center gap-2 text-[#079D8B] font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Application Submitted</span>
                </div>
                <p className="text-sm text-slate-700">
                  Reference number: <strong className="font-mono">{appRef}</strong>
                </p>
                <p className="text-xs text-slate-600">
                  Our management team will review your qualifications and supporting documents and
                  notify you upon verification.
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

                <div>
                  <label htmlFor="rec-doc" className="block text-xs font-semibold text-[#092E69] mb-1.5">
                    Supporting Document (CV / Licence PDF or Image)
                  </label>
                  <label
                    htmlFor="rec-doc"
                    className="flex min-h-[48px] items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-[#F3F7FA] px-4 py-3 text-sm text-slate-600 cursor-pointer hover:border-[#079D8B] transition-colors"
                  >
                    <FileUp className="h-5 w-5 text-[#079D8B] shrink-0" />
                    <span className="truncate">{file ? file.name : 'Choose PDF, Word document, or image'}</span>
                    <input
                      id="rec-doc"
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                </div>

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

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto min-h-[44px] rounded-lg bg-[#092E69] px-6 py-3 text-sm font-semibold text-white hover:bg-[#06214D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#092E69] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Submitting Application...' : 'Submit Recruitment Application'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
