import React, { useState } from 'react';
import { Activity, Check, ClipboardCheck, Eye, FileText, RotateCcw, Stethoscope } from 'lucide-react';
import { AdminEmptyState, AdminSurfaceCard } from '../../../components/AdminCardPrimitives';
import { AdminDeleteButton } from '../../../components/AdminDeleteButton';
import { authorizedFetch, supabase } from '../../../lib/supabase';
import { useAuth } from '../../../hooks/useAuth';
import type {
  CareArrangement,
  ClinicalReport,
  CompletionSubmission,
  Patient,
} from '../../../types/database';
import { formatGhanaDate, formatGhanaDateTime } from '../../../utils/healthcare';

interface CareManagementModuleProps {
  patients: Patient[];
  arrangements: CareArrangement[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const CareManagementModule: React.FC<CareManagementModuleProps> = ({
  patients,
  arrangements,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [patientId, setPatientId] = useState('');
  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState('');
  const [instructions, setInstructions] = useState('');

  const handleSaveCarePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !patientId) return;
    const { error } = await supabase.from('care_plans').insert({
      patient_id: patientId,
      title: title.trim(),
      objectives: objectives.trim(),
      care_instructions: instructions.trim(),
      status: 'active',
      created_by: profile?.id || null,
      approved_by: profile?.id || null,
    });

    if (error) {
      onNotify(error.message, 'err');
    } else {
      setTitle('');
      setObjectives('');
      setInstructions('');
      onNotify('Care plan created.');
      onRefresh();
    }
  };

  const handleCloseArrangement = async (arr: CareArrangement) => {
    if (!supabase) return;
    await supabase
      .from('care_arrangements')
      .update({
        status: 'completed',
        closed_by: profile?.id || null,
        closed_at: new Date().toISOString(),
      })
      .eq('id', arr.id);
    onNotify(`Care arrangement ${arr.arrangement_code} closed.`);
    onRefresh();
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-5">
        <AdminSurfaceCard
          title="Create Patient Care Plan"
          subtitle="Define clinical objectives and authorised home care instructions"
          icon={ClipboardCheck}
        >
          <form onSubmit={handleSaveCarePlan} className="space-y-3.5">
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            >
              <option value="">Select Patient *</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.patient_code})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Care Plan Title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <textarea
              rows={3}
              required
              placeholder="Care Objectives *"
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <textarea
              rows={3}
              required
              placeholder="Authorised Care Instructions *"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#092E69] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
            >
              Save Care Plan
            </button>
          </form>
        </AdminSurfaceCard>
      </div>

      <div className="min-w-0 lg:col-span-7">
        <AdminSurfaceCard
          title="Care Arrangements Lifecycle"
          subtitle={`${arrangements.length} care arrangements recorded`}
          icon={Activity}
          noPadding
        >
          {arrangements.length === 0 ? (
            <AdminEmptyState
              icon={Activity}
              title="No care arrangements active yet"
              description="Confirm a service request to establish an ongoing or scheduled patient care arrangement."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {arrangements.map((arr) => (
                <div
                  key={arr.id}
                  className="px-5 py-4 sm:px-6 flex items-center justify-between gap-3 text-xs hover:bg-[#F3F7FA]/60 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#092E69] truncate">{arr.title}</p>
                    <p className="mt-0.5 text-slate-500 truncate">
                      {arr.arrangement_code} · {arr.patients?.full_name} ·{' '}
                      <span className="capitalize font-medium text-[#079D8B]">{arr.status}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {arr.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => void handleCloseArrangement(arr)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] shrink-0 cursor-pointer"
                      >
                        Close Arrangement
                      </button>
                    )}
                    <AdminDeleteButton
                      entity="care_arrangements"
                      recordId={arr.id}
                      recordLabel={`${arr.title} (${arr.arrangement_code})`}
                      warningText="Deleting this arrangement also removes its assigned shifts, handovers, and professional assignments."
                      variant="button"
                      onDeleted={() => onRefresh()}
                      onNotify={onNotify}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminSurfaceCard>
      </div>
    </div>
  );
};

interface ClinicalRecordsModuleProps {
  reports: ClinicalReport[];
  completions: CompletionSubmission[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const ClinicalRecordsAndCompletionsModule: React.FC<ClinicalRecordsModuleProps> = ({
  reports,
  completions,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [returnTarget, setReturnTarget] = useState<CompletionSubmission | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const handleApproveCompletion = async (item: CompletionSubmission) => {
    if (!supabase) return;
    await supabase
      .from('service_completion_submissions')
      .update({
        status: 'approved',
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    if (item.shift_id) {
      await supabase
        .from('shifts')
        .update({
          status: 'completed',
          approved_by: profile?.id || null,
          approved_at: new Date().toISOString(),
        })
        .eq('id', item.shift_id);
    }

    // Notify linked family representatives without closing ongoing care arrangement
    const { data: rels } = await supabase
      .from('family_patient_relationships')
      .select('family_accounts(profile_id, phone)')
      .eq('patient_id', item.patient_id);

    for (const r of rels || []) {
      const fam = r.family_accounts as unknown as { profile_id?: string; phone?: string } | null;
      if (fam?.phone) {
        await authorizedFetch('/api/admin/notifications/dispatch', {
          method: 'POST',
          body: JSON.stringify({
            event_name: 'service_completion_approved',
            recipient_type: 'family',
            recipient_reference: item.id,
            phone_number: fam.phone,
            message_category: 'service_completion',
            message_content:
              'ELIS-McCORNIEL CONSULT LTD: A scheduled care visit or shift has been completed and approved. Sign in to view updates.',
            idempotency_key: `comp_ok_${item.id}_${fam.phone}`,
            in_app_profile_id: fam.profile_id,
            in_app_title: 'Visit / Shift Completed',
            in_app_deep_link: '/family',
          }),
        });
      }
    }

    onNotify('Service completion approved and family notified. Ongoing care arrangement preserved.');
    onRefresh();
  };

  const handleReturnCompletion = async () => {
    if (!supabase || !returnTarget || !returnReason.trim()) return;
    await supabase
      .from('service_completion_submissions')
      .update({
        status: 'returned',
        decision_reason: returnReason.trim(),
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', returnTarget.id);

    if (returnTarget.shift_id) {
      await supabase
        .from('shifts')
        .update({ status: 'returned', return_reason: returnReason.trim() })
        .eq('id', returnTarget.shift_id);
    }

    setReturnTarget(null);
    setReturnReason('');
    onNotify('Submission returned to professional for correction.');
    onRefresh();
  };

  const handleReviewReport = async (
    rep: ClinicalReport,
    status: 'reviewed' | 'requires_followup',
    makeFamilyVisible: boolean
  ) => {
    if (!supabase) return;
    await supabase
      .from('clinical_reports')
      .update({
        status,
        family_visible: makeFamilyVisible,
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', rep.id);

    await supabase.from('report_history').insert({
      clinical_report_id: rep.id,
      previous_status: rep.status,
      new_status: status,
      snapshot: rep.structured_content,
      action_note: `Reviewed by admin (family_visible=${makeFamilyVisible})`,
      acted_by: profile?.id || null,
    });

    onNotify(`Report ${rep.report_reference} marked ${status}.`);
    onRefresh();
  };

  return (
    <div className="space-y-8">
      {/* Pending Service Completion Approvals */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#092E69]">
            Service Completion Review Queue (
            <span className="tabular-nums">
              {completions.filter((c) => c.status === 'pending_review').length}
            </span>{' '}
            pending)
          </h2>
        </div>
        {completions.length === 0 ? (
          <AdminSurfaceCard>
            <AdminEmptyState
              icon={Stethoscope}
              title="No service completion submissions awaiting review"
              description="Shift and visit completions submitted by healthcare professionals will appear here for verification."
            />
          </AdminSurfaceCard>
        ) : (
          <div className="space-y-3">
            {completions.map((c) => (
              <article
                key={c.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#092E69]">
                    {c.shifts?.shift_label || 'Shift'} · Patient: {c.patients?.full_name} · Staff:{' '}
                    {c.staff_profiles?.full_name} ({c.staff_profiles?.profession})
                  </span>
                  <span className="font-semibold text-[#079D8B] capitalize">
                    {c.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">{c.completion_notes}</p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  Submitted {formatGhanaDateTime(c.created_at)} · Attempt #{c.submission_number}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap gap-2">
                    {c.status === 'pending_review' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleApproveCompletion(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve Visit / Shift
                        </button>
                        <button
                          type="button"
                          onClick={() => setReturnTarget(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Return with Reason
                        </button>
                      </>
                    )}
                  </div>
                  <AdminDeleteButton
                    entity="service_completion_submissions"
                    recordId={c.id}
                    recordLabel={`${c.shifts?.shift_label || 'Completion'} (${c.patients?.full_name || 'Patient'})`}
                    variant="button"
                    onDeleted={() => onRefresh()}
                    onNotify={onNotify}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Clinical Reports Queue */}
      <section className="space-y-3.5">
        <h2 className="text-sm font-bold text-[#092E69]">Clinical Reports Review</h2>
        {reports.length === 0 ? (
          <AdminSurfaceCard>
            <AdminEmptyState
              icon={FileText}
              title="No clinical reports submitted yet"
              description="Structured nursing, doctor, physiotherapy, and dietician notes appear here for administrative review."
            />
          </AdminSurfaceCard>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#092E69]">
                    {rep.report_reference} · {rep.report_scope.toUpperCase()} · {rep.profession}
                  </span>
                  <span className="font-semibold text-[#079D8B] capitalize">
                    {rep.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Patient: <strong className="text-[#092E69]">{rep.patients?.full_name}</strong> · Author:{' '}
                  {rep.staff_profiles?.full_name} · Date: {formatGhanaDate(rep.report_date)}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 rounded-xl bg-[#F3F7FA] p-4 text-xs">
                  {Object.entries(rep.structured_content || {}).map(([k, v]) => (
                    <div key={k}>
                      <p className="font-semibold text-[#092E69] capitalize">{k.replace(/_/g, ' ')}</p>
                      <p className="mt-0.5 text-slate-700">{v || '—'}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap gap-2">
                    {rep.status !== 'reviewed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleReviewReport(rep, 'reviewed', true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Approve &amp; Share Summary with Family
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewReport(rep, 'reviewed', false)}
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] transition-colors cursor-pointer"
                        >
                          Approve (Internal Only)
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewReport(rep, 'requires_followup', false)}
                          className="rounded-lg border border-amber-300 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer"
                        >
                          Flag Follow-Up
                        </button>
                      </>
                    )}
                  </div>
                  <AdminDeleteButton
                    entity="clinical_reports"
                    recordId={rep.id}
                    recordLabel={`Report ${rep.report_reference}`}
                    variant="button"
                    onDeleted={() => onRefresh()}
                    onNotify={onNotify}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#092E69]">Return Service Completion</h3>
            <textarea
              rows={3}
              required
              placeholder="Explain what needs correction before approval..."
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!returnReason.trim()}
                onClick={() => void handleReturnCompletion()}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                Return to Professional
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
