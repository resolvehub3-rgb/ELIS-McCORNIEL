import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CreditCard,
  Download,
  FileSignature,
  FileText,
  Home,
  UserCheck,
  Users,
} from 'lucide-react';
import { PortalShell, type PortalNavItem } from '../../components/PortalShell';
import { BrandLogoSpinner } from '../../components/BrandLogoSpinner';
import { ClientRegistrationAgreementForm } from '../../components/ClientRegistrationAgreementForm';
import { useAuth } from '../../hooks/useAuth';
import { authorizedFetch, supabase } from '../../lib/supabase';
import type {
  CareArrangement,
  ClientAgreementRecord,
  ClinicalReport,
  CompanySettings,
  InvoiceRecord,
  Patient,
  PaymentRecord,
  ProfessionalAssignment,
  ShiftRecord,
} from '../../types/database';
import { resolveCompanyWhatsAppNumber } from '../../utils/complianceAndWhatsapp';
import { exportInvoiceOrReceiptPdf } from '../../utils/exports';
import { formatCurrencyGHS, formatGhanaDate, formatGhanaDateTime } from '../../utils/healthcare';

interface FamilyPortalProps {
  companySettings?: CompanySettings | null;
  onNavigateHome: () => void;
}

export const FamilyPortal: React.FC<FamilyPortalProps> = ({
  companySettings,
  onNavigateHome,
}) => {
  const { familyAccountId, profile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [autoOpenedAgreement, setAutoOpenedAgreement] = useState(false);
  const [loading, setLoading] = useState(true);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [arrangements, setArrangements] = useState<CareArrangement[]>([]);
  const [assignments, setAssignments] = useState<ProfessionalAssignment[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [reports, setReports] = useState<ClinicalReport[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [agreements, setAgreements] = useState<ClientAgreementRecord[]>([]);
  const [apiCompanyWhatsapp, setApiCompanyWhatsapp] = useState<string | null>(null);
  const [apiCompanyName, setApiCompanyName] = useState<string>('ELIS-McCORNIEL CONSULT LTD');

  const loadFamilyData = useCallback(async () => {
    if (!supabase || !familyAccountId) {
      setLoading(false);
      return;
    }

    const { data: rels } = await supabase
      .from('family_patient_relationships')
      .select('patient_id')
      .eq('family_account_id', familyAccountId);

    const patientIds = (rels || []).map((r) => r.patient_id);
    if (patientIds.length === 0) {
      setPatients([]);
      setLoading(false);
      return;
    }

    const [pRes, arrRes, asgRes, shRes, repRes, invRes, payRes] = await Promise.all([
      supabase.from('patients').select('*').in('id', patientIds),
      supabase
        .from('care_arrangements')
        .select('*, patients(full_name, patient_code)')
        .in('patient_id', patientIds)
        .order('created_at', { ascending: false }),
      supabase
        .from('professional_assignments')
        .select('*, patients(full_name, patient_code), staff_profiles(id, full_name, profession, qualifications, photo_url, phone)')
        .in('patient_id', patientIds)
        .eq('status', 'active'),
      supabase
        .from('shifts')
        .select('*, patients(full_name), staff_profiles(full_name, profession)')
        .in('patient_id', patientIds)
        .order('shift_start', { ascending: true })
        .limit(40),
      supabase
        .from('clinical_reports')
        .select('*, patients(full_name), staff_profiles(full_name, profession)')
        .in('patient_id', patientIds)
        .eq('status', 'reviewed')
        .eq('family_visible', true)
        .order('report_date', { ascending: false }),
      supabase
        .from('invoices')
        .select('*, patients(full_name, patient_code)')
        .in('patient_id', patientIds)
        .order('issue_date', { ascending: false }),
      supabase
        .from('payments')
        .select('*, patients(full_name), invoices(invoice_number)')
        .in('patient_id', patientIds)
        .order('payment_date', { ascending: false }),
    ]);

    setPatients((pRes.data as Patient[]) || []);
    setArrangements((arrRes.data as CareArrangement[]) || []);
    setAssignments((asgRes.data as ProfessionalAssignment[]) || []);
    setShifts((shRes.data as ShiftRecord[]) || []);
    setReports((repRes.data as ClinicalReport[]) || []);
    setInvoices((invRes.data as InvoiceRecord[]) || []);
    setPayments((payRes.data as PaymentRecord[]) || []);

    try {
      const agrRes = await authorizedFetch('/api/family/agreements');
      if (agrRes.ok) {
        const agrJson = await agrRes.json();
        const rows = (agrJson.agreements as ClientAgreementRecord[]) || [];
        setAgreements(rows);
        if (agrJson.company_whatsapp) setApiCompanyWhatsapp(agrJson.company_whatsapp);
        if (agrJson.company_name) setApiCompanyName(agrJson.company_name);
        if (!autoOpenedAgreement && rows.some((a) => a.status === 'pending_signature')) {
          setActiveTab('agreement');
          setAutoOpenedAgreement(true);
        }
      }
    } catch {
      // non-blocking fallback if table migration is not yet applied
    }

    setLoading(false);
  }, [autoOpenedAgreement, familyAccountId]);

  useEffect(() => {
    void loadFamilyData();
    if (!supabase) return;
    const ch = supabase
      .channel('family-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shifts' }, () => void loadFamilyData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clinical_reports' }, () => void loadFamilyData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, () => void loadFamilyData())
      .subscribe();
    return () => {
      void supabase?.removeChannel(ch);
    };
  }, [loadFamilyData]);

  const pendingAgreementCount = agreements.filter((a) => a.status === 'pending_signature').length;
  const resolvedWhatsapp = resolveCompanyWhatsAppNumber(companySettings) || apiCompanyWhatsapp;
  const resolvedCompanyName = companySettings?.company_name || apiCompanyName;

  const navItems: PortalNavItem[] = [
    { id: 'overview', label: 'Family Overview', icon: Home },
    {
      id: 'agreement',
      label: 'Registration & Agreement',
      icon: FileSignature,
      badgeCount: pendingAgreementCount > 0 ? pendingAgreementCount : undefined,
    },
    { id: 'patients', label: 'Patients & Care Plans', icon: Users },
    { id: 'schedules', label: 'Care Schedules', icon: Calendar },
    { id: 'professionals', label: 'Assigned Professionals', icon: UserCheck },
    { id: 'reports', label: 'Approved Care Reports', icon: FileText },
    { id: 'billing', label: 'Invoices & Receipts', icon: CreditCard },
  ];

  const outstandingTotal = invoices.reduce(
    (s, inv) => s + Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid)),
    0
  );

  return (
    <PortalShell
      portalTitle="Family & Patient Portal"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigateHome={onNavigateHome}
    >
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <BrandLogoSpinner
            variant="inline"
            logoUrl={companySettings?.logo_url}
            companyName={companySettings?.company_name}
            label="Loading authorised family records..."
          />
        </div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'agreement' && (
            <div className="space-y-6">
              {agreements.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No Client Registration &amp; Agreement forms are linked to your account yet. Once
                  administration confirms your request, your form will appear here automatically.
                </div>
              ) : (
                agreements.map((agr) => (
                  <ClientRegistrationAgreementForm
                    key={agr.id}
                    agreement={agr}
                    companyWhatsapp={resolvedWhatsapp}
                    companyName={resolvedCompanyName}
                    onAgreementUpdated={(updated) => {
                      setAgreements((prev) =>
                        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
                      );
                    }}
                  />
                ))
              )}
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {pendingAgreementCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#079D8B]/40 bg-[#F2FBF9] p-4 sm:p-5">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-bold uppercase tracking-wide text-[#079D8B]">
                      Action Required
                    </p>
                    <p className="text-sm font-bold text-[#092E69]">
                      Complete your Client Registration &amp; Agreement (MOU)
                    </p>
                    <p className="text-slate-600">
                      Sign and verify with your thumbprint on your mobile device to notify the
                      company owner and download your official agreement PDF.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('agreement')}
                    className="rounded-lg bg-[#079D8B] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#057D6E] cursor-pointer"
                  >
                    Open Registration &amp; Agreement
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Authorised Patients</p>
                  <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">{patients.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Active Care Services</p>
                  <p className="mt-2 text-2xl font-bold text-[#079D8B] tabular-nums">
                    {arrangements.filter((a) => a.status === 'active').length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Assigned Professionals</p>
                  <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">{assignments.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Outstanding Invoice Balance</p>
                  <p className="mt-2 text-2xl font-bold text-[#092E69] tabular-nums">
                    {formatCurrencyGHS(outstandingTotal)}
                  </p>
                </div>
              </div>

              {patients.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <h2 className="text-base font-bold text-[#092E69]">No Linked Patients Yet</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Your family portal account ({profile?.email}) is active. Patients will appear here once
                    linked by{' '}
                    <strong className="font-extrabold text-[#092E69]">
                      ELIS-McCORNIEL CONSULT LTD
                    </strong>{' '}
                    administration.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="text-sm font-bold text-[#092E69]">Upcoming Shifts & Visits</h2>
                    {shifts.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">No upcoming scheduled visits or shifts yet.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-slate-100">
                        {shifts.slice(0, 5).map((sh) => (
                          <div key={sh.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                            <div>
                              <p className="font-semibold text-[#092E69]">
                                {sh.shift_label} · {sh.patients?.full_name}
                              </p>
                              <p className="text-slate-500 tabular-nums">
                                {formatGhanaDateTime(sh.shift_start)} — {formatGhanaDateTime(sh.shift_end)}
                              </p>
                            </div>
                            <span className="font-semibold text-[#079D8B] capitalize">
                              {sh.status.replace('_', ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="text-sm font-bold text-[#092E69]">Recent Approved Care Updates</h2>
                    {reports.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">
                        No approved care reports available yet.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-slate-100">
                        {reports.slice(0, 5).map((r) => (
                          <div key={r.id} className="py-3 text-xs space-y-1">
                            <p className="font-semibold text-[#092E69]">
                              {r.patients?.full_name} · {formatGhanaDate(r.report_date)}
                            </p>
                            <p className="text-slate-600">{r.summary_for_family || 'Care report approved.'}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'patients' && (
            <div className="space-y-4">
              {patients.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No authorised patient records linked yet.
                </div>
              ) : (
                patients.map((pt) => (
                  <div key={pt.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-slate-500">{pt.patient_code}</p>
                        <h2 className="text-lg font-bold text-[#092E69]">{pt.full_name}</h2>
                      </div>
                      <span className="text-xs font-semibold text-[#079D8B] capitalize">{pt.status}</span>
                    </div>
                    <p className="text-xs text-slate-600">Location: {pt.residential_address}</p>
                    {pt.primary_care_needs && (
                      <p className="text-sm text-slate-700">Care Focus: {pt.primary_care_needs}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'schedules' && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              {shifts.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-600">No care shifts or visits scheduled yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Patient</th>
                      <th className="px-4 py-3 font-semibold">Shift / Visit</th>
                      <th className="px-4 py-3 font-semibold">Assigned Professional</th>
                      <th className="px-4 py-3 font-semibold">Schedule (Ghana Time)</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shifts.map((sh) => (
                      <tr key={sh.id}>
                        <td className="px-4 py-3 font-medium text-[#092E69]">{sh.patients?.full_name}</td>
                        <td className="px-4 py-3">{sh.shift_label}</td>
                        <td className="px-4 py-3">
                          {sh.staff_profiles?.full_name || 'Awaiting assignment'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatGhanaDateTime(sh.shift_start)} — {formatGhanaDateTime(sh.shift_end)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                          {sh.status.replace('_', ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'professionals' && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assignments.length === 0 ? (
                <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No healthcare professionals currently assigned.
                </div>
              ) : (
                assignments.map((asg) => (
                  <div key={asg.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <p className="text-xs font-semibold text-[#079D8B] capitalize">
                      {asg.staff_profiles?.profession} · Patient: {asg.patients?.full_name}
                    </p>
                    <h3 className="text-base font-bold text-[#092E69]">{asg.staff_profiles?.full_name}</h3>
                    <p className="text-xs text-slate-600">{asg.staff_profiles?.qualifications}</p>
                    <p className="text-xs text-slate-700 pt-1">
                      <strong>Responsibilities:</strong> {asg.responsibilities}
                    </p>
                    {asg.shift_pattern && (
                      <p className="text-xs text-slate-500">Schedule: {asg.shift_pattern}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              {reports.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                  No approved care updates have been published to your family portal yet.
                </div>
              ) : (
                reports.map((rep) => (
                  <div key={rep.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#079D8B]">
                        {rep.report_reference} · {rep.report_scope.toUpperCase()} REPORT ·{' '}
                        {formatGhanaDate(rep.report_date)}
                      </p>
                      <span className="text-xs font-semibold text-[#092E69]">Approved</span>
                    </div>
                    <h3 className="text-base font-bold text-[#092E69]">
                      {rep.patients?.full_name} — {rep.staff_profiles?.full_name} (
                      {rep.staff_profiles?.profession})
                    </h3>
                    <p className="text-sm text-slate-700">{rep.summary_for_family}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <div className="border-b border-slate-200 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-[#092E69]">Invoices</h2>
                </div>
                {invoices.length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No invoices issued yet.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-[#F3F7FA]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Invoice #</th>
                        <th className="px-4 py-3 font-semibold">Patient</th>
                        <th className="px-4 py-3 font-semibold">Due Date</th>
                        <th className="px-4 py-3 font-semibold text-right">Total</th>
                        <th className="px-4 py-3 font-semibold text-right">Paid</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="px-4 py-3 font-mono font-semibold">{inv.invoice_number}</td>
                          <td className="px-4 py-3">{inv.patients?.full_name}</td>
                          <td className="px-4 py-3 tabular-nums">{formatGhanaDate(inv.due_date)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrencyGHS(inv.total_amount)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrencyGHS(inv.amount_paid)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                            {inv.status.replace('_', ' ')}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                exportInvoiceOrReceiptPdf({
                                  documentType: 'INVOICE',
                                  referenceNumber: inv.invoice_number,
                                  companyName: 'ELIS-McCORNIEL CONSULT LTD',
                                  patientName: inv.patients?.full_name || 'Patient',
                                  issueDate: inv.issue_date,
                                  currency: inv.currency,
                                  lines: [
                                    {
                                      description: inv.notes || 'Healthcare Care Services',
                                      unit: 'Service',
                                      qty: 1,
                                      unitPrice: Number(inv.total_amount),
                                      total: Number(inv.total_amount),
                                    },
                                  ],
                                  totalAmount: Number(inv.total_amount),
                                  amountPaid: Number(inv.amount_paid),
                                  notes: inv.notes,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[#092E69] font-semibold hover:text-[#079D8B] cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                              PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <div className="border-b border-slate-200 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-[#092E69]">Verified Payment Receipts</h2>
                </div>
                {payments.length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No payments recorded yet.</p>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-[#F3F7FA]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Reference</th>
                        <th className="px-4 py-3 font-semibold">Invoice</th>
                        <th className="px-4 py-3 font-semibold">Method</th>
                        <th className="px-4 py-3 font-semibold">Date</th>
                        <th className="px-4 py-3 font-semibold text-right">Amount</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="px-4 py-3 font-mono">{pay.payment_reference}</td>
                          <td className="px-4 py-3 font-mono">{pay.invoices?.invoice_number}</td>
                          <td className="px-4 py-3 capitalize">{pay.payment_method.replace('_', ' ')}</td>
                          <td className="px-4 py-3 tabular-nums">{formatGhanaDate(pay.payment_date)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatCurrencyGHS(pay.amount)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                            {pay.verification_status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </PortalShell>
  );
};
