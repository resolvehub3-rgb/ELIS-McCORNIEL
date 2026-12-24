import React, { useState } from 'react';
import {
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Receipt,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminSurfaceCard,
} from '../../../components/AdminCardPrimitives';
import { AdminDeleteButton } from '../../../components/AdminDeleteButton';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../hooks/useAuth';
import type {
  InvoiceRecord,
  Patient,
  PaymentRecord,
  StaffProfile,
} from '../../../types/database';
import {
  exportInvoiceOrReceiptPdf,
  exportReportToPdf,
  exportTableToExcel,
} from '../../../utils/exports';
import {
  calculateFinancialSummary,
  calculateInvoiceTotals,
  formatCurrencyGHS,
  formatGhanaDate,
  generateReferenceCode,
} from '../../../utils/healthcare';

interface PaymentsModuleProps {
  patients: Patient[];
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const PaymentsAndInvoicesModule: React.FC<PaymentsModuleProps> = ({
  patients,
  invoices,
  payments,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invPatientId, setInvPatientId] = useState('');
  const [invDueDate, setInvDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [invDesc, setInvDesc] = useState('');
  const [invUnit, setInvUnit] = useState('monthly');
  const [invQty, setInvQty] = useState(1);
  const [invPrice, setInvPrice] = useState('');

  const [payInvoiceTarget, setPayInvoiceTarget] = useState<InvoiceRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'mobile_money' | 'bank_transfer' | 'cash'>('mobile_money');
  const [payExtRef, setPayExtRef] = useState('');

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !invPatientId) return;

    const unitPriceNum = Number(invPrice);
    if (Number.isNaN(unitPriceNum) || unitPriceNum < 0) {
      onNotify('Enter a valid price amount.', 'err');
      return;
    }

    const totals = calculateInvoiceTotals([{ quantity: invQty, unit_price: unitPriceNum }], 0, 0, invDueDate);
    const invNumber = generateReferenceCode('EMC-INV');

    const { data: inv, error } = await supabase
      .from('invoices')
      .insert({
        invoice_number: invNumber,
        patient_id: invPatientId,
        due_date: invDueDate,
        subtotal: totals.subtotal,
        total_amount: totals.totalAmount,
        amount_paid: 0,
        status: 'issued',
        notes: invDesc.trim(),
        created_by: profile?.id || null,
      })
      .select()
      .single();

    if (error || !inv) {
      onNotify(error?.message || 'Error creating invoice', 'err');
      return;
    }

    await supabase.from('invoice_items').insert({
      invoice_id: inv.id,
      description: invDesc.trim(),
      billing_unit: invUnit,
      quantity: invQty,
      unit_price: unitPriceNum,
      line_total: totals.totalAmount,
    });

    setShowInvoiceForm(false);
    setInvDesc('');
    setInvPrice('');
    onNotify(`Invoice ${invNumber} created.`);
    onRefresh();
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !payInvoiceTarget) return;

    const amountNum = Number(payAmount);
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      onNotify('Enter a valid positive payment amount.', 'err');
      return;
    }

    const payRef = generateReferenceCode('EMC-PAY');
    const { data: payment, error: payErr } = await supabase
      .from('payments')
      .insert({
        payment_reference: payRef,
        invoice_id: payInvoiceTarget.id,
        patient_id: payInvoiceTarget.patient_id,
        amount: amountNum,
        payment_method: payMethod,
        external_reference: payExtRef.trim() || null,
        verification_status: 'verified',
        recorded_by: profile?.id || null,
        verified_by: profile?.id || null,
        verified_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (payErr || !payment) {
      onNotify(payErr?.message || 'Error recording payment.', 'err');
      return;
    }

    const newPaid = Number(payInvoiceTarget.amount_paid) + amountNum;
    const newStatus =
      newPaid >= Number(payInvoiceTarget.total_amount) ? 'paid' : 'partially_paid';

    await supabase
      .from('invoices')
      .update({ amount_paid: newPaid, status: newStatus })
      .eq('id', payInvoiceTarget.id);

    await supabase.from('receipts').insert({
      receipt_number: generateReferenceCode('EMC-RCT'),
      payment_id: payment.id,
      invoice_id: payInvoiceTarget.id,
      issued_to_name: payInvoiceTarget.patients?.full_name || 'Patient Account',
      amount: amountNum,
      currency: payInvoiceTarget.currency,
      issued_by: profile?.id || null,
    });

    setPayInvoiceTarget(null);
    setPayAmount('');
    setPayExtRef('');
    onNotify(`Payment ${payRef} recorded and official receipt generated.`);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Record invoices and verify Mobile Money, Bank Transfer, or Cash payments.
        </p>
        <button
          type="button"
          onClick={() => setShowInvoiceForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Generate Invoice
        </button>
      </div>

      {showInvoiceForm && (
        <AdminSurfaceCard
          title="New Patient Invoice (GHS)"
          subtitle="Generate itemised care billing and track verified settlements"
          icon={Receipt}
        >
          <form onSubmit={handleCreateInvoice} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                required
                value={invPatientId}
                onChange={(e) => setInvPatientId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              >
                <option value="">Select Patient *</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.patient_code})
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={invDueDate}
                onChange={(e) => setInvDueDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
              <select
                value={invUnit}
                onChange={(e) => setInvUnit(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              >
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="overnight">Overnight</option>
                <option value="night_shift">Night Shift</option>
                <option value="shift_12h">12-Hour Shift</option>
                <option value="care_24h">24-Hour Care</option>
                <option value="monthly">Monthly Care</option>
                <option value="consultation">Specialist Consultation</option>
                <option value="additional_charge">Additional Service Charge</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Service Description *"
                value={invDesc}
                onChange={(e) => setInvDesc(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs sm:col-span-2 focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="number"
                min="1"
                step="1"
                required
                placeholder="Qty"
                value={invQty}
                onChange={(e) => setInvQty(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs tabular-nums focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="Unit Price (GHS) *"
                value={invPrice}
                onChange={(e) => setInvPrice(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs tabular-nums focus:border-[#079D8B] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowInvoiceForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#092E69] px-5 py-2 text-xs font-semibold text-white hover:bg-[#06214D] cursor-pointer"
              >
                Issue Invoice
              </button>
            </div>
          </form>
        </AdminSurfaceCard>
      )}

      <AdminSurfaceCard
        title="Patient Invoices"
        subtitle={`${invoices.length} invoices recorded`}
        icon={Receipt}
        noPadding
      >
        {invoices.length === 0 ? (
          <AdminEmptyState
            icon={Receipt}
            title="No invoices issued yet"
            description="Generate an invoice to track care billing, partial settlements, and official receipts."
            actionLabel="Generate Invoice"
            onAction={() => setShowInvoiceForm(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
              <tr>
                <th className="px-4 py-3 font-semibold">Invoice #</th>
                <th className="px-4 py-3 font-semibold">Patient</th>
                <th className="px-4 py-3 font-semibold">Due Date</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono font-semibold">{inv.invoice_number}</td>
                  <td className="px-4 py-3">{inv.patients?.full_name}</td>
                  <td className="px-4 py-3 tabular-nums">{formatGhanaDate(inv.due_date)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyGHS(inv.total_amount)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyGHS(inv.amount_paid)}</td>
                  <td className="px-4 py-3 font-semibold text-[#079D8B] capitalize">
                    {inv.status.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-3">
                      {inv.status !== 'paid' && inv.status !== 'void' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayInvoiceTarget(inv);
                            setPayAmount(String(Math.max(0, Number(inv.total_amount) - Number(inv.amount_paid))));
                          }}
                          className="text-[#079D8B] font-semibold hover:underline cursor-pointer"
                        >
                          Record Payment
                        </button>
                      )}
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
                                description: inv.notes || 'Healthcare Services',
                                unit: 'Service',
                                qty: 1,
                                unitPrice: Number(inv.total_amount),
                                total: Number(inv.total_amount),
                              },
                            ],
                            totalAmount: Number(inv.total_amount),
                            amountPaid: Number(inv.amount_paid),
                          })
                        }
                        className="inline-flex items-center gap-1 text-[#092E69] font-semibold hover:underline cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                      <AdminDeleteButton
                        entity="invoices"
                        recordId={inv.id}
                        recordLabel={`Invoice ${inv.invoice_number}`}
                        warningText="Deleting this invoice also removes payments and receipts recorded against it."
                        onDeleted={() => onRefresh()}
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

      <AdminSurfaceCard
        title="Verified Payments & Receipts"
        subtitle={`${payments.length} verified transactions`}
        icon={CreditCard}
        noPadding
      >
        {payments.length === 0 ? (
          <AdminEmptyState
            icon={CreditCard}
            title="No financial transactions available yet"
            description="Record Mobile Money, Bank Transfer, or Cash settlements against issued invoices to issue official receipts."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ref</th>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                    <td className="px-4 py-3 font-mono">{p.payment_reference}</td>
                    <td className="px-4 py-3 font-mono">{p.invoices?.invoice_number}</td>
                    <td className="px-4 py-3 capitalize">{p.payment_method.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyGHS(p.amount)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            exportInvoiceOrReceiptPdf({
                              documentType: 'OFFICIAL RECEIPT',
                              referenceNumber: p.payment_reference,
                              companyName: 'ELIS-McCORNIEL CONSULT LTD',
                              patientName: p.patients?.full_name || 'Patient',
                              issueDate: p.payment_date,
                              paymentMethod: p.payment_method,
                              currency: p.currency,
                              lines: [
                                {
                                  description: `Payment against ${p.invoices?.invoice_number || 'Invoice'}`,
                                  unit: 'Payment',
                                  qty: 1,
                                  unitPrice: Number(p.amount),
                                  total: Number(p.amount),
                                },
                              ],
                              totalAmount: Number(p.amount),
                              amountPaid: Number(p.amount),
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#092E69] font-semibold hover:underline cursor-pointer"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Receipt PDF
                        </button>
                        <AdminDeleteButton
                          entity="payments"
                          recordId={p.id}
                          recordLabel={`Payment ${p.payment_reference}`}
                          warningText="Deleting this payment also removes its linked receipt record."
                          onDeleted={() => onRefresh()}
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

      {payInvoiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-xl bg-white p-6 space-y-3 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#092E69]">
              Record Payment for {payInvoiceTarget.invoice_number}
            </h3>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Amount (GHS)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
            />
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as 'mobile_money' | 'bank_transfer' | 'cash')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="mobile_money">Mobile Money</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
            </select>
            <input
              type="text"
              value={payExtRef}
              onChange={(e) => setPayExtRef(e.target.value)}
              placeholder="Transaction / Slip Reference (Optional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayInvoiceTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#079D8B] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Verify &amp; Issue Receipt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface FinancialReportsModuleProps {
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  expenses: Array<{ id: string; expense_reference: string; category: string; description: string; amount: number; expense_date: string; approval_status: string }>;
  staffPayouts: Array<{ id: string; payout_reference: string; staff_profile_id: string; period_start: string; period_end: string; amount: number; status: string }>;
  staff: StaffProfile[];
  onRefresh: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export const FinancialReportsModule: React.FC<FinancialReportsModuleProps> = ({
  invoices,
  payments,
  expenses,
  staffPayouts,
  staff,
  onRefresh,
  onNotify,
}) => {
  const { profile } = useAuth();
  const [expDesc, setExpDesc] = useState('');
  const [expCat, setExpCat] = useState('Clinical Supplies');
  const [expAmt, setExpAmt] = useState('');

  const [payoutStaffId, setPayoutStaffId] = useState('');
  const [payoutAmt, setPayoutAmt] = useState('');
  const [payoutPeriodStart, setPayoutPeriodStart] = useState(new Date().toISOString().slice(0, 10));
  const [payoutPeriodEnd, setPayoutPeriodEnd] = useState(new Date().toISOString().slice(0, 10));

  const summary = calculateFinancialSummary({
    invoices,
    payments,
    expenses,
    professionalPayments: staffPayouts,
  });

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.from('expenses').insert({
      expense_reference: generateReferenceCode('EMC-EXP'),
      category: expCat,
      description: expDesc.trim(),
      amount: Number(expAmt),
      approval_status: 'approved',
      recorded_by: profile?.id || null,
      approved_by: profile?.id || null,
    });
    if (error) {
      onNotify(error.message, 'err');
    } else {
      setExpDesc('');
      setExpAmt('');
      onNotify('Expense recorded.');
      onRefresh();
    }
  };

  const handleAddStaffPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !payoutStaffId) return;
    const { error } = await supabase.from('professional_payments').insert({
      payout_reference: generateReferenceCode('EMC-PAYOUT'),
      staff_profile_id: payoutStaffId,
      period_start: payoutPeriodStart,
      period_end: payoutPeriodEnd,
      amount: Number(payoutAmt),
      payment_method: 'mobile_money',
      status: 'paid',
      paid_at: new Date().toISOString(),
      created_by: profile?.id || null,
      approved_by: profile?.id || null,
    });
    if (error) {
      onNotify(error.message, 'err');
    } else {
      setPayoutAmt('');
      onNotify('Professional payout recorded.');
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AdminMetricCard
          label="Gross Invoiced Revenue"
          value={formatCurrencyGHS(summary.grossInvoicedRevenue)}
          hint={`${invoices.length} issued invoices`}
          icon={Receipt}
          tone="navy"
        />
        <AdminMetricCard
          label="Verified Payments Received"
          value={formatCurrencyGHS(summary.verifiedPaymentsReceived)}
          hint={`${payments.length} verified settlements`}
          icon={Wallet}
          tone="teal"
        />
        <AdminMetricCard
          label="Outstanding Balances"
          value={formatCurrencyGHS(summary.totalOutstandingBalance)}
          hint="Unsettled invoice balance"
          icon={Clock}
          tone={summary.totalOutstandingBalance > 0 ? 'amber' : 'slate'}
        />
        <AdminMetricCard
          label="Approved Expenses"
          value={formatCurrencyGHS(summary.approvedExpenses)}
          hint={`${expenses.length} recorded expense items`}
          icon={FileText}
          tone="slate"
        />
        <AdminMetricCard
          label="Paid Staff Compensation"
          value={formatCurrencyGHS(summary.paidStaffPayouts)}
          hint={`${staffPayouts.length} professional payouts`}
          icon={UserCheck}
          tone="navy"
        />
        <AdminMetricCard
          label="Net Cash Position"
          value={formatCurrencyGHS(summary.netCashPosition)}
          hint="Payments less expenses & payouts"
          icon={TrendingUp}
          tone={summary.netCashPosition >= 0 ? 'teal' : 'amber'}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() =>
            exportReportToPdf({
              title: 'Financial Summary Statement',
              subtitle: `Generated ${new Date().toLocaleDateString()}`,
              filename: 'ELIS_Financial_Summary',
              headers: ['Metric', 'Amount (GHS)'],
              rows: [
                ['Gross Invoiced Revenue', summary.grossInvoicedRevenue.toFixed(2)],
                ['Verified Payments Received', summary.verifiedPaymentsReceived.toFixed(2)],
                ['Outstanding Balances', summary.totalOutstandingBalance.toFixed(2)],
                ['Approved Expenses', summary.approvedExpenses.toFixed(2)],
                ['Paid Staff Compensation', summary.paidStaffPayouts.toFixed(2)],
                ['Net Cash Position', summary.netCashPosition.toFixed(2)],
              ],
            })
          }
          className="inline-flex items-center gap-2 rounded-lg bg-[#092E69] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export Financial Statement (PDF)
        </button>

        <button
          type="button"
          onClick={() =>
            exportTableToExcel('ELIS_Financial_Ledger', 'Summary', [
              { Metric: 'Gross Invoiced Revenue', Amount_GHS: summary.grossInvoicedRevenue },
              { Metric: 'Verified Payments Received', Amount_GHS: summary.verifiedPaymentsReceived },
              { Metric: 'Outstanding Balances', Amount_GHS: summary.totalOutstandingBalance },
              { Metric: 'Approved Expenses', Amount_GHS: summary.approvedExpenses },
              { Metric: 'Paid Staff Compensation', Amount_GHS: summary.paidStaffPayouts },
              { Metric: 'Net Cash Position', Amount_GHS: summary.netCashPosition },
            ])
          }
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-[#092E69] hover:bg-[#F3F7FA] transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4 text-[#079D8B]" />
          Export Excel (.xlsx)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminSurfaceCard
          title="Record Operational Expense"
          subtitle="Approved administrative, clinical supply & logistics costs"
          icon={FileText}
        >
          <form onSubmit={handleAddExpense} className="space-y-3.5">
            <select
              value={expCat}
              onChange={(e) => setExpCat(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            >
              <option value="Clinical Supplies">Clinical Supplies</option>
              <option value="Transport & Logistics">Transport &amp; Logistics</option>
              <option value="Administration">Administration</option>
              <option value="SMS & Communications">SMS &amp; Communications</option>
            </select>
            <input
              type="text"
              required
              placeholder="Expense description *"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Amount (GHS) *"
              value={expAmt}
              onChange={(e) => setExpAmt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs tabular-nums focus:border-[#079D8B] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#079D8B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#057D6E] transition-colors cursor-pointer"
            >
              Save Expense
            </button>
          </form>
        </AdminSurfaceCard>

        <AdminSurfaceCard
          title="Record Professional Payment"
          subtitle="Disburse compensation for completed shifts & visits"
          icon={UserCheck}
        >
          <form onSubmit={handleAddStaffPayout} className="space-y-3.5">
            <select
              required
              value={payoutStaffId}
              onChange={(e) => setPayoutStaffId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
            >
              <option value="">Select Healthcare Professional *</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.profession})
                </option>
              ))}
            </select>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="date"
                value={payoutPeriodStart}
                onChange={(e) => setPayoutPeriodStart(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
              <input
                type="date"
                value={payoutPeriodEnd}
                onChange={(e) => setPayoutPeriodEnd(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs focus:border-[#079D8B] focus:outline-none"
              />
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Payout Amount (GHS) *"
              value={payoutAmt}
              onChange={(e) => setPayoutAmt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs tabular-nums focus:border-[#079D8B] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#092E69] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#06214D] transition-colors cursor-pointer"
            >
              Record Payout
            </button>
          </form>
        </AdminSurfaceCard>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminSurfaceCard
          title="Recorded Operational Expenses"
          subtitle={`${expenses.length} expenses logged`}
          icon={FileText}
          noPadding
        >
          {expenses.length === 0 ? (
            <AdminEmptyState
              icon={FileText}
              title="No expenses recorded yet"
              description="Logged administrative, supply, and logistics expenses appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-[#092E69]">{exp.category}</td>
                      <td className="px-4 py-3 text-slate-600">{exp.description}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyGHS(exp.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <AdminDeleteButton
                          entity="expenses"
                          recordId={exp.id}
                          recordLabel={`Expense ${exp.expense_reference}`}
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

        <AdminSurfaceCard
          title="Recorded Professional Payouts"
          subtitle={`${staffPayouts.length} payouts logged`}
          icon={UserCheck}
          noPadding
        >
          {staffPayouts.length === 0 ? (
            <AdminEmptyState
              icon={UserCheck}
              title="No staff payouts recorded yet"
              description="Disbursed staff compensation entries appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F7FA] text-[#092E69]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Period</th>
                    <th className="px-4 py-3 font-semibold text-right">Amount</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffPayouts.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#F3F7FA]/60 transition-colors">
                      <td className="px-4 py-3 font-mono font-semibold text-[#092E69]">{pay.payout_reference}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {formatGhanaDate(pay.period_start)} – {formatGhanaDate(pay.period_end)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyGHS(pay.amount)}</td>
                      <td className="px-4 py-3 text-right">
                        <AdminDeleteButton
                          entity="professional_payments"
                          recordId={pay.id}
                          recordLabel={`Payout ${pay.payout_reference}`}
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
    </div>
  );
};
