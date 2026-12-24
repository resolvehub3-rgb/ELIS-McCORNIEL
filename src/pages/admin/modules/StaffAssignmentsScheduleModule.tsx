import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  Plus,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { AdminEmptyState, AdminSurfaceCard } from '../../../components/AdminCardPrimitives';
import { AdminDeleteButton } from '../../../components/AdminDeleteButton';
import { authorizedFetch, supabase } from '../../../lib/supabase';
import { useAuth } from '../../../hooks/useAuth';
import type {
  CareArrangement,
  Patient,
  ProfessionType,
  ProfessionalAssignment,
  ShiftRecord,
  StaffProfile,
} from '../../../types/database';
import {
  detectShiftConflicts,
  formatGhanaDateTime,
  generateReferenceCode,
} from '../../../utils/healthcare';

interface StaffModuleProps {
  staff: StaffProfile[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
  onDeleted?: (id: string) => void;
}

export const StaffModule: React.FC<StaffModuleProps> = ({
  staff,
  onRefresh,
  onNotify,
  onDeleted,
}) => {
  const { profile } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    profession: 'nurse' as ProfessionType,
    phone: '',
    email: '',
    qualifications: '',
    registration_body: '',
    registration_number: '',
    license_number: '',
    license_expiry: '',
    bio_public: '',
    is_public: false,
  });

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    let photoUrl: string | null = null;
    if (photoFile) {
      const path = `profiles/${Date.now()}_${photoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: upErr } = await supabase.storage.from('staff-photos').upload(path, photoFile);
      if (upErr) {
        onNotify(`Photo upload failed: ${upErr.message}`, 'err');
        return;
      }
      const { data: pub } = supabase.storage.from('staff-photos').getPublicUrl(path);
      photoUrl = pub.publicUrl;
    }

    const code = generateReferenceCode('EMC-STF');
    const { error } = await supabase.from('staff_profiles').insert({
      staff_code: code,
      full_name: form.full_name.trim(),
      profession: form.profession,
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      photo_url: photoUrl,
      qualifications: form.qualifications.trim(),
      registration_body: form.registration_body.trim() || null,
      registration_number: form.registration_number.trim() || null,
      license_number: form.license_number.trim() || null,
      license_expiry: form.license_expiry || null,
      bio_public: form.bio_public.trim() || null,
      is_public: form.is_public,
      activation_status: 'pending_activation',
      created_by: profile?.id || null,
    });

    if (error) {
      onNotify(error.message, 'err');
      return;
    }

    setShowForm(false);
    setPhotoFile(null);
    onNotify(`Staff profile ${code} created (pending activation until assigned).`);
    onRefresh();
  };

  const handleVerifyStaff = async (member: StaffProfile) => {
    if (!supabase) return;
    await supabase
      .from('staff_profiles')
      .update({
        verification_status: 'verified',
        verified_by: profile?.id || null,
        verified_at: new Date().toISOString(),
      })
      .eq('id', member.id);
    onNotify(`${member.full_name} credentials marked verified.`);
    onRefresh();
  };

  const handleToggleSuspend = async (member: StaffProfile) => {
    if (!supabase) return;
    const nextStatus = member.activation_status === 'suspended' ? 'activated' : 'suspended';
    await supabase.from('staff_profiles').update({ activation_status: nextStatus }).eq('id', member.id);
    if (member.profile_id) {
      await supabase
        .from('profiles')
        .update({ account_status: nextStatus === 'suspended' ? 'suspended' : 'active' })
        .eq('id', member.profile_id);
    }
    if (nextStatus === 'suspended') {
      await authorizedFetch('/api/admin/notifications/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          event_name: 'staff_account_suspended',
          recipient_type: 'professional',
          recipient_reference: member.id,
          phone_number: member.phone,
          message_category: 'account_status',
          message_content:
            'ELIS-McCORNIEL CONSULT LTD: Your professional portal access has been suspended. Contact management for assistance.',
          idempotency_key: `suspend_${member.id}_${Date.now()}`,
        }),
      });
    }
    onNotify(`${member.full_name} account status updated to ${nextStatus}.`);
    onRefresh();
  };

  const handleResendActivation = async (member: StaffProfile) => {
    const res = await authorizedFetch('/api/admin/staff/send-activation', {
      method: 'POST',
      body: JSON.stringify({ staff_profile_id: member.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not send activation link.', 'err');
    } else {
      onNotify(`Activation link issued for ${member.full_name}.`);
      onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Manage nurses, doctors, physiotherapists, and dieticians. Accounts remain pending activation
          until first assignment.
        </p>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Professional
        </button>
      </div>

      {showForm && (
        <AdminSurfaceCard
          title="Add Healthcare Professional"
          subtitle="Credentials remain pending activation until assigned to a patient care arrangement"
          icon={UserCheck}
        >
          <form onSubmit={handleCreateStaff} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Full Name *"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={form.profession}
              onChange={(e) => setForm({ ...form, profession: e.target.value as ProfessionType })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="nurse">Nurse</option>
              <option value="doctor">Medical Doctor</option>
              <option value="physiotherapist">Physiotherapist</option>
              <option value="dietician">Dietician</option>
            </select>
            <input
              type="tel"
              required
              placeholder="Phone (+233...) *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Qualifications *"
              value={form.qualifications}
              onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              type="text"
              placeholder="Registration Body"
              value={form.registration_body}
              onChange={(e) => setForm({ ...form, registration_body: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Licence / PIN Number"
              value={form.license_number}
              onChange={(e) => setForm({ ...form, license_number: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={form.license_expiry}
              onChange={(e) => setForm({ ...form, license_expiry: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 items-center">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="text-xs text-slate-600"
            />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_public}
                onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
              />
              Authorise public profile visibility on website
            </label>
          </div>
          <textarea
            rows={2}
            placeholder="Approved public biography (only shown if public visibility is authorised)"
            value={form.bio_public}
            onChange={(e) => setForm({ ...form, bio_public: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Save Professional
            </button>
          </div>
          </form>
        </AdminSurfaceCard>
      )}

      <AdminSurfaceCard
        title="Healthcare Professionals Roster"
        subtitle={`${staff.length} registered profiles`}
        icon={UserCheck}
        noPadding
      >
        {staff.length === 0 ? (
          <AdminEmptyState
            icon={UserCheck}
            title="No healthcare professionals added yet"
            description="Add nurses, doctors, physiotherapists, or dieticians to assign them to patient care."
            actionLabel="Add Professional"
            onAction={() => setShowForm(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Profession</th>
                <th className="px-4 py-3 font-semibold">Verification</th>
                <th className="px-4 py-3 font-semibold">Activation</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-mono">{m.staff_code}</td>
                  <td className="px-4 py-3 font-semibold text-[#092E69]">{m.full_name}</td>
                  <td className="px-4 py-3 capitalize">{m.profession}</td>
                  <td className="px-4 py-3 capitalize">{m.verification_status}</td>
                  <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                    {m.activation_status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-3">
                      {m.verification_status !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => void handleVerifyStaff(m)}
                          className="text-[#079D8B] font-semibold hover:underline cursor-pointer"
                        >
                          Verify
                        </button>
                      )}
                      {m.activation_status !== 'activated' && (
                        <button
                          type="button"
                          onClick={() => void handleResendActivation(m)}
                          className="inline-flex items-center gap-1 text-[#092E69] font-semibold hover:underline cursor-pointer"
                        >
                          <Send className="h-3 w-3" />
                          Invite
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleSuspend(m)}
                        className="text-amber-700 font-semibold hover:underline cursor-pointer"
                      >
                        {m.activation_status === 'suspended' ? 'Reactivate' : 'Suspend'}
                      </button>
                      <AdminDeleteButton
                        entity="staff_profiles"
                        recordId={m.id}
                        recordLabel={`${m.full_name} (${m.staff_code})`}
                        warningText="Deleting this professional permanently removes their assignments, payouts, reports, and completion submissions linked to their staff record."
                        onDeleted={(id) => {
                          onDeleted?.(id);
                          onRefresh();
                        }}
                        onNotify={onNotify}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSurfaceCard>
    </div>
  );
};

interface ConfirmAssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  arrangements: CareArrangement[];
  staff: StaffProfile[];
  initialArrangementId?: string;
  initialPatientId?: string;
  onAssigned: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const ConfirmAssignModal: React.FC<ConfirmAssignModalProps> = ({
  isOpen,
  onClose,
  patients,
  arrangements,
  staff,
  initialArrangementId = '',
  initialPatientId = '',
  onAssigned,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [patientId, setPatientId] = useState(initialPatientId);
  const [arrangementId, setArrangementId] = useState(initialArrangementId);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [responsibilities, setResponsibilities] = useState('');
  const [shiftPattern, setShiftPattern] = useState('Day Shift 07:00–19:00');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const toggleStaff = (id: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !arrangementId || !patientId || selectedStaffIds.length === 0) {
      onNotify('Select a patient, care arrangement, and at least one professional.', 'err');
      return;
    }

    setSubmitting(true);
    for (const sid of selectedStaffIds) {
      const member = staff.find((s) => s.id === sid);
      const { data: asg, error } = await supabase
        .from('professional_assignments')
        .insert({
          care_arrangement_id: arrangementId,
          patient_id: patientId,
          staff_profile_id: sid,
          responsibilities: responsibilities.trim(),
          shift_pattern: shiftPattern.trim() || null,
          start_date: startDate,
          end_date: endDate || null,
          status: 'active',
          assigned_by: profile?.id || null,
        })
        .select()
        .single();

      if (error || !asg) {
        onNotify(error?.message || 'Error creating assignment.', 'err');
        continue;
      }

      await supabase.from('assignment_history').insert({
        assignment_id: asg.id,
        action: 'assigned',
        snapshot: asg,
        changed_by: profile?.id || null,
      });

      // Automatic staff activation check on first assignment
      if (member && member.activation_status === 'pending_activation') {
        await authorizedFetch('/api/admin/staff/send-activation', {
          method: 'POST',
          body: JSON.stringify({ staff_profile_id: member.id }),
        });
      } else if (member && member.activation_status === 'activated') {
        await authorizedFetch('/api/admin/notifications/dispatch', {
          method: 'POST',
          body: JSON.stringify({
            event_name: 'professional_assigned',
            recipient_type: 'professional',
            recipient_reference: member.id,
            phone_number: member.phone,
            message_category: 'assignment',
            message_content:
              'ELIS-McCORNIEL CONSULT LTD: You have a new care assignment. Please sign in to your professional portal to review details.',
            idempotency_key: `assign_${asg.id}`,
            in_app_profile_id: member.profile_id || undefined,
            in_app_title: 'New Care Assignment',
            in_app_deep_link: '/professional',
          }),
        });
      }
    }

    setSubmitting(false);
    onNotify('Professional assignments confirmed.');
    onAssigned();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
      <form
        onSubmit={handleConfirm}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-[#092E69]">Confirm &amp; Assign Healthcare Professionals</h2>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">Patient *</label>
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Select patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.patient_code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">Care Arrangement *</label>
            <select
              required
              value={arrangementId}
              onChange={(e) => setArrangementId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Select care arrangement</option>
              {arrangements
                .filter((a) => !patientId || a.patient_id === patientId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.arrangement_code})
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#092E69] mb-2">
            Select One or Multiple Professionals *
          </p>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
            {staff.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">No professionals available yet.</p>
            ) : (
              staff.map((m) => (
                <label
                  key={m.id}
                  className="flex items-start gap-3 p-3 text-xs hover:bg-[#F3F7FA] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedStaffIds.includes(m.id)}
                    onChange={() => toggleStaff(m.id)}
                    className="mt-0.5"
                  />
                  <div className="flex-1">
                    <p className="font-bold text-[#092E69]">
                      {m.full_name} · <span className="capitalize">{m.profession}</span>
                    </p>
                    <p className="text-slate-600">{m.qualifications}</p>
                    <p className="text-[11px] text-slate-500">
                      Verification: {m.verification_status} · Availability: {m.availability_status} ·
                      Account: {m.activation_status.replace('_', ' ')}
                    </p>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#092E69] mb-1">
            Assigned Responsibilities *
          </label>
          <textarea
            rows={2}
            required
            value={responsibilities}
            onChange={(e) => setResponsibilities(e.target.value)}
            placeholder="Specific duties for selected professional(s)..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">Shift / Schedule</label>
            <input
              type="text"
              value={shiftPattern}
              onChange={(e) => setShiftPattern(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">Start Date *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#092E69] mb-1">End Date (Optional)</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] cursor-pointer"
          >
            {submitting ? 'Confirming...' : 'Confirm Assignments'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface SchedulingModuleProps {
  patients: Patient[];
  arrangements: CareArrangement[];
  staff: StaffProfile[];
  shifts: ShiftRecord[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const SchedulingModule: React.FC<SchedulingModuleProps> = ({
  patients,
  arrangements,
  staff,
  shifts,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [viewFilter, setViewFilter] = useState<'all' | 'unfilled' | 'rotating'>('all');
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [form, setForm] = useState({
    patient_id: '',
    care_arrangement_id: '',
    staff_profile_id: '',
    shift_label: 'Day Shift (07:00–19:00)',
    shift_start: '',
    shift_end: '',
    is_recurring: false,
    recurrence_rule: 'daily_7d',
  });
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const checkConflicts = (staffId: string, start: string, end: string) => {
    if (!staffId || !start || !end) {
      setConflictWarning(null);
      return null;
    }
    const result = detectShiftConflicts(start, end, staffId, shifts, 8);
    setConflictWarning(result.hasConflict ? result.message : null);
    return result;
  };

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !form.patient_id || !form.care_arrangement_id || !form.shift_start || !form.shift_end) {
      onNotify('Patient, care arrangement, start time, and end time are required.', 'err');
      return;
    }

    if (form.staff_profile_id) {
      const conflict = detectShiftConflicts(
        form.shift_start,
        form.shift_end,
        form.staff_profile_id,
        shifts,
        8
      );
      if (conflict.hasConflict) {
        onNotify(conflict.message || 'Shift conflict detected.', 'err');
        return;
      }
    }

    const { error } = await supabase.from('shifts').insert({
      care_arrangement_id: form.care_arrangement_id,
      patient_id: form.patient_id,
      staff_profile_id: form.staff_profile_id || null,
      shift_label: form.shift_label.trim(),
      shift_start: new Date(form.shift_start).toISOString(),
      shift_end: new Date(form.shift_end).toISOString(),
      is_recurring: form.is_recurring,
      recurrence_rule: form.is_recurring ? form.recurrence_rule : null,
      status: form.staff_profile_id ? 'scheduled' : 'unfilled',
      created_by: profile?.id || null,
    });

    if (error) {
      onNotify(error.message, 'err');
      return;
    }

    setShowShiftForm(false);
    setConflictWarning(null);
    onNotify('Shift schedule saved.');
    onRefresh();
  };

  const visibleShifts = shifts.filter((s) => {
    if (viewFilter === 'unfilled') return s.status === 'unfilled' || !s.staff_profile_id;
    if (viewFilter === 'rotating') return s.is_recurring;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1">
          {(
            [
              ['all', 'All Shifts'],
              ['unfilled', 'Unfilled Shifts'],
              ['rotating', 'Recurring / 24h'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewFilter(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewFilter === id ? 'bg-[#092E69] text-white' : 'text-slate-600 hover:text-[#092E69]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowShiftForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <CalendarPlus className="h-4 w-4" />
          Schedule Shift / Visit
        </button>
      </div>

      {showShiftForm && (
        <AdminSurfaceCard
          title="Schedule Shift (Ghana Time — Africa/Accra)"
          subtitle="Automatic overlap and minimum rest-period conflict enforcement"
          icon={CalendarPlus}
        >
          <form onSubmit={handleCreateShift} className="space-y-4">
          {conflictWarning && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{conflictWarning}</span>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              required
              value={form.patient_id}
              onChange={(e) => setForm({ ...form, patient_id: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Select Patient *</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
            <select
              required
              value={form.care_arrangement_id}
              onChange={(e) => setForm({ ...form, care_arrangement_id: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Care Arrangement *</option>
              {arrangements
                .filter((a) => !form.patient_id || a.patient_id === form.patient_id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
            </select>
            <select
              value={form.staff_profile_id}
              onChange={(e) => {
                const sid = e.target.value;
                setForm({ ...form, staff_profile_id: sid });
                checkConflicts(sid, form.shift_start, form.shift_end);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Leave Unfilled (Assign Later)</option>
              {staff.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} ({m.profession})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={form.shift_label}
              onChange={(e) => setForm({ ...form, shift_label: e.target.value })}
              placeholder="Shift Label (e.g. Night Shift 19:00–07:00)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="datetime-local"
              required
              value={form.shift_start}
              onChange={(e) => {
                setForm({ ...form, shift_start: e.target.value });
                checkConflicts(form.staff_profile_id, e.target.value, form.shift_end);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="datetime-local"
              required
              value={form.shift_end}
              onChange={(e) => {
                setForm({ ...form, shift_end: e.target.value });
                checkConflicts(form.staff_profile_id, form.shift_start, e.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_recurring}
              onChange={(e) => setForm({ ...form, is_recurring: e.target.checked })}
            />
            Mark as part of recurring / 24-hour rotating shift schedule
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowShiftForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(conflictWarning)}
              className="rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              Save Shift
            </button>
          </div>
          </form>
        </AdminSurfaceCard>
      )}

      <AdminSurfaceCard
        title="Shift Roster & Coverage"
        subtitle={`${visibleShifts.length} shifts matching current filter`}
        icon={Calendar}
        noPadding
      >
        {visibleShifts.length === 0 ? (
          <AdminEmptyState
            icon={Calendar}
            title="No shifts scheduled yet"
            description="Schedule day, night, overnight, or recurring visits with automatic conflict checks."
            actionLabel="Schedule Shift / Visit"
            onAction={() => setShowShiftForm(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
              <tr>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Shift</th>
                <th className="px-4 py-3 font-semibold">Assigned Professional</th>
                <th className="px-4 py-3 font-semibold">Start (Africa/Accra)</th>
                <th className="px-4 py-3 font-semibold">End (Africa/Accra)</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleShifts.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-semibold text-[#092E69]">{s.patients?.full_name}</td>
                  <td className="px-4 py-3">{s.shift_label}</td>
                  <td className="px-4 py-3">
                    {s.staff_profiles?.full_name || (
                      <span className="text-amber-700 font-semibold">Unfilled</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatGhanaDateTime(s.shift_start)}</td>
                  <td className="px-4 py-3 tabular-nums">{formatGhanaDateTime(s.shift_end)}</td>
                  <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                    {s.status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <AdminDeleteButton
                      entity="shifts"
                      recordId={s.id}
                      recordLabel={`${s.shift_label} (${s.patients?.full_name || 'Shift'})`}
                      warningText="Deleting this shift also removes any handover records and completion submissions attached to it."
                      onDeleted={() => onRefresh()}
                      onNotify={onNotify}
                    />
                  </td>
                </tr>
              ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSurfaceCard>
    </div>
  );
};
