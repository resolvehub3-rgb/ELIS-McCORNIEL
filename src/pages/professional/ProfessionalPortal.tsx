import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Home,
  Users,
  Wallet,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../components/PortalShell';
import { BrandLogoSpinner } from '../../components/BrandLogoSpinner';
import { NurseOnboardingPacket } from '../../components/NurseOnboardingPacket';
import { CollaboratingProfessionalMouForm } from '../../components/CollaboratingProfessionalMouForm';
import { isRegisteredNurseProfession } from '../../utils/nurseOnboardingDocs';
import { useAuth } from '../../hooks/useAuth';
import { supabase } from '../../lib/supabase';
import type {
  ClinicalReport,
  CompletionSubmission,
  ProfessionType,
  ProfessionalAssignment,
  ShiftRecord,
} from '../../types/database';
import { formatGhanaDate, formatGhanaDateTime, generateReferenceCode } from '../../utils/healthcare';

interface ProfessionalPortalProps {
  onNavigateHome: () => void;
}

const PROFESSION_REPORT_FIELDS: Record<ProfessionType, Array<{ key: string; label: string; placeholder: string }>> = {
  nurse: [
    { key: 'care_activities', label: 'Nursing Care Activities Performed', placeholder: 'Hygiene, vitals, wound dressing, patient comfort...' },
    { key: 'observations', label: 'Clinical Observations', placeholder: 'Observed condition, vital readings recorded during visit...' },
    { key: 'medication_administered', label: 'Medication Administration Record (Where Authorised)', placeholder: 'Medications administered/verified as prescribed...' },
    { key: 'patient_progress', label: 'Patient Progress', placeholder: 'Response to nursing care...' },
    { key: 'followup_issues', label: 'Issues Requiring Follow-Up', placeholder: 'Any observations requiring supervisor or physician review...' },
  ],
  doctor: [
    { key: 'consultation_notes', label: 'Consultation Notes', placeholder: 'History reviewed, examination summary...' },
    { key: 'clinical_observations', label: 'Clinical Observations', placeholder: 'Relevant findings...' },
    { key: 'assessment', label: 'Medical Assessment', placeholder: 'Clinical assessment...' },
    { key: 'treatment_recommendations', label: 'Treatment Recommendations', placeholder: 'Recommended care plan adjustments...' },
    { key: 'followup_requirements', label: 'Follow-Up Requirements', placeholder: 'Recommended next consultation or nursing checks...' },
  ],
  physiotherapist: [
    { key: 'therapy_activities', label: 'Therapy Activities', placeholder: 'Manual therapy, gait training, joint mobilisation...' },
    { key: 'exercises_performed', label: 'Exercises Performed', placeholder: 'Range of motion, strengthening exercises...' },
    { key: 'patient_response', label: 'Patient Response', placeholder: 'Tolerance, pain levels, mobility comfort...' },
    { key: 'rehab_progress', label: 'Rehabilitation Progress', placeholder: 'Functional mobility milestones...' },
    { key: 'followup_requirements', label: 'Follow-Up Requirements', placeholder: 'Home exercise guidance and next session plan...' },
  ],
  dietician: [
    { key: 'nutrition_assessment', label: 'Nutrition Assessment', placeholder: 'Appetite, hydration, dietary intake review...' },
    { key: 'dietary_recommendations', label: 'Dietary Recommendations', placeholder: 'Meal structure, hydration targets, food adjustments...' },
    { key: 'progress', label: 'Nutritional Progress', placeholder: 'Adherence and tolerance...' },
    { key: 'followup_requirements', label: 'Follow-Up Requirements', placeholder: 'Next nutrition review focus...' },
  ],
};

export const ProfessionalPortal: React.FC<ProfessionalPortalProps> = ({ onNavigateHome }) => {
  const { staffProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [assignments, setAssignments] = useState<ProfessionalAssignment[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [reports, setReports] = useState<ClinicalReport[]>([]);
  const [completions, setCompletions] = useState<CompletionSubmission[]>([]);
  const [payouts, setPayouts] = useState<Array<{ id: string; payout_reference: string; period_start: string; period_end: string; amount: number; currency: string; status: string }>>([]);

  // Complete Service Modal State
  const [completingShift, setCompletingShift] = useState<ShiftRecord | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');

  // Report Form State
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [reportScope, setReportScope] = useState<'daily' | 'visit' | 'shift'>('visit');
  const [reportPatientId, setReportPatientId] = useState('');
  const [reportShiftId, setReportShiftId] = useState('');
  const [reportFields, setReportFields] = useState<Record<string, string>>({});
  const [familySummary, setFamilySummary] = useState('');

  const loadProfessionalData = useCallback(async () => {
    if (!supabase || !staffProfile) {
      setLoading(false);
      return;
    }

    const [asgRes, shRes, repRes, compRes, payRes] = await Promise.all([
      supabase
        .from('professional_assignments')
        .select('*, patients(full_name, patient_code, residential_address, primary_care_needs)')
        .eq('staff_profile_id', staffProfile.id)
        .eq('status', 'active'),
      supabase
        .from('shifts')
        .select('*, patients(full_name, patient_code, residential_address)')
        .eq('staff_profile_id', staffProfile.id)
        .order('shift_start', { ascending: false }),
      supabase
        .from('clinical_reports')
        .select('*, patients(full_name, patient_code)')
        .eq('author_staff_id', staffProfile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('service_completion_submissions')
        .select('*, patients(full_name), shifts(shift_label, shift_start)')
        .eq('staff_profile_id', staffProfile.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('professional_payments')
        .select('*')
        .eq('staff_profile_id', staffProfile.id)
        .order('period_end', { ascending: false }),
    ]);

    const asgs = (asgRes.data as ProfessionalAssignment[]) || [];
    setAssignments(asgs);
    if (!reportPatientId && asgs[0]?.patient_id) {
      setReportPatientId(asgs[0].patient_id);
    }
    setShifts((shRes.data as ShiftRecord[]) || []);
    setReports((repRes.data as ClinicalReport[]) || []);
    setCompletions((compRes.data as CompletionSubmission[]) || []);
    setPayouts(payRes.data || []);
    setLoading(false);
  }, [staffProfile, reportPatientId]);

  useEffect(() => {
    void loadProfessionalData();
  }, [loadProfessionalData]);

  const handleConfirmAttendance = async (shift: ShiftRecord) => {
    if (!supabase) return;
    setFeedback(null);
    const { error } = await supabase
      .from('shifts')
      .update({
        status: 'in_progress',
        attendance_confirmed_at: new Date().toISOString(),
      })
      .eq('id', shift.id);

    if (error) {
      setFeedback({ type: 'err', text: error.message });
    } else {
      setFeedback({ type: 'ok', text: `Attendance confirmed for ${shift.shift_label}.` });
      void loadProfessionalData();
    }
  };

  const handleSubmitCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !staffProfile || !completingShift) return;
    setFeedback(null);

    const existingCount = completions.filter((c) => c.shift_id === completingShift.id).length;

    const { error: compErr } = await supabase.from('service_completion_submissions').insert({
      shift_id: completingShift.id,
      patient_id: completingShift.patient_id,
      care_arrangement_id: completingShift.care_arrangement_id,
      staff_profile_id: staffProfile.id,
      completion_notes: completionNotes.trim(),
      status: 'pending_review',
      submission_number: existingCount + 1,
    });

    if (compErr) {
      setFeedback({ type: 'err', text: compErr.message });
      return;
    }

    if (handoverNotes.trim()) {
      await supabase.from('handover_records').insert({
        shift_id: completingShift.id,
        patient_id: completingShift.patient_id,
        from_staff_id: staffProfile.id,
        handover_summary: handoverNotes.trim(),
      });
    }

    await supabase
      .from('shifts')
      .update({
        status: 'pending_approval',
        completion_notes: completionNotes.trim(),
        completion_submitted_at: new Date().toISOString(),
      })
      .eq('id', completingShift.id);

    setCompletingShift(null);
    setCompletionNotes('');
    setHandoverNotes('');
    setFeedback({
      type: 'ok',
      text: 'Service completion submitted for administration review. Ongoing care arrangement remains active.',
    });
    void loadProfessionalData();
  };

  const handleSaveReport = async (targetStatus: 'draft' | 'submitted') => {
    if (!supabase || !staffProfile || !reportPatientId) {
      setFeedback({ type: 'err', text: 'Please select an assigned patient.' });
      return;
    }
    setFeedback(null);

    if (editingReportId) {
      const { error } = await supabase
        .from('clinical_reports')
        .update({
          report_scope: reportScope,
          shift_id: reportShiftId || null,
          structured_content: reportFields,
          summary_for_family: familySummary.trim() || null,
          status: targetStatus,
          submitted_at: targetStatus === 'submitted' ? new Date().toISOString() : null,
        })
        .eq('id', editingReportId);

      if (error) {
        setFeedback({ type: 'err', text: error.message });
        return;
      }

      await supabase.from('report_history').insert({
        clinical_report_id: editingReportId,
        new_status: targetStatus,
        snapshot: reportFields,
        action_note: targetStatus === 'submitted' ? 'Submitted by professional' : 'Saved draft',
        acted_by: staffProfile.profile_id,
      });
    } else {
      const refCode = generateReferenceCode('EMC-RPT');
      const { data: inserted, error } = await supabase
        .from('clinical_reports')
        .insert({
          report_reference: refCode,
          report_scope: reportScope,
          profession: staffProfile.profession,
          patient_id: reportPatientId,
          shift_id: reportShiftId || null,
          author_staff_id: staffProfile.id,
          structured_content: reportFields,
          summary_for_family: familySummary.trim() || null,
          status: targetStatus,
          submitted_at: targetStatus === 'submitted' ? new Date().toISOString() : null,
        })
        .select()
        .single();

      if (error || !inserted) {
        setFeedback({ type: 'err', text: error?.message || 'Failed saving report.' });
        return;
      }

      await supabase.from('report_history').insert({
        clinical_report_id: inserted.id,
        new_status: targetStatus,
        snapshot: reportFields,
        action_note: 'Initial creation',
        acted_by: staffProfile.profile_id,
      });
    }

    setEditingReportId(null);
    setReportFields({});
    setFamilySummary('');
    setFeedback({
      type: 'ok',
      text: targetStatus === 'submitted' ? 'Clinical report submitted for review.' : 'Draft saved.',
    });
    void loadProfessionalData();
  };

  const profession: ProfessionType = staffProfile?.profession || 'nurse';
  const fieldsForDiscipline = PROFESSION_REPORT_FIELDS[profession];

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Professional Overview', icon: Home },
    { id: 'patients', label: 'Assigned Patients', icon: Users },
    { id: 'shifts', label: 'Visits & Shifts', icon: CalendarClock },
    { id: 'reports', label: 'Clinical Reports', icon: FileText },
    {
      id: 'completions',
      label: 'Completion Submissions',
      icon: ClipboardCheck,
      badgeCount: completions.filter((c) => c.status === 'returned').length,
    },
    { id: 'payouts', label: 'Compensation', icon: Wallet },
    {
      id: 'nursing-docs',
      label: profession === 'nurse' ? 'Nursing Documents' : 'Compliance Documents',
      icon: FileText,
    },
  ];

  return (
    <PortalShell
      portalTitle={`${profession.charAt(0).toUpperCase() + profession.slice(1)} Portal`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigateHome={onNavigateHome}
    >
      {feedback && (
        <div
          role="alert"
          className={`mb-5 flex items-center gap-2 rounded-lg border p-3.5 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <BrandLogoSpinner
            variant="inline"
            label="Loading professional workspace..."
          />
        </div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Assigned Patients</p>
                <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">{assignments.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Scheduled / Active Shifts</p>
                <p className="mt-2 text-2xl font-bold text-[#079D8B] tabular-nums">
                  {shifts.filter((s) => ['scheduled', 'in_progress', 'returned'].includes(s.status)).length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Reports Submitted</p>
                <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">{reports.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Returned Items</p>
                <p className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">
                  {completions.filter((c) => c.status === 'returned').length +
                    reports.filter((r) => r.status === 'requires_followup').length}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'patients' && (
            <div className="space-y-4">
              {assignments.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No active patient assignments yet.
                </div>
              ) : (
                assignments.map((asg) => (
                  <div key={asg.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#092E69]">
                        {asg.patients?.full_name} ({asg.patients?.patient_code})
                      </h2>
                      <span className="text-xs font-semibold text-[#079D8B]">Active Assignment</span>
                    </div>
                    <p className="text-xs text-slate-600">Location: {asg.patients?.residential_address}</p>
                    <p className="text-sm text-slate-700">
                      <strong>Assigned Responsibilities:</strong> {asg.responsibilities}
                    </p>
                    {asg.shift_pattern && (
                      <p className="text-xs text-slate-500">Shift Pattern: {asg.shift_pattern}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'shifts' && (
            <div className="space-y-4">
              {shifts.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No visits or shifts scheduled yet.
                </div>
              ) : (
                shifts.map((sh) => (
                  <div
                    key={sh.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#079D8B] capitalize">
                        {sh.status.replace('_', ' ')} · {sh.patients?.full_name}
                      </p>
                      <h3 className="text-sm font-bold text-[#092E69]">{sh.shift_label}</h3>
                      <p className="text-xs text-slate-600 tabular-nums">
                        {formatGhanaDateTime(sh.shift_start)} — {formatGhanaDateTime(sh.shift_end)}
                      </p>
                      {sh.return_reason && (
                        <p className="text-xs text-red-700 font-medium">
                          Returned by Admin: {sh.return_reason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {sh.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => void handleConfirmAttendance(sh)}
                          className="rounded-lg border border-[#092E69] px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] cursor-pointer"
                        >
                          Confirm Attendance
                        </button>
                      )}
                      {['scheduled', 'in_progress', 'returned'].includes(sh.status) && (
                        <button
                          type="button"
                          onClick={() => setCompletingShift(sh)}
                          className="rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] cursor-pointer"
                        >
                          Complete Service
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-[#092E69]">
                  {editingReportId ? 'Update / Resubmit Report' : `New ${profession.toUpperCase()} Report`}
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">Report Type</label>
                    <select
                      value={reportScope}
                      onChange={(e) => setReportScope(e.target.value as 'daily' | 'visit' | 'shift')}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="daily">Daily Report</option>
                      <option value="visit">Individual Visit Report</option>
                      <option value="shift">Shift Report</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">Patient *</label>
                    <select
                      value={reportPatientId}
                      onChange={(e) => setReportPatientId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    >
                      <option value="">Select assigned patient</option>
                      {assignments.map((a) => (
                        <option key={a.patient_id} value={a.patient_id}>
                          {a.patients?.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Linked Shift / Visit (Optional)
                  </label>
                  <select
                    value={reportShiftId}
                    onChange={(e) => setReportShiftId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">None / Daily general report</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shift_label} ({formatGhanaDate(s.shift_start)})
                      </option>
                    ))}
                  </select>
                </div>

                {fieldsForDiscipline.map((f) => (
                  <div key={f.key}>
                    <label className="block text-xs font-semibold text-[#092E69] mb-1">{f.label}</label>
                    <textarea
                      rows={2}
                      value={reportFields[f.key] || ''}
                      onChange={(e) =>
                        setReportFields((prev) => ({ ...prev, [f.key]: e.target.value }))
                      }
                      placeholder={f.placeholder}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                    />
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-semibold text-[#092E69] mb-1">
                    Non-Confidential Summary for Family Portal (Requires Admin Approval)
                  </label>
                  <textarea
                    rows={2}
                    value={familySummary}
                    onChange={(e) => setFamilySummary(e.target.value)}
                    placeholder="Optional general update suitable for family visibility once approved"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveReport('draft')}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-[#092E69] cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveReport('submitted')}
                    className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] cursor-pointer"
                  >
                    Submit Report for Review
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <h2 className="text-base font-bold text-[#092E69]">Submitted & Draft Reports</h2>
                {reports.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
                    No reports created yet.
                  </div>
                ) : (
                  reports.map((rep) => (
                    <div key={rep.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#092E69]">
                          {rep.report_reference}
                        </span>
                        <span className="font-semibold text-[#079D8B] capitalize">
                          {rep.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {rep.patients?.full_name} · {rep.report_scope} · {formatGhanaDate(rep.report_date)}
                      </p>
                      {rep.review_notes && (
                        <p className="text-xs text-amber-800 bg-amber-50 rounded p-2">
                          Admin Note: {rep.review_notes}
                        </p>
                      )}
                      {['draft', 'requires_followup'].includes(rep.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReportId(rep.id);
                            setReportPatientId(rep.patient_id);
                            setReportScope(rep.report_scope);
                            setReportShiftId(rep.shift_id || '');
                            setReportFields(rep.structured_content || {});
                            setFamilySummary(rep.summary_for_family || '');
                          }}
                          className="text-xs font-semibold text-[#092E69] underline cursor-pointer"
                        >
                          Edit & Resubmit
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'completions' && (
            <div className="space-y-3">
              {completions.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No service completion submissions yet. Open a shift under Visits &amp; Shifts and select
                  Complete Service.
                </div>
              ) : (
                completions.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#092E69]">
                        {c.shifts?.shift_label || 'Shift'} — {c.patients?.full_name} (Submission #
                        {c.submission_number})
                      </span>
                      <span className="font-semibold text-[#079D8B] capitalize">
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{c.completion_notes}</p>
                    {c.decision_reason && (
                      <p className="text-xs text-red-700 font-medium">
                        Admin Return Reason: {c.decision_reason}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'payouts' && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              {payouts.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-600">No compensation records yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F3F7FA]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Period</th>
                      <th className="px-4 py-3 font-semibold text-right">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono">{p.payout_reference}</td>
                        <td className="px-4 py-3 tabular-nums">
                          {p.period_start} — {p.period_end}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {p.currency} {Number(p.amount).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'nursing-docs' &&
            (isRegisteredNurseProfession(profession) ? (
              <NurseOnboardingPacket
                mode="portal"
                profession={profession}
                applicantName={staffProfile?.full_name}
              />
            ) : (
              <CollaboratingProfessionalMouForm
                mode="portal"
                profession={profession}
                applicantName={staffProfile?.full_name}
              />
            ))}
        </div>
      )}

      {/* Complete Service Modal */}
      {completingShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSubmitCompletion}
            className="w-full max-w-lg rounded-xl bg-white p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-[#092E69]">
              Complete Service: {completingShift.shift_label}
            </h2>
            <p className="text-xs text-slate-600">
              Patient: <strong>{completingShift.patients?.full_name}</strong>. Submitting completion sends
              this visit/shift to administration for approval without closing an ongoing care arrangement.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#092E69] mb-1">
                Completion Notes *
              </label>
              <textarea
                rows={4}
                required
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Summarise completed visit/shift activities and patient status..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#092E69] mb-1">
                Shift Handover Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={handoverNotes}
                onChange={(e) => setHandoverNotes(e.target.value)}
                placeholder="Key handover items for the next incoming professional..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCompletingShift(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] cursor-pointer"
              >
                Submit for Admin Approval
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalShell>
  );
};
