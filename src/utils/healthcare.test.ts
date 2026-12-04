import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFinancialSummary,
  calculateInvoiceTotals,
  detectShiftConflicts,
  generateReferenceCode,
  sanitizeSmsPrivacyMessage,
} from './healthcare';

test('generateReferenceCode formats expected prefix and date segment', () => {
  const code = generateReferenceCode('EMC-REQ', new Date('2026-05-10T10:00:00Z'), 'AB12');
  assert.equal(code, 'EMC-REQ-20260510-AB12');
});

test('detectShiftConflicts detects direct overlaps across overnight shifts', () => {
  const existing = [
    {
      id: 'shift-1',
      staff_profile_id: 'nurse-1',
      shift_start: '2026-05-10T19:00:00Z',
      shift_end: '2026-05-11T07:00:00Z',
      status: 'scheduled',
    },
  ];
  const overlap = detectShiftConflicts(
    '2026-05-11T05:00:00Z',
    '2026-05-11T17:00:00Z',
    'nurse-1',
    existing
  );
  assert.equal(overlap.hasConflict, true);
  assert.equal(overlap.conflictType, 'overlap');
});

test('detectShiftConflicts enforces minimum rest period between rotating shifts', () => {
  const existing = [
    {
      id: 'shift-1',
      staff_profile_id: 'nurse-1',
      shift_start: '2026-05-10T07:00:00Z',
      shift_end: '2026-05-10T19:00:00Z',
      status: 'scheduled',
    },
  ];
  const tooSoon = detectShiftConflicts(
    '2026-05-10T21:00:00Z',
    '2026-05-11T07:00:00Z',
    'nurse-1',
    existing,
    8
  );
  assert.equal(tooSoon.hasConflict, true);
  assert.equal(tooSoon.conflictType, 'insufficient_rest');

  const enoughRest = detectShiftConflicts(
    '2026-05-11T07:00:00Z',
    '2026-05-11T19:00:00Z',
    'nurse-1',
    existing,
    8
  );
  assert.equal(enoughRest.hasConflict, false);
});

test('calculateInvoiceTotals computes subtotal, outstanding balance, and status', () => {
  const partial = calculateInvoiceTotals(
    [
      { quantity: 2, unit_price: 450 },
      { quantity: 1, unit_price: 100 },
    ],
    0,
    400,
    '2027-01-01'
  );
  assert.equal(partial.subtotal, 1000);
  assert.equal(partial.outstandingBalance, 600);
  assert.equal(partial.status, 'partially_paid');

  const settled = calculateInvoiceTotals([{ quantity: 1, unit_price: 500 }], 0, 500, '2027-01-01');
  assert.equal(settled.outstandingBalance, 0);
  assert.equal(settled.status, 'paid');
});

test('calculateFinancialSummary distinguishes gross revenue, received payments, expenses, and payouts', () => {
  const summary = calculateFinancialSummary({
    invoices: [
      { total_amount: 2000, amount_paid: 1500, status: 'partially_paid' },
      { total_amount: 500, amount_paid: 0, status: 'void' },
    ],
    payments: [
      { amount: 1500, verification_status: 'verified' },
      { amount: 300, verification_status: 'pending' },
    ],
    expenses: [{ amount: 250, approval_status: 'approved' }],
    professionalPayments: [{ amount: 600, status: 'paid' }],
  });

  assert.equal(summary.grossInvoicedRevenue, 2000);
  assert.equal(summary.verifiedPaymentsReceived, 1500);
  assert.equal(summary.totalOutstandingBalance, 500);
  assert.equal(summary.approvedExpenses, 250);
  assert.equal(summary.paidStaffPayouts, 600);
  assert.equal(summary.netCashPosition, 650);
});

test('sanitizeSmsPrivacyMessage redacts sensitive clinical terms', () => {
  const safe = sanitizeSmsPrivacyMessage('Your appointment for tomorrow at 09:00 is confirmed.');
  assert.equal(safe, 'Your appointment for tomorrow at 09:00 is confirmed.');

  const redacted = sanitizeSmsPrivacyMessage('Patient blood pressure is 160/95 and medication updated.');
  assert.match(redacted, /Please sign in to your account to view it/);
});
