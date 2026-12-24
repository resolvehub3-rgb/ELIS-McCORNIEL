import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileCheck,
  FileSpreadsheet,
  FolderLock,
  HeartHandshake,
  LayoutDashboard,
  MessageSquare,
  Radio,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminSurfaceCard,
} from '../../components/AdminCardPrimitives';
import { AdminComplianceGroundingCard } from '../../components/AdminComplianceGroundingCard';
import { AdminDeleteButton } from '../../components/AdminDeleteButton';
import { PortalShell, type PortalNavItem } from '../../components/PortalShell';
import { authorizedFetch, supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import type {
  CareArrangement,
  ClientAgreementRecord,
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
import {
  calculateFinancialSummary,
  formatCurrencyGHS,
  formatGhanaDate,
} from '../../utils/healthcare';
import {
  extractServiceRequestTerms,
  formatTermsInlineSummary,
} from '../../utils/serviceRequestTerms';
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
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [banner, setBanner] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'standby'>(
    supabase ? 'connecting' : 'standby'
  );
  const [liveChangedTables, setLiveChangedTables] = useState<string[]>([]);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [clientAgreements, setClientAgreements] = useState<ClientAgreementRecord[]>([]);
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

    try {
      const agrRes = await authorizedFetch('/api/admin/agreements');
      if (agrRes.ok) {
        const agrJson = await agrRes.json();
        setClientAgreements((agrJson.agreements as ClientAgreementRecord[]) || []);
      }
    } catch {
      // non-blocking if migration 006 not applied yet
    }
  }, []);

  useEffect(() => {
    void loadAllAdminData();
    if (!supabase) {
      setRealtimeStatus('standby');
      return;
    }

    const triggerRealtimeFlash = (tableName: string) => {
      setLiveChangedTables((prev) => (prev.includes(tableName) ? prev : [...prev, tableName]));
      window.setTimeout(() => {
        setLiveChangedTables((prev) => prev.filter((item) => item !== tableName));
      }, 1500);
      void loadAllAdminData();
    };

    const tables = [
      'patients',
      'service_requests',
      'staff_profiles',
      'care_arrangements',
      'professional_assignments',
      'shifts',
      'clinical_reports',
      'service_completion_submissions',
      'invoices',
      'payments',
      'expenses',
      'professional_payments',
      'sms_outbox',
      'contact_enquiries',
      'recruitment_applications',
      'media_assets',
      'document_records',
      'client_agreements',
    ] as const;

    let channel = supabase.channel('admin-realtime');
    for (const table of tables) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => triggerRealtimeFlash(table)
      );
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setRealtimeStatus('live');
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setRealtimeStatus('standby');
      }
    });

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
  const activeArrangementsCount = arrangements.filter((a) => a.status === 'active').length;
  const activatedStaffCount = staff.filter((s) => s.activation_status === 'activated').length;
  const scheduledShiftCount = shifts.filter((s) =>
    ['scheduled', 'in_progress'].includes(s.status)
  ).length;
  const completedShiftCount = shifts.filter((s) => s.status === 'completed').length;
  const financialSummary = calculateFinancialSummary({
    invoices,
    payments,
    expenses,
    professionalPayments: staffPayouts,
  });
  const outstandingBalance = financialSummary.totalOutstandingBalance;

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
          {/* Executive Control Banner */}
          <AdminSurfaceCard
            className="border-[#092E69]/45 bg-gradient-to-r from-[#E6EFFB]/80 via-white/75 to-[#E1F3F0]/80 backdrop-blur-xl ring-1 ring-white/75"
            liveHighlight={liveChangedTables.length > 0}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="text-xs sm:text-[13px] font-extrabold tracking-wide text-[#092E69]">
                  {companySettings?.company_name || 'ELIS-McCORNIEL CONSULT LTD'}
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-[#092E69]">
                  Clinical &amp; Administrative Control Centre
                </h2>
                <p className="text-xs text-slate-600 flex flex-wrap items-center gap-y-1">
                  <span>{formatGhanaDate(new Date().toISOString())}</span>
                  <span className="mx-2 text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span>Ghana/Accra Operations</span>
                  {profile?.full_name && (
                    <>
                      <span className="mx-2 text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span>Signed in as {profile.full_name}</span>
                    </>
                  )}
                  <span className="mx-2 text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#05695D]">
                    <Radio
                      className={`h-3.5 w-3.5 ${
                        realtimeStatus === 'live' && liveChangedTables.length > 0 && !prefersReducedMotion
                          ? 'scale-125 text-[#092E69] transition-transform duration-200'
                          : ''
                      }`}
                    />
                    <span>
                      {realtimeStatus === 'live'
                        ? liveChangedTables.length > 0
                          ? 'Live Update Received'
                          : 'Live Sync Active'
                        : realtimeStatus === 'connecting'
                        ? 'Connecting Live Sync'
                        : 'Sync Standby'}
                    </span>
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => setActiveTab('requests')}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#BDD2EA] bg-white px-4 py-2 text-xs font-semibold text-[#092E69] hover:border-[#092E69] hover:bg-[#F3F7FA] hover:shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ClipboardList className="h-4 w-4 text-[#068475]" />
                  <span>Service Requests ({pendingReqCount})</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => {
                    setAssignInitArrangement('');
                    setAssignInitPatient('');
                    setAssignModalOpen(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#092E69] px-4 py-2 text-xs font-semibold text-white hover:bg-[#06214D] hover:shadow-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <HeartHandshake className="h-4 w-4 text-[#F3DB16]" />
                  <span>Assign Professional</span>
                </motion.button>
              </div>
            </div>
          </AdminSurfaceCard>

          {/* 8 Interactive Operational KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminMetricCard
              index={0}
              livePulse={liveChangedTables.includes('patients')}
              label="Total Registered Patients"
              value={patients.length}
              hint={
                patients.length === 0
                  ? '0 records yet'
                  : `${patients.filter((p) => p.status === 'active').length} active profiles`
              }
              icon={Users}
              tone="navy"
              actionLabel="Patients"
              onClick={() => setActiveTab('patients')}
            />
            <AdminMetricCard
              index={1}
              livePulse={liveChangedTables.includes('care_arrangements')}
              label="Active Care Arrangements"
              value={activeArrangementsCount}
              hint={
                arrangements.length === 0
                  ? '0 active plans'
                  : `${arrangements.length} total plans`
              }
              icon={Activity}
              tone="teal"
              actionLabel="Plans"
              onClick={() => setActiveTab('care')}
            />
            <AdminMetricCard
              index={2}
              livePulse={liveChangedTables.includes('service_requests')}
              label="Pending Service Requests"
              value={pendingReqCount}
              hint={
                requests.length === 0
                  ? 'Queue is clear'
                  : `${requests.length} total requests`
              }
              icon={ClipboardList}
              tone={pendingReqCount > 0 ? 'amber' : 'navy'}
              actionLabel="Queue"
              onClick={() => setActiveTab('requests')}
            />
            <AdminMetricCard
              index={3}
              livePulse={liveChangedTables.includes('staff_profiles')}
              label="Active Healthcare Staff"
              value={activatedStaffCount}
              hint={
                staff.length === 0
                  ? '0 staff profiles'
                  : `${staff.length} staff profiles`
              }
              icon={UserCheck}
              tone="teal"
              actionLabel="Staff"
              onClick={() => setActiveTab('staff')}
            />
            <AdminMetricCard
              index={4}
              livePulse={liveChangedTables.includes('shifts')}
              label="Scheduled & Active Shifts"
              value={scheduledShiftCount}
              hint={
                shifts.length === 0
                  ? '0 shifts scheduled'
                  : `${shifts.filter((s) => !s.staff_profile_id).length} unfilled shifts`
              }
              icon={Calendar}
              tone="navy"
              actionLabel="Roster"
              onClick={() => setActiveTab('scheduling')}
            />
            <AdminMetricCard
              index={5}
              livePulse={liveChangedTables.includes('service_completion_submissions')}
              label="Completions Awaiting Review"
              value={pendingCompCount}
              hint={
                completions.length === 0
                  ? '0 pending items'
                  : `${completions.length} submissions`
              }
              icon={Clock}
              tone={pendingCompCount > 0 ? 'amber' : 'slate'}
              actionLabel="Approve"
              onClick={() => setActiveTab('clinical')}
            />
            <AdminMetricCard
              index={6}
              livePulse={liveChangedTables.includes('clinical_reports') || liveChangedTables.includes('shifts')}
              label="Completed Visits & Shifts"
              value={completedShiftCount}
              hint={
                reports.length === 0
                  ? '0 clinical reports'
                  : `${reports.length} reports filed`
              }
              icon={CheckCircle2}
              tone="teal"
              actionLabel="Records"
              onClick={() => setActiveTab('clinical')}
            />
            <AdminMetricCard
              index={7}
              livePulse={liveChangedTables.includes('invoices') || liveChangedTables.includes('payments')}
              label="Outstanding Balances"
              value={formatCurrencyGHS(outstandingBalance)}
              hint={
                invoices.length === 0
                  ? '0 invoices issued'
                  : `${invoices.length} invoices`
              }
              icon={Wallet}
              tone={outstandingBalance > 0 ? 'amber' : 'navy'}
              actionLabel="Billing"
              onClick={() => setActiveTab('payments')}
            />
          </div>

          {/* Operational Queues */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AdminSurfaceCard
              title="Recent Service Requests"
              subtitle="Live inbound care enquiries requiring coordination"
              icon={ClipboardList}
              tone="navy"
              scrollDelay={0.04}
              liveHighlight={liveChangedTables.includes('service_requests')}
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="group/link inline-flex items-center gap-1 text-xs font-semibold text-[#092E69] hover:text-[#068475] cursor-pointer whitespace-nowrap"
                >
                  <span>Open Queue</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-1" />
                </button>
              }
            >
              {requests.length === 0 ? (
                <AdminEmptyState
                  icon={ClipboardList}
                  title="No service requests recorded yet"
                  description="Client care requests submitted via the public booking form will stream here automatically."
                  actionLabel="Open Request Queue"
                  onAction={() => setActiveTab('requests')}
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {requests.slice(0, 5).map((r) => (
                      <motion.div
                        key={r.id}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                        whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="px-5 py-3.5 sm:px-6 flex items-center justify-between gap-4 hover:bg-[#F3F7FA]/80 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#092E69] truncate">
                            {r.patient_name}{' '}
                            <span className="font-normal text-slate-500">
                              · {r.general_service_required}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] font-mono text-slate-500 tabular-nums truncate">
                            {r.request_reference} · {formatGhanaDate(r.created_at)}
                          </p>
                          {(() => {
                            const termsSummary = formatTermsInlineSummary(
                              extractServiceRequestTerms(r)
                            );
                            return termsSummary ? (
                              <p className="mt-0.5 text-[11px] font-medium text-[#079D8B] truncate">
                                {termsSummary}
                              </p>
                            ) : null;
                          })()}
                        </div>
                        <span className="text-xs font-semibold text-[#05695D] capitalize shrink-0">
                          {r.status.replace('_', ' ')}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </AdminSurfaceCard>

            <AdminSurfaceCard
              title="Completions Pending Approval"
              subtitle="Visit & shift sign-offs submitted by assigned professionals"
              icon={Stethoscope}
              tone={pendingCompCount > 0 ? 'amber' : 'teal'}
              scrollDelay={0.1}
              liveHighlight={liveChangedTables.includes('service_completion_submissions')}
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('clinical')}
                  className={`group/link inline-flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    pendingCompCount > 0
                      ? 'text-amber-800 hover:text-[#092E69]'
                      : 'text-[#05695D] hover:text-[#092E69]'
                  }`}
                >
                  <span>Review Now</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-1" />
                </button>
              }
            >
              {completions.filter((c) => c.status === 'pending_review').length === 0 ? (
                <AdminEmptyState
                  icon={Stethoscope}
                  title="No completion submissions awaiting review"
                  description="Completed shift handovers submitted by nurses, doctors, physiotherapists, or dieticians appear here for approval."
                  actionLabel="Open Clinical Records"
                  onAction={() => setActiveTab('clinical')}
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {completions
                      .filter((c) => c.status === 'pending_review')
                      .slice(0, 5)
                      .map((c) => (
                        <motion.div
                          key={c.id}
                          layout={!prefersReducedMotion}
                          initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                          whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="px-5 py-3.5 sm:px-6 space-y-1 hover:bg-[#F3F7FA]/80 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#092E69] truncate">
                              {c.patients?.full_name} — {c.staff_profiles?.full_name}
                            </p>
                            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
                              Pending Review
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 truncate">{c.completion_notes}</p>
                        </motion.div>
                      ))}
                  </AnimatePresence>
                </div>
              )}
            </AdminSurfaceCard>
          </div>

          {/* Financial & Workforce Pulse */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AdminSurfaceCard
              title="Financial Position Summary"
              subtitle="Calculated live from invoices, verified payments, expenses & payouts"
              icon={Wallet}
              tone="teal"
              scrollDelay={0.04}
              liveHighlight={
                liveChangedTables.includes('invoices') ||
                liveChangedTables.includes('payments') ||
                liveChangedTables.includes('expenses') ||
                liveChangedTables.includes('professional_payments')
              }
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('financial_reports')}
                  className="group/link inline-flex items-center gap-1 text-xs font-semibold text-[#05695D] hover:text-[#092E69] cursor-pointer whitespace-nowrap"
                >
                  <span>Financial Reports</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-1" />
                </button>
              }
            >
              <div className="divide-y divide-slate-100 text-xs">
                {[
                  {
                    label: 'Gross Invoiced Revenue',
                    value: formatCurrencyGHS(financialSummary.grossInvoicedRevenue),
                    tone: 'text-[#092E69]',
                    highlight: false,
                  },
                  {
                    label: 'Verified Payments Received',
                    value: formatCurrencyGHS(financialSummary.verifiedPaymentsReceived),
                    tone: 'text-[#05695D]',
                    highlight: false,
                  },
                  {
                    label: 'Approved Operational Expenses',
                    value: formatCurrencyGHS(financialSummary.approvedExpenses),
                    tone: 'text-slate-700',
                    highlight: false,
                  },
                  {
                    label: 'Paid Staff Compensation',
                    value: formatCurrencyGHS(financialSummary.paidStaffPayouts),
                    tone: 'text-slate-700',
                    highlight: false,
                  },
                  {
                    label: 'Net Cash Position',
                    value: formatCurrencyGHS(financialSummary.netCashPosition),
                    tone: 'text-[#092E69] font-bold',
                    highlight: true,
                  },
                ].map((row) => (
                  <motion.div
                    key={row.label}
                    whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className={`px-5 py-3.5 sm:px-6 flex items-center justify-between gap-4 transition-colors ${
                      row.highlight ? 'bg-[#EEF8F6] hover:bg-[#E2F3F0]' : 'hover:bg-[#F7FAFD]'
                    }`}
                  >
                    <span className={row.highlight ? 'font-semibold text-[#092E69]' : 'text-slate-600'}>
                      {row.label}
                    </span>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={row.value}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -5 }}
                        transition={{ duration: 0.18 }}
                        className={`font-semibold tabular-nums ${row.tone}`}
                      >
                        {row.value}
                      </motion.span>
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            </AdminSurfaceCard>

            <AdminSurfaceCard
              title="Workforce & Compliance Readiness"
              subtitle="Live staffing, recruitment, documents & SMS dispatch counts"
              icon={ShieldCheck}
              tone="navy"
              scrollDelay={0.1}
              liveHighlight={
                liveChangedTables.includes('staff_profiles') ||
                liveChangedTables.includes('recruitment_applications') ||
                liveChangedTables.includes('document_records') ||
                liveChangedTables.includes('sms_outbox')
              }
              noPadding
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('staff')}
                  className="group/link inline-flex items-center gap-1 text-xs font-semibold text-[#092E69] hover:text-[#068475] cursor-pointer whitespace-nowrap"
                >
                  <span>Manage Staff</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-1" />
                </button>
              }
            >
              <div className="divide-y divide-slate-100 text-xs">
                {[
                  {
                    label: 'Verified Healthcare Credentials',
                    value: `${staff.filter((s) => s.verification_status === 'verified').length} / ${staff.length}`,
                  },
                  {
                    label: 'Pending Recruitment Applications',
                    value: recruitmentApps.filter((a) => a.status === 'submitted').length,
                  },
                  {
                    label: 'Protected Agreements & Documents',
                    value: documents.length,
                  },
                  {
                    label: 'Published Public Media Videos',
                    value: mediaAssets.filter((m) => m.is_published).length,
                  },
                  {
                    label: 'Dispatched SMS Notifications',
                    value: smsOutbox.length,
                  },
                ].map((row) => (
                  <motion.div
                    key={row.label}
                    whileHover={prefersReducedMotion ? undefined : { x: 4 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className="px-5 py-3.5 sm:px-6 flex items-center justify-between gap-4 hover:bg-[#F3F8FC] transition-colors"
                  >
                    <span className="text-slate-600">{row.label}</span>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={String(row.value)}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -5 }}
                        transition={{ duration: 0.18 }}
                        className="font-semibold text-[#092E69] tabular-nums"
                      >
                        {row.value}
                      </motion.span>
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            </AdminSurfaceCard>
          </div>

          <AdminComplianceGroundingCard />
        </div>
      )}

      {activeTab === 'patients' && (
        <PatientsModule
          patients={patients}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
          onDeleted={(id) => {
            setPatients((prev) => prev.filter((p) => p.id !== id));
            setArrangements((prev) => prev.filter((a) => a.patient_id !== id));
            setAssignments((prev) => prev.filter((a) => a.patient_id !== id));
            setShifts((prev) => prev.filter((s) => s.patient_id !== id));
            setInvoices((prev) => prev.filter((i) => i.patient_id !== id));
            setPayments((prev) => prev.filter((p) => p.patient_id !== id));
            setClientAgreements((prev) => prev.filter((a) => a.patient_id !== id));
          }}
        />
      )}

      {activeTab === 'requests' && (
        <ServiceRequestsModule
          requests={requests}
          agreements={clientAgreements}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
          onDeleted={(id) => setRequests((prev) => prev.filter((r) => r.id !== id))}
          onOpenConfirmAssign={(arrId, ptId) => {
            setAssignInitArrangement(arrId);
            setAssignInitPatient(ptId);
            setAssignModalOpen(true);
          }}
        />
      )}

      {activeTab === 'staff' && (
        <StaffModule
          staff={staff}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
          onDeleted={(id) => setStaff((prev) => prev.filter((m) => m.id !== id))}
        />
      )}

      {activeTab === 'assignments' && (
        <AdminSurfaceCard
          title="Professional Assignments"
          subtitle="Assign multiple healthcare professionals to patients while preserving historical assignments"
          icon={HeartHandshake}
          noPadding
          action={
            <button
              type="button"
              onClick={() => {
                setAssignInitArrangement('');
                setAssignInitPatient('');
                setAssignModalOpen(true);
              }}
              className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Confirm &amp; Assign
            </button>
          }
        >
          {assignments.length === 0 ? (
            <AdminEmptyState
              icon={HeartHandshake}
              title="No professional assignments yet"
              description="Confirm a patient care arrangement and assign one or more nurses, doctors, physiotherapists, or dieticians."
              actionLabel="Confirm & Assign"
              onAction={() => {
                setAssignInitArrangement('');
                setAssignInitPatient('');
                setAssignModalOpen(true);
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Patient</th>
                    <th className="px-5 py-3.5 font-semibold">Professional</th>
                    <th className="px-5 py-3.5 font-semibold">Responsibilities</th>
                    <th className="px-5 py-3.5 font-semibold">Schedule</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-[#092E69]">{a.patients?.full_name}</td>
                      <td className="px-5 py-3.5">
                        {a.staff_profiles?.full_name} ({a.staff_profiles?.profession})
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{a.responsibilities}</td>
                      <td className="px-5 py-3.5 text-slate-600">{a.shift_pattern || 'Custom'}</td>
                      <td className="px-5 py-3.5 font-semibold text-[#079D8B] capitalize">{a.status}</td>
                      <td className="px-5 py-3.5 text-right">
                        <AdminDeleteButton
                          entity="professional_assignments"
                          recordId={a.id}
                          recordLabel={`${a.staff_profiles?.full_name || 'Staff'} → ${a.patients?.full_name || 'Patient'}`}
                          onDeleted={(id) => {
                            setAssignments((prev) => prev.filter((row) => row.id !== id));
                            void loadAllAdminData();
                          }}
                          onNotify={notify}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminSurfaceCard>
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
          <AdminSurfaceCard
            title={activeTab === 'agreements' ? 'Upload Patient / Service Agreement' : 'Upload Protected Document'}
            subtitle="Encrypted Supabase Storage persistence with role-scoped access policies"
            icon={activeTab === 'agreements' ? FileCheck : FolderLock}
          >
            <form onSubmit={handleUploadDocument} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Document Title *"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
                />
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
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
                  className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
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
                  className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
                >
                  <option value="admin_only">Access: Administration Only</option>
                  <option value="assigned_staff">Access: Assigned Staff + Admin</option>
                  <option value="family_authorized">Access: Authorised Family + Admin</option>
                </select>
                <input
                  type="file"
                  required
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  className="text-xs text-slate-600"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#092E69] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
              >
                Store Document Securely
              </button>
            </form>
          </AdminSurfaceCard>

          <AdminSurfaceCard
            title="Stored Agreements & Protected Records"
            subtitle={`${documents.length} protected documents indexed`}
            icon={FolderLock}
            noPadding
          >
            {documents.length === 0 ? (
              <AdminEmptyState
                icon={FolderLock}
                title="No documents uploaded yet"
                description="Upload signed care agreements, consent forms, or clinical credentials above."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Title</th>
                      <th className="px-5 py-3.5 font-semibold">Category</th>
                      <th className="px-5 py-3.5 font-semibold">Access Scope</th>
                      <th className="px-5 py-3.5 font-semibold">Uploaded</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {documents.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-[#092E69]">{d.title}</td>
                        <td className="px-5 py-3.5 capitalize">{d.document_category.replace(/_/g, ' ')}</td>
                        <td className="px-5 py-3.5 capitalize">{d.access_scope.replace(/_/g, ' ')}</td>
                        <td className="px-5 py-3.5 tabular-nums">{formatGhanaDate(d.created_at)}</td>
                        <td className="px-5 py-3.5 text-right">
                          <AdminDeleteButton
                            entity="document_records"
                            recordId={d.id}
                            recordLabel={d.title}
                            onDeleted={(id) => {
                              setDocuments((prev) => prev.filter((doc) => doc.id !== id));
                              void loadAllAdminData();
                            }}
                            onNotify={notify}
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
        <CommunicationSmsModule
          smsOutbox={smsOutbox}
          enquiries={enquiries}
          onRefresh={() => void loadAllAdminData()}
          onNotify={notify}
        />
      )}

      {activeTab === 'recruitment' && (
        <RecruitmentAdminModule
          applications={recruitmentApps}
          companySettings={companySettings}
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
        <div className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#092E69]">Operational Exports (PDF &amp; Excel)</h2>
            <p className="text-xs text-slate-600">
              Export real-time operational datasets from Supabase with permission enforcement.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: 'Patient Registrations',
                description: 'Full patient registry codes, locations & active care status',
                count: `${patients.length} records`,
                icon: Users,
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
                description: 'Scheduled, unfilled & completed shifts across care assignments',
                count: `${shifts.length} records`,
                icon: Calendar,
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
                description: 'Inbound care enquiries, requester contacts & triage decisions',
                count: `${requests.length} records`,
                icon: ClipboardList,
                onPdf: () =>
                  exportReportToPdf({
                    title: 'Service Requests Report',
                    filename: 'ELIS_Service_Requests',
                    headers: ['Reference', 'Patient', 'Service', 'Terms & Conditions', 'Status'],
                    rows: requests.map((r) => [
                      r.request_reference,
                      r.patient_name,
                      r.general_service_required,
                      formatTermsInlineSummary(extractServiceRequestTerms(r)) || '—',
                      r.status,
                    ]),
                  }),
                onExcel: () =>
                  exportTableToExcel(
                    'ELIS_Service_Requests',
                    'Requests',
                    requests.map((r) => {
                      const t = extractServiceRequestTerms(r);
                      return {
                        Reference: r.request_reference,
                        Patient: r.patient_name,
                        Service: r.general_service_required,
                        'A. Shift Required': t?.shift_required_label || '',
                        'B. Working Days': t
                          ? `${t.working_days_label}${t.hospital_care_shift_label ? ` — ${t.hospital_care_shift_label}` : ''}`
                          : '',
                        'C. Preferred Gender': t?.preferred_gender_label || '',
                        'D. Feeding Arrangement': t?.feeding_arrangement_label || '',
                        'Feeding Cash Allowance (GHS/day)':
                          t?.feeding_cash_allowance_ghs ?? '',
                        Status: r.status,
                      };
                    })
                  ),
              },
            ].map((rep) => (
              <AdminSurfaceCard
                key={rep.name}
                title={rep.name}
                subtitle={rep.count}
                icon={rep.icon}
              >
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">{rep.description}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={rep.onPdf}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#092E69] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={rep.onExcel}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[#079D8B]" />
                      <span>Export Excel</span>
                    </button>
                  </div>
                </div>
              </AdminSurfaceCard>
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
