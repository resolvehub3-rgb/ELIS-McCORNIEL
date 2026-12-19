import React, { useState } from 'react';
import { Check, ClipboardList, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { AdminEmptyState, AdminSurfaceCard } from '../../../components/AdminCardPrimitives';
import { authorizedFetch, supabase } from '../../../lib/supabase';
import { useAuth } from '../../../hooks/useAuth';
import type { Patient, ServiceRequest } from '../../../types/database';
import { formatGhanaDate, formatGhanaDateTime, generateReferenceCode } from '../../../utils/healthcare';
import {
  buildTermsPlainTextBlock,
  extractServiceRequestTerms,
  mapTermsToArrangementType,
  stripEmbeddedTermsFromNotes,
} from '../../../utils/serviceRequestTerms';

interface PatientsModuleProps {
  patients: Patient[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const PatientsModule: React.FC<PatientsModuleProps> = ({
  patients,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    residential_address: '',
    city_area: '',
    date_of_birth: '',
    gender: 'prefer_not_to_say',
    primary_care_needs: '',
    emergency_name: '',
    emergency_relationship: '',
    emergency_phone: '',
  });
  const [familyModalPatient, setFamilyModalPatient] = useState<Patient | null>(null);
  const [familyForm, setFamilyForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    relationshipLabel: 'Family Representative',
  });

  const filtered = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      p.patient_code.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const code = generateReferenceCode('EMC-PT');
    const { data: created, error } = await supabase
      .from('patients')
      .insert({
        patient_code: code,
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        residential_address: form.residential_address.trim(),
        city_area: form.city_area.trim() || null,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender,
        primary_care_needs: form.primary_care_needs.trim() || null,
        created_by: profile?.id || null,
      })
      .select()
      .single();

    if (error || !created) {
      onNotify(error?.message || 'Failed creating patient', 'err');
      return;
    }

    if (form.emergency_name.trim() && form.emergency_phone.trim()) {
      await supabase.from('emergency_contacts').insert({
        patient_id: created.id,
        contact_name: form.emergency_name.trim(),
        relationship: form.emergency_relationship.trim() || 'Family',
        phone_primary: form.emergency_phone.trim(),
        is_primary: true,
      });
    }

    await supabase.from('audit_logs').insert({
      actor_profile_id: profile?.id,
      actor_role: profile?.role,
      action: 'patient_registered',
      entity_type: 'patients',
      entity_id: created.id,
      details: { patient_code: code },
    });

    setShowForm(false);
    setForm({
      full_name: '',
      phone: '',
      residential_address: '',
      city_area: '',
      date_of_birth: '',
      gender: 'prefer_not_to_say',
      primary_care_needs: '',
      emergency_name: '',
      emergency_relationship: '',
      emergency_phone: '',
    });
    onNotify(`Patient ${code} registered.`);
    onRefresh();
  };

  const handleProvisionFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyModalPatient) return;
    const res = await authorizedFetch('/api/admin/family/provision', {
      method: 'POST',
      body: JSON.stringify({
        ...familyForm,
        patientId: familyModalPatient.id,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Failed provisioning family portal account', 'err');
    } else {
      onNotify(`Family account created and linked to ${familyModalPatient.full_name}.`);
      setFamilyModalPatient(null);
      setFamilyForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        relationshipLabel: 'Family Representative',
      });
      onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patients by name or code..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Register Patient
        </button>
      </div>

      {showForm && (
        <AdminSurfaceCard
          title="Register New Patient"
          subtitle="Create a verified patient profile and optional emergency contact"
          icon={UserPlus}
        >
          <form onSubmit={handleCreatePatient} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder="Patient Full Name *"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="tel"
              placeholder="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Residential Address *"
              value={form.residential_address}
              onChange={(e) => setForm({ ...form, residential_address: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="prefer_not_to_say">Gender: Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Primary care needs & mobility notes"
            value={form.primary_care_needs}
            onChange={(e) => setForm({ ...form, primary_care_needs: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="grid gap-3 sm:grid-cols-3 border-t border-slate-100 pt-3">
            <input
              type="text"
              placeholder="Emergency Contact Name"
              value={form.emergency_name}
              onChange={(e) => setForm({ ...form, emergency_name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Relationship"
              value={form.emergency_relationship}
              onChange={(e) => setForm({ ...form, emergency_relationship: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="tel"
              placeholder="Emergency Contact Phone"
              value={form.emergency_phone}
              onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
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
              Save Patient
            </button>
          </div>
          </form>
        </AdminSurfaceCard>
      )}

      <AdminSurfaceCard
        title="Patient Registry"
        subtitle={`${filtered.length} matching records`}
        icon={Users}
        noPadding
      >
        {filtered.length === 0 ? (
          <AdminEmptyState
            icon={Users}
            title="No patients registered yet"
            description="Register your first patient or convert an accepted service request."
            actionLabel="Register Patient"
            onAction={() => setShowForm(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Full Name</th>
                <th className="px-4 py-3 font-semibold">Address</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((pt) => (
                <tr key={pt.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold">{pt.patient_code}</td>
                  <td className="px-4 py-3 font-semibold text-[#092E69]">{pt.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{pt.residential_address}</td>
                  <td className="px-4 py-3 tabular-nums">{formatGhanaDate(pt.created_at)}</td>
                  <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">{pt.status}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPatient(pt)}
                      className="text-[#092E69] font-semibold hover:underline cursor-pointer"
                    >
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setFamilyModalPatient(pt)}
                      className="inline-flex items-center gap-1 text-[#079D8B] font-semibold hover:underline cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Family Account
                    </button>
                  </td>
                </tr>
              ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSurfaceCard>

      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#092E69]">{selectedPatient.full_name}</h3>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs font-mono text-slate-500">{selectedPatient.patient_code}</p>
            <p className="text-xs text-slate-700">Address: {selectedPatient.residential_address}</p>
            <p className="text-xs text-slate-700">Phone: {selectedPatient.phone || 'Not provided'}</p>
            <p className="text-xs text-slate-700">
              Primary Care Needs: {selectedPatient.primary_care_needs || 'None recorded'}
            </p>
          </div>
        </div>
      )}

      {familyModalPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleProvisionFamily}
            className="w-full max-w-md rounded-xl bg-white p-6 space-y-3 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#092E69]">
              Create Family Portal Account for {familyModalPatient.full_name}
            </h3>
            <input
              type="text"
              required
              placeholder="Family Representative Name *"
              value={familyForm.fullName}
              onChange={(e) => setFamilyForm({ ...familyForm, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              placeholder="Sign-In Email *"
              value={familyForm.email}
              onChange={(e) => setFamilyForm({ ...familyForm, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="tel"
              required
              placeholder="Phone Number *"
              value={familyForm.phone}
              onChange={(e) => setFamilyForm({ ...familyForm, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Relationship (e.g. Daughter, Son, Spouse)"
              value={familyForm.relationshipLabel}
              onChange={(e) => setFamilyForm({ ...familyForm, relationshipLabel: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Initial Password (min 8 chars) *"
              value={familyForm.password}
              onChange={(e) => setFamilyForm({ ...familyForm, password: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFamilyModalPatient(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Create &amp; Link Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface ServiceRequestsModuleProps {
  requests: ServiceRequest[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
  onOpenConfirmAssign: (arrangementId: string, patientId: string) => void;
}

export const ServiceRequestsModule: React.FC<ServiceRequestsModuleProps> = ({
  requests,
  onRefresh,
  onNotify,
  onOpenConfirmAssign,
}) => {
  const { profile } = useAuth();
  const [rejectTarget, setRejectTarget] = useState<ServiceRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const updateRequestStatus = async (
    req: ServiceRequest,
    newStatus: ServiceRequest['status'],
    note?: string
  ) => {
    if (!supabase) return;
    await supabase
      .from('service_requests')
      .update({
        status: newStatus,
        rejection_reason: newStatus === 'rejected' ? note || null : req.rejection_reason,
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);

    await supabase.from('service_request_history').insert({
      service_request_id: req.id,
      previous_status: req.status,
      new_status: newStatus,
      note: note || null,
      changed_by: profile?.id || null,
    });

    onNotify(`Request ${req.request_reference} updated to ${newStatus}.`);
    onRefresh();
  };

  const handleConfirmAndConvert = async (req: ServiceRequest) => {
    if (!supabase) return;

    let patientId = req.converted_patient_id;
    if (!patientId) {
      const ptCode = generateReferenceCode('EMC-PT');
      const { data: pt, error: ptErr } = await supabase
        .from('patients')
        .insert({
          patient_code: ptCode,
          full_name: req.patient_name,
          phone: req.requester_phone,
          residential_address: req.patient_location,
          primary_care_needs: req.general_care_requirements,
          created_by: profile?.id || null,
        })
        .select()
        .single();

      if (ptErr || !pt) {
        onNotify(ptErr?.message || 'Unable to create patient from request.', 'err');
        return;
      }
      patientId = pt.id;
    }

    const extractedTerms = extractServiceRequestTerms(req);
    const arrangementType = mapTermsToArrangementType(extractedTerms);
    const cleanNotes = stripEmbeddedTermsFromNotes(req.additional_notes);
    const arrangementNotes = extractedTerms
      ? [buildTermsPlainTextBlock(extractedTerms), cleanNotes].filter(Boolean).join('\n\n')
      : cleanNotes || null;

    const arrCode = generateReferenceCode('EMC-CAR');
    const { data: arr, error: arrErr } = await supabase
      .from('care_arrangements')
      .insert({
        arrangement_code: arrCode,
        patient_id: patientId,
        service_request_id: req.id,
        arrangement_type: arrangementType,
        title: `${req.general_service_required} — ${req.patient_name}`,
        care_location: req.patient_location,
        start_date: req.preferred_date || new Date().toISOString().slice(0, 10),
        is_ongoing: true,
        status: 'active',
        notes: arrangementNotes,
        confirmed_by: profile?.id || null,
        confirmed_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (arrErr || !arr) {
      onNotify(arrErr?.message || 'Unable to create care arrangement.', 'err');
      return;
    }

    await supabase
      .from('service_requests')
      .update({
        status: 'confirmed',
        converted_patient_id: patientId,
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.id);

    await authorizedFetch('/api/admin/notifications/dispatch', {
      method: 'POST',
      body: JSON.stringify({
        event_name: 'booking_confirmed',
        recipient_type: 'requester',
        recipient_reference: req.id,
        phone_number: req.requester_phone,
        message_category: 'booking_confirmation',
        message_content: `ELIS-McCORNIEL CONSULT LTD: Your healthcare request (${req.request_reference}) has been confirmed. Please sign in to your account for details.`,
        idempotency_key: `booking_confirm_${req.id}`,
      }),
    });

    onNotify(`Booking confirmed for ${req.patient_name}. Select professionals to assign.`);
    onRefresh();
    if (patientId) {
      onOpenConfirmAssign(arr.id, patientId);
    }
  };

  return (
    <div className="space-y-4">
      {requests.length === 0 ? (
        <AdminSurfaceCard>
          <AdminEmptyState
            icon={ClipboardList}
            title="No service requests submitted yet"
            description="Inbound requests from the public website will appear here in real time."
          />
        </AdminSurfaceCard>
      ) : (
        requests.map((req) => {
          const terms = extractServiceRequestTerms(req);
          const cleanAdditionalNotes = stripEmbeddedTermsFromNotes(req.additional_notes);
          return (
          <article
            key={req.id}
            className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(9,46,105,0.04)] space-y-4 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(9,46,105,0.16)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-mono font-semibold text-[#079D8B] tabular-nums">
                  {req.request_reference} · {formatGhanaDateTime(req.created_at)}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#092E69]">
                  {req.general_service_required} — Patient: {req.patient_name}
                </h3>
              </div>
              <span className="text-xs font-bold uppercase tracking-wide text-[#092E69] shrink-0">
                {req.status.replace('_', ' ')}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-[#F3F7FA] p-3.5 text-xs text-slate-700">
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Requester</p>
                <p className="mt-0.5 font-medium text-[#092E69]">
                  {req.requester_name} ({req.requester_phone})
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Patient Location</p>
                <p className="mt-0.5 font-medium text-[#092E69]">{req.patient_location}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">Preferred Schedule</p>
                <p className="mt-0.5 font-medium text-[#092E69] tabular-nums">
                  {req.preferred_date || 'Flexible'} {req.preferred_time || ''}
                </p>
              </div>
            </div>

            {terms ? (
              <div className="overflow-hidden rounded-xl border border-[#079D8B]/25 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#079D8B]/15 bg-[#092E69]/5 px-3.5 py-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#092E69]">
                    Terms &amp; Conditions Preferences
                  </p>
                  {terms.feeding_cash_allowance_ghs !== null && (
                    <span className="text-[11px] font-bold text-[#079D8B] tabular-nums">
                      Feeding Allowance: GH₵{terms.feeding_cash_allowance_ghs.toFixed(2)} / day
                    </span>
                  )}
                </div>
                <dl className="grid gap-3 p-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] font-semibold text-slate-500">A. Shift Required</dt>
                    <dd className="mt-0.5 font-semibold text-[#092E69] leading-snug">
                      {terms.shift_required_label}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold text-slate-500">B. Working Days</dt>
                    <dd className="mt-0.5 font-semibold text-[#092E69] leading-snug">
                      {terms.working_days_label}
                      {terms.hospital_care_shift_label
                        ? ` — ${terms.hospital_care_shift_label}`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold text-slate-500">
                      C. Preferred Gender of Care Providers
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#092E69]">
                      {terms.preferred_gender_label}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold text-slate-500">
                      D. Feeding Arrangement (
                      {terms.feeding_arrangement_group === 'live_in_24h'
                        ? 'Live-in 24hours shift'
                        : 'Live-out 12hours shift'}
                      )
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#092E69] leading-snug">
                      {terms.feeding_arrangement_label}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
                No structured Terms &amp; Conditions recorded on this earlier request.
              </p>
            )}

            {req.general_care_requirements && (
              <p className="text-xs leading-relaxed text-slate-700">{req.general_care_requirements}</p>
            )}
            {cleanAdditionalNotes && (
              <p className="text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-[#092E69]">Additional Notes:</span>{' '}
                {cleanAdditionalNotes}
              </p>
            )}
            {req.rejection_reason && (
              <p className="text-xs text-red-700 bg-red-50 rounded-lg p-3">
                Rejection Reason: {req.rejection_reason}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
              {req.status !== 'rejected' && req.status !== 'confirmed' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleConfirmAndConvert(req)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#079D8B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Confirm &amp; Assign
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateRequestStatus(req, 'info_requested', 'Requested more info')}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] transition-colors cursor-pointer"
                  >
                    Request Info
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectTarget(req)}
                    className="rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    Reject with Reason
                  </button>
                </>
              )}
            </div>
          </article>
          );
        })
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#092E69]">
              Reject Request {rejectTarget.request_reference}
            </h3>
            <textarea
              rows={3}
              required
              placeholder="Provide rejection reason (preserved in request history)..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionReason('');
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectionReason.trim()}
                onClick={() => {
                  void updateRequestStatus(rejectTarget, 'rejected', rejectionReason.trim());
                  setRejectTarget(null);
                  setRejectionReason('');
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
