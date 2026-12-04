import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileCheck,
  FileSpreadsheet,
  FolderLock,
  HeartHandshake,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Stethoscope,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../components/PortalShell';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import type {
  CareArrangement,
  ClinicalReport,
  CompanySettings,
  CompletionSubmission,
  InvoiceRecord,
  MediaAsset,
  Patient,
  PaymentRecord,
  ProfessionalAssignment,
  ServiceRequest,
  ShiftRecord,
  StaffProfile,
} from '../../types/database';
import { exportReportToPdf, exportTableToExcel } from '../../utils/exports';
import { formatCurrencyGHS, formatGhanaDate } from '../../utils/healthcare';
import { PatientsModule, ServiceRequestsModule } from './modules/PatientsAndRequestsModule';
import {
  ConfirmAssignModal,
  SchedulingModule,
  StaffModule,
} from './modules/StaffAssignmentsScheduleModule';
import {
  CareManagementModule,
  ClinicalRecordsAndCompletionsModule,
} from './modules/ClinicalCareAndCompletionsModule';
import {
  FinancialReportsModule,
  PaymentsAndInvoicesModule,
} from './modules/FinanceAndReportsModule';
import {
  CommunicationSmsModule,
  CompanySettingsModule,
  MediaManagementModule,
  RecruitmentAdminModule,
} from './modules/OperationsAndSettingsModule';

interface AdminDashboardProps {
  companySettings: CompanySettings | null;
  onRefreshSettings: () => void;
  onNavigateHome: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  companySettings,
  onRefreshSettings,
  onNavigateHome,
}) => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [banner, setBanner] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [arrangements, setArrangements] = useState<CareArrangement[]>([]);
  const [assignments, setAssignments] = useState<ProfessionalAssignment[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [reports, setReports] = useState<ClinicalReport[]>([]);
  const [completions, setCompletions] = useState<CompletionSubmission[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<Array<{ id: string; expense_reference: string; category: string; description: string; amount: number; expense_date: string; approval_status: string }>>([]);
  const [staffPayouts, setStaffPayouts] = useState<Array<{ id: string; payout_reference: string; staff_profile_id: string; period_start: string; period_end: string; amount: number; status: string }>>([]);
  const [smsOutbox, setSmsOutbox] = useState<Array<{ id: string; event_name: string; phone_number: string; delivery_status: string; provider_mode: string; message_content: string; submitted_at: string; error_details: string | null }>>([]);
  const [enquiries, setEnquiries] = useState<Array<{ id: string; name: string; phone: string; subject: string; message: string; status: string; created_at: string }>>([]);
  const [recruitmentApps, setRecruitmentApps] = useState<Array<{ id: string; application_reference: string; applicant_name: string; phone: string; email: string | null; profession: string; qualifications: string; experience_summary: string; supporting_document_path: string | null; status: string; decision_reason: string | null; created_at: string }>>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [documents, setDocuments] = useState<Array<{ id: string; title: string; document_category: string; access_scope: string; created_at: string }>>([]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignInitArrangement, setAssignInitArrangement] = useState('');
  const [assignInitPatient, setAssignInitPatient] = useState('');

  // Document Upload Form State
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('patient_agreement');
  const [docPatientId, setDocPatientId] = useState('');
  const [docScope, setDocScope] = useState('admin_only');
  const [docFile, setDocFile] = useState<File | null>(null);

  const notify = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ text, type });
  }, []);

  const loadAllAdminData = useCallback(async () => {
    if (!supabase) return;
    const [
      ptRes,
      reqRes,
      stRes,
      arrRes,
      asgRes,
      shRes,
      repRes,
      compRes,
      invRes,
      payRes,
      expRes,
      pPayRes,
      smsRes,
      enqRes,
      recRes,
      medRes,
      docRes,
    ] = await Promise.all([
      supabase.from('patients').select('*').order('created_at', { ascending: false }),
      supabase.from('service_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('staff_profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('care_arrangements').select('*, patients(full_name, patient_code)').order('created_at', { ascending: false }),
      supabase.from('professional_assignments').select('*, patients(full_name, patient_code, residential_address), staff_profiles(full_name, profession, staff_code)').order('created_at', { ascending: false }),
      supabase.from('shifts').select('*, patients(full_name, patient_code, residential_address), staff_profiles(full_name, profession, staff_code)').order('shift_start', { ascending: false }),
      supabase.from('clinical_reports').select('*, patients(full_name, patient_code), staff_profiles(full_name, profession)').order('created_at', { ascending: false }),
      supabase.from('service_completion_submissions').select('*, patients(full_name, patient_code), staff_profiles(full_name, profession), shifts(shift_label, shift_start, shift_end)').order('created_at', { ascending: false }),
      supabase.from('invoices').select('*, patients(full_name, patient_code)').order('created_at', { ascending: false }),
      supabase.from('payments').select('*, patients(full_name), invoices(invoice_number)').order('created_at', { ascending: false }),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      supabase.from('professional_payments').select('*').order('created_at', { ascending: false }),
      supabase.from('sms_outbox').select('*').order('submitted_at', { ascending: false }).limit(50),
      supabase.from('contact_enquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('recruitment_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('media_assets').select('*').order('display_order', { ascending: true }),
      supabase.from('document_records').select('*').order('created_at', { ascending: false }),
    ]);

    if (ptRes.data) setPatients(ptRes.data as Patient[]);
    if (reqRes.data) setRequests(reqRes.data as ServiceRequest[]);
    if (stRes.data) setStaff(stRes.data as StaffProfile[]);
    if (arrRes.data) setArrangements(arrRes.data as CareArrangement[]);
    if (asgRes.data) setAssignments(asgRes.data as ProfessionalAssignment[]);
    if (shRes.data) setShifts(shRes.data as ShiftRecord[]);
    if (repRes.data) setReports(repRes.data as ClinicalReport[]);
    if (compRes.data) setCompletions(compRes.data as CompletionSubmission[]);
    if (invRes.data) setInvoices(invRes.data as InvoiceRecord[]);
    if (payRes.data) setPayments(payRes.data as PaymentRecord[]);
    if (expRes.data) setExpenses(expRes.data);
    if (pPayRes.data) setStaffPayouts(pPayRes.data);
    if (smsRes.data) setSmsOutbox(smsRes.data);
    if (enqRes.data) setEnquiries(enqRes.data);
    if (recRes.data) setRecruitmentApps(recRes.data);
    if (medRes.data) setMediaAssets(medRes.data as MediaAsset[]);
    if (docRes.data) setDocuments(docRes.data);
  }, []);

  useEffect(() => {
    void loadAllAdminData();
    if (!supabase) return;
    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests' }, () => void loadAllAdminData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_completion_submissions' }, () => void loadAllAdminData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clinical_reports' }, () => void loadAllAdminData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, () => void loadAllAdminData())
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [loadAllAdminData]);

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !docFile) return;
    const bucket = docCategory.includes('agreement') ? 'agreements' : 'patient-documents';
    const path = `${docCategory}/${Date.now()}_${docFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error: upErr } = await supabase.storage.from(bucket).upload(path, docFile);
    if (upErr) {
      notify(upErr.message, 'err');
      return;
    }

    await supabase.from('document_records').insert({
      title: docTitle.trim(),
      document_category: docCategory,
      patient_id: docPatientId || null,
      storage_bucket: bucket,
      storage_path: path,
      mime_type: docFile.type,
      file_size_bytes: docFile.size,
      access_scope: docScope,
      uploaded_by: profile?.id || null,
    });

    setDocTitle('');
    setDocFile(null);
    notify('Document stored securely.');
    void loadAllAdminData();
  };

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
  const pendingCompCount = completions.filter((c) => c.status === 'pending_review').length;
  const outstandingBalance = invoices.reduce(
    (s, i) => s + Math.max(0, Number(i.total_amount) - Number(i.amount_paid)),
    0
  );

  // All 17 required Administration Navigation modules
  const navItems: PortalNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'patients', label: 'Patient Management', icon: Users },
    { id: 'requests', label: 'Service Requests', icon: ClipboardList, badgeCount: pendingReqCount },
    { id: 'staff', label: 'Staff Management', icon: UserCheck },
    { id: 'assignments', label: 'Assignments', icon: HeartHandshake },
    { id: 'scheduling', label: 'Scheduling', icon: Calendar },
    { id: 'care', label: 'Care Management', icon: Activity },
    { id: 'clinical', label: 'Clinical Records', icon: Stethoscope, badgeCount: pendingCompCount },
    { id: 'agreements', label: 'Agreements', icon: FileCheck },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'financial_reports', label: 'Financial Reports', icon: BarChart3 },
    { id: 'communication', label: 'Communication', icon: MessageSquare },
    { id: 'recruitment', label: 'Recruitment', icon: Briefcase },
    { id: 'media', label: 'Media Management', icon: Video },
    { id: 'documents', label: 'Document Management', icon: FolderLock },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <PortalShell
      portalTitle="Administration Dashboard"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigateHome={onNavigateHome}
    >
      {banner && (
        <div
          role="alert"
          className={`mb-5 flex items-center justify-between gap-2 rounded-lg border p-3.5 text-xs font-semibold ${
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Registered Patients', value: patients.length },
              { label: 'Active Care Arrangements', value: arrangements.filter((a) => a.status === 'active').length },
              { label: 'Pending Service Requests', value: pendingReqCount },
              { label: 'Active Healthcare Professionals', value: staff.filter((s) => s.activation_status === 'activated').length },
              { label: 'Scheduled / Active Shifts', value: shifts.filter((s) => ['scheduled', 'in_progress'].includes(s.status)).length },
              { label: 'Completions Awaiting Review', value: pendingCompCount },
              { label: 'Completed Visits / Shifts', value: shifts.filter((s) => s.status === 'completed').length },
              { label: 'Outstanding Payments', value: formatCurrencyGHS(outstandingBalance) },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#092E69]">Recent Service Requests</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="text-xs font-semibold text-[#079D8B] cursor-pointer"
                >
                  Open Queue →
                </button>
              </div>
              {requests.length === 0 ? (
                <p className="text-xs text-slate-500">No service requests recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {requests.slice(0, 5).map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span>
                        <strong>{r.patient_name}</strong> · {r.general_service_required}
                      </span>
                      <span className="font-semibold text-[#079D8B] capitalize">{r.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#092E69]">Completions Pending Approval</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('clinical')}
                  className="text-xs font-semibold text-[#079D8B] cursor-pointer"
                >
                  Review Now →
                </button>
              </div>
              {completions.filter((c) => c.status === 'pending_review').length === 0 ? (
                <p className="text-xs text-slate-500">No completion submissions awaiting review.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {completions
                    .filter((c) => c.status === 'pending_review')
                    .slice(0, 5)
                    .map((c) => (
                      <div key={c.id} className="py-2.5 text-xs">
                        <p className="font-bold text-[#092E69]">
                          {c.patients?.full_name} — {c.staff_profiles?.full_name}
                        </p>
                        <p className="text-slate-600 truncate">{c.completion_notes}</p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'patients' && (
        <PatientsModule patients={patients} onRefresh={() => void loadAllAdminData()} onNotify={notify} />
      )}

      {activeTab === 'requests' && (
        <ServiceRequestsModule
          requests={requests}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
          onOpenConfirmAssign={(arrId, ptId) => {
            setAssignInitArrangement(arrId);
            setAssignInitPatient(ptId);
            setAssignModalOpen(true);
          }}
        />
      )}

      {activeTab === 'staff' && (
        <StaffModule staff={staff} onRefresh={() => void loadAllAdminData()} onNotify={notify} />
      )}

      {activeTab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-600">
              Assign multiple healthcare professionals to patients while preserving historical assignments.
            </p>
            <button
              type="button"
              onClick={() => {
                setAssignInitArrangement('');
                setAssignInitPatient('');
                setAssignModalOpen(true);
              }}
              className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Confirm &amp; Assign
            </button>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            {assignments.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No professional assignments yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Patient</th>
                    <th className="px-4 py-3 font-semibold">Professional</th>
                    <th className="px-4 py-3 font-semibold">Responsibilities</th>
                    <th className="px-4 py-3 font-semibold">Schedule</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-semibold text-[#092E69]">{a.patients?.full_name}</td>
                      <td className="px-4 py-3">
                        {a.staff_profiles?.full_name} ({a.staff_profiles?.profession})
                      </td>
                      <td className="px-4 py-3">{a.responsibilities}</td>
                      <td className="px-4 py-3">{a.shift_pattern || 'Custom'}</td>
                      <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeTab === 'scheduling' && (
        <SchedulingModule
          patients={patients}
          arrangements={arrangements}
          staff={staff}
          shifts={shifts}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'care' && (
        <CareManagementModule
          patients={patients}
          arrangements={arrangements}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'clinical' && (
        <ClinicalRecordsAndCompletionsModule
          reports={reports}
          completions={completions}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {(activeTab === 'agreements' || activeTab === 'documents') && (
        <div className="space-y-6">
          <form onSubmit={handleUploadDocument} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-sm font-bold text-[#092E69]">
              {activeTab === 'agreements' ? 'Upload Patient / Service Agreement' : 'Upload Protected Document'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Document Title *"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="patient_agreement">Patient Agreement</option>
                <option value="service_agreement">Service Agreement</option>
                <option value="consent_form">Consent Form</option>
                <option value="professional_credential">Professional Credential</option>
                <option value="patient_document">Patient Document</option>
              </select>
              <select
                value={docPatientId}
                onChange={(e) => setDocPatientId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">Patient (Optional)</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <select
                value={docScope}
                onChange={(e) => setDocScope(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="admin_only">Access: Administration Only</option>
                <option value="assigned_staff">Access: Assigned Staff + Admin</option>
                <option value="family_authorized">Access: Authorised Family + Admin</option>
              </select>
              <input
                type="file"
                required
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Store Document Securely
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            {documents.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No documents uploaded yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F7FA]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Title</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Access Scope</th>
                    <th className="px-4 py-3 font-semibold">Uploaded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-semibold text-[#092E69]">{d.title}</td>
                      <td className="px-4 py-3 capitalize">{d.document_category.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 capitalize">{d.access_scope.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 tabular-nums">{formatGhanaDate(d.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeTab === 'payments' && (
        <PaymentsAndInvoicesModule
          patients={patients}
          invoices={invoices}
          payments={payments}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'financial_reports' && (
        <FinancialReportsModule
          invoices={invoices}
          payments={payments}
          expenses={expenses}
          staffPayouts={staffPayouts}
          staff={staff}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'communication' && (
        <CommunicationSmsModule smsOutbox={smsOutbox} enquiries={enquiries} />
      )}

      {activeTab === 'recruitment' && (
        <RecruitmentAdminModule
          applications={recruitmentApps}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'media' && (
        <MediaManagementModule
          mediaAssets={mediaAssets}
          staff={staff}
          patients={patients}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'reports' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#092E69]">Operational Exports (PDF &amp; Excel)</h2>
          <p className="text-xs text-slate-600">
            Export real-time operational datasets from Supabase with permission enforcement.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: 'Patient Registrations',
                onPdf: () =>
                  exportReportToPdf({
                    title: 'Patient Registrations Report',
                    filename: 'ELIS_Patients',
                    headers: ['Code', 'Full Name', 'Address', 'Status'],
                    rows: patients.map((p) => [p.patient_code, p.full_name, p.residential_address, p.status]),
                  }),
                onExcel: () =>
                  exportTableToExcel(
                    'ELIS_Patients',
                    'Patients',
                    patients.map((p) => ({
                      Code: p.patient_code,
                      Name: p.full_name,
                      Address: p.residential_address,
                      Status: p.status,
                    }))
                  ),
              },
              {
                name: 'Shift Coverage & Attendance',
                onPdf: () =>
                  exportReportToPdf({
                    title: 'Shift Coverage Report',
                    filename: 'ELIS_Shifts',
                    headers: ['Shift', 'Patient', 'Professional', 'Status'],
                    rows: shifts.map((s) => [
                      s.shift_label,
                      s.patients?.full_name || '',
                      s.staff_profiles?.full_name || 'Unfilled',
                      s.status,
                    ]),
                  }),
                onExcel: () =>
                  exportTableToExcel(
                    'ELIS_Shifts',
                    'Shifts',
                    shifts.map((s) => ({
                      Shift: s.shift_label,
                      Patient: s.patients?.full_name || '',
                      Professional: s.staff_profiles?.full_name || 'Unfilled',
                      Status: s.status,
                    }))
                  ),
              },
              {
                name: 'Service Requests',
                onPdf: () =>
                  exportReportToPdf({
                    title: 'Service Requests Report',
                    filename: 'ELIS_Service_Requests',
                    headers: ['Reference', 'Patient', 'Service', 'Status'],
                    rows: requests.map((r) => [
                      r.request_reference,
                      r.patient_name,
                      r.general_service_required,
                      r.status,
                    ]),
                  }),
                onExcel: () =>
                  exportTableToExcel(
                    'ELIS_Service_Requests',
                    'Requests',
                    requests.map((r) => ({
                      Reference: r.request_reference,
                      Patient: r.patient_name,
                      Service: r.general_service_required,
                      Status: r.status,
                    }))
                  ),
              },
            ].map((rep) => (
              <div key={rep.name} className="rounded-lg border border-slate-200 p-4 space-y-3">
                <p className="text-xs font-bold text-[#092E69]">{rep.name}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={rep.onPdf}
                    className="rounded-md bg-[#092E69] px-3 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={rep.onExcel}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-[11px] font-semibold text-[#092E69] cursor-pointer"
                  >
                    Excel
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <CompanySettingsModule
          companySettings={companySettings}
          onRefresh={() => {
            onRefreshSettings();
            void loadAllAdminData();
          }}
          onNotify={notify}
        />
      )}

      <ConfirmAssignModal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        patients={patients}
        arrangements={arrangements}
        staff={staff}
        initialArrangementId={assignInitArrangement}
        initialPatientId={assignInitPatient}
        onAssigned={() => void loadAllAdminData()}
        onNotify={notify}
      />
    </PortalShell>
  );
};
