export const GHANA_TIMEZONE = 'Africa/Accra';

export function formatGhanaDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: GHANA_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatGhanaDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: GHANA_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(d);
}

export function formatCurrencyGHS(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function generateReferenceCode(prefix: string, seedDate = new Date(), entropy?: string): string {
  const yyyy = seedDate.getUTCFullYear();
  const mm = String(seedDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(seedDate.getUTCDate()).padStart(2, '0');
  const suffix = (entropy ?? Math.random().toString(36).slice(2, 7)).toUpperCase();
  return `${prefix}-${yyyy}${mm}${dd}-${suffix}`;
}

export interface ShiftWindow {
  id: string;
  staff_profile_id: string | null;
  shift_start: string;
  shift_end: string;
  status: string;
}

export interface ConflictResult {
  hasConflict: boolean;
  conflictType: 'overlap' | 'insufficient_rest' | 'invalid_window' | null;
  conflictingShiftId: string | null;
  message: string | null;
}

export function detectShiftConflicts(
  candidateStartIso: string,
  candidateEndIso: string,
  staffProfileId: string,
  existingShifts: ShiftWindow[],
  minimumRestHours = 8
): ConflictResult {
  const startMs = new Date(candidateStartIso).getTime();
  const endMs = new Date(candidateEndIso).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return {
      hasConflict: true,
      conflictType: 'invalid_window',
      conflictingShiftId: null,
      message: 'Shift end time must be after shift start time.',
    };
  }

  const minRestMs = minimumRestHours * 60 * 60 * 1000;

  for (const shift of existingShifts) {
    if (shift.staff_profile_id !== staffProfileId) continue;
    if (shift.status === 'cancelled') continue;

    const exStart = new Date(shift.shift_start).getTime();
    const exEnd = new Date(shift.shift_end).getTime();
    if (Number.isNaN(exStart) || Number.isNaN(exEnd)) continue;

    // Direct overlap check
    if (startMs < exEnd && endMs > exStart) {
      return {
        hasConflict: true,
        conflictType: 'overlap',
        conflictingShiftId: shift.id,
        message: 'Overlaps with an existing scheduled shift for this professional.',
      };
    }

    // Rest period check before and after existing shift
    const gapAfterExisting = startMs - exEnd;
    const gapBeforeExisting = exStart - endMs;
    if ((gapAfterExisting >= 0 && gapAfterExisting < minRestMs) || (gapBeforeExisting >= 0 && gapBeforeExisting < minRestMs)) {
      return {
        hasConflict: true,
        conflictType: 'insufficient_rest',
        conflictingShiftId: shift.id,
        message: `Violates minimum ${minimumRestHours}-hour rest period between consecutive shifts.`,
      };
    }
  }

  return {
    hasConflict: false,
    conflictType: null,
    conflictingShiftId: null,
    message: null,
  };
}

export interface InvoiceLineInput {
  quantity: number;
  unit_price: number;
}

export function calculateInvoiceTotals(
  items: InvoiceLineInput[],
  taxAmount = 0,
  amountPaid = 0,
  dueDateIso?: string
) {
  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unit_price) || 0);
    return sum + qty * price;
  }, 0);

  const tax = Math.max(0, Number(taxAmount) || 0);
  const totalAmount = Math.round((subtotal + tax) * 100) / 100;
  const paid = Math.max(0, Number(amountPaid) || 0);
  const outstandingBalance = Math.max(0, Math.round((totalAmount - paid) * 100) / 100);

  let status: 'issued' | 'partially_paid' | 'paid' | 'overdue' = 'issued';
  if (totalAmount > 0 && outstandingBalance === 0) {
    status = 'paid';
  } else if (paid > 0 && outstandingBalance > 0) {
    status = 'partially_paid';
  } else if (dueDateIso && new Date(dueDateIso).getTime() < Date.now() && outstandingBalance > 0) {
    status = 'overdue';
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(tax * 100) / 100,
    totalAmount,
    amountPaid: Math.round(paid * 100) / 100,
    outstandingBalance,
    status,
  };
}

export interface FinancialInputData {
  invoices: Array<{ total_amount: number; amount_paid: number; status: string }>;
  payments: Array<{ amount: number; verification_status: string }>;
  expenses: Array<{ amount: number; approval_status: string }>;
  professionalPayments: Array<{ amount: number; status: string }>;
}

export function calculateFinancialSummary(data: FinancialInputData) {
  const validInvoices = data.invoices.filter((i) => i.status !== 'void' && i.status !== 'draft');
  const grossInvoicedRevenue = validInvoices.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
  const verifiedPaymentsReceived = data.payments
    .filter((p) => p.verification_status === 'verified')
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const totalOutstandingBalance = validInvoices.reduce((s, i) => {
    const rem = Math.max(0, (Number(i.total_amount) || 0) - (Number(i.amount_paid) || 0));
    return s + rem;
  }, 0);

  const approvedExpenses = data.expenses
    .filter((e) => e.approval_status === 'approved')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const paidStaffPayouts = data.professionalPayments
    .filter((pp) => pp.status === 'paid')
    .reduce((s, pp) => s + (Number(pp.amount) || 0), 0);

  const netCashPosition = verifiedPaymentsReceived - approvedExpenses - paidStaffPayouts;

  return {
    grossInvoicedRevenue: Math.round(grossInvoicedRevenue * 100) / 100,
    verifiedPaymentsReceived: Math.round(verifiedPaymentsReceived * 100) / 100,
    totalOutstandingBalance: Math.round(totalOutstandingBalance * 100) / 100,
    approvedExpenses: Math.round(approvedExpenses * 100) / 100,
    paidStaffPayouts: Math.round(paidStaffPayouts * 100) / 100,
    netCashPosition: Math.round(netCashPosition * 100) / 100,
  };
}

const RESTRICTED_CLINICAL_TERMS = [
  'diagnosis',
  'diagnosed',
  'medication',
  'prescription',
  'dosage',
  'blood pressure',
  'diabetes',
  'hypertension',
  'cancer',
  'hiv',
  'clinical notes',
  'symptom',
];

export function sanitizeSmsPrivacyMessage(message: string): string {
  const lower = message.toLowerCase();
  const containsSensitiveClinicalDetail = RESTRICTED_CLINICAL_TERMS.some((term) => lower.includes(term));
  if (containsSensitiveClinicalDetail) {
    return 'ELIS-McCORNIEL CONSULT LTD: An update is available for your healthcare service. Please sign in to your account to view it.';
  }
  return message.trim();
}
