import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFamilyPortalActivationSmsMessage,
  buildTermsPlainTextBlock,
  embedTermsInNotesFallback,
  extractServiceRequestTerms,
  formatTermsInlineSummary,
  getMissingTermsSections,
  mapTermsToArrangementType,
  resolveGeneralServiceFromSelection,
  serviceRequiresTermsAndConditions,
  stripEmbeddedTermsFromNotes,
  validateServiceRequestTerms,
} from './serviceRequestTerms';
import { sanitizeSmsPrivacyMessage } from './healthcare';

test('validateServiceRequestTerms accepts complete live-in 24-hour selection', () => {
  const result = validateServiceRequestTerms({
    shift_required: 'live_in_24h',
    working_days: 'monthly',
    hospital_care_shift: '',
    preferred_gender: 'female',
    feeding_arrangement: 'live_in_cash_60',
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.record.shift_required, 'live_in_24h');
    assert.equal(result.record.working_days, 'monthly');
    assert.equal(result.record.hospital_care_shift, null);
    assert.equal(result.record.preferred_gender, 'female');
    assert.equal(result.record.feeding_cash_allowance_ghs, 60);
    assert.match(result.record.feeding_arrangement_label, /GH₵60\.00/);
  }
});

test('validateServiceRequestTerms accepts live-out 12-hour hospital care with Both sub-option', () => {
  const result = validateServiceRequestTerms({
    shift_required: 'live_out_12h',
    working_days: 'hospital_care',
    hospital_care_shift: 'both',
    preferred_gender: 'both',
    feeding_arrangement: 'live_out_cash_30',
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.record.hospital_care_shift, 'both');
    assert.equal(result.record.hospital_care_shift_label, 'Both');
    assert.equal(result.record.feeding_cash_allowance_ghs, 30);
    assert.equal(mapTermsToArrangementType(result.record), 'combined_day_night');
  }
});

test('validateServiceRequestTerms rejects hospital care without Day/night or Both sub-option', () => {
  const result = validateServiceRequestTerms({
    shift_required: 'live_out_12h',
    working_days: 'hospital_care',
    hospital_care_shift: '',
    preferred_gender: 'male',
    feeding_arrangement: 'live_out_one_hot_meal',
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /Day\/night or Both/i);
  }
});

test('validateServiceRequestTerms rejects mismatched feeding group for shift type', () => {
  const liveInWithLiveOutFood = validateServiceRequestTerms({
    shift_required: 'live_in_24h',
    working_days: 'weekday',
    hospital_care_shift: '',
    preferred_gender: 'female',
    feeding_arrangement: 'live_out_cash_30',
  });
  assert.equal(liveInWithLiveOutFood.ok, false);

  const liveOutWithLiveInFood = validateServiceRequestTerms({
    shift_required: 'live_out_12h',
    working_days: 'weekend',
    hospital_care_shift: '',
    preferred_gender: 'male',
    feeding_arrangement: 'live_in_cash_60',
  });
  assert.equal(liveOutWithLiveInFood.ok, false);
});

test('getMissingTermsSections accurately reports remaining sections', () => {
  assert.deepEqual(getMissingTermsSections({}), [
    'A. Shift Required',
    'B. Working Days',
    'C. Preferred Gender of Care Providers',
    'D. Nurse/Caregiver Feeding Arrangement',
  ]);

  assert.deepEqual(
    getMissingTermsSections({
      shift_required: 'live_in_24h',
      working_days: 'hospital_care',
      hospital_care_shift: '',
      preferred_gender: 'both',
      feeding_arrangement: 'live_in_two_hot_meals',
    }),
    ['B. Hospital Care Shift (Day/night or Both)']
  );

  assert.deepEqual(
    getMissingTermsSections({
      shift_required: 'live_in_24h',
      working_days: 'monthly',
      hospital_care_shift: '',
      preferred_gender: 'both',
      feeding_arrangement: 'live_in_two_hot_meals',
    }),
    []
  );
});

test('fallback embedding in additional_notes round-trips cleanly and strips from display notes', () => {
  const validated = validateServiceRequestTerms({
    shift_required: 'live_out_12h',
    working_days: 'weekday',
    hospital_care_shift: '',
    preferred_gender: 'female',
    feeding_arrangement: 'live_out_food_items',
  });
  assert.equal(validated.ok, true);
  if (!validated.ok) return;

  const combined = embedTermsInNotesFallback('Prefer morning arrival by 7am.', validated.record);
  assert.equal(stripEmbeddedTermsFromNotes(combined), 'Prefer morning arrival by 7am.');

  const extracted = extractServiceRequestTerms({ additional_notes: combined });
  assert.deepEqual(extracted, validated.record);

  const summary = formatTermsInlineSummary(extracted);
  assert.match(summary, /12-hours live-out/);
  assert.match(summary, /Weekday/);
  assert.match(summary, /Female/);

  const textBlock = buildTermsPlainTextBlock(validated.record);
  assert.match(textBlock, /TERMS & CONDITIONS/);
  assert.match(textBlock, /A\. Shift Required:/);
  assert.match(textBlock, /B\. Working Days:/);
  assert.match(textBlock, /C\. Preferred Gender:/);
  assert.match(textBlock, /D\. Feeding Arrangement/);
});

test('extractServiceRequestTerms prefers terms_and_conditions column over fallback notes', () => {
  const primary = validateServiceRequestTerms({
    shift_required: 'live_in_24h',
    working_days: 'weekend',
    hospital_care_shift: '',
    preferred_gender: 'male',
    feeding_arrangement: 'live_in_cash_60',
  });
  const fallback = validateServiceRequestTerms({
    shift_required: 'live_out_12h',
    working_days: 'monthly',
    hospital_care_shift: '',
    preferred_gender: 'female',
    feeding_arrangement: 'live_out_cash_30',
  });
  assert.equal(primary.ok && fallback.ok, true);
  if (!primary.ok || !fallback.ok) return;

  const extracted = extractServiceRequestTerms({
    terms_and_conditions: primary.record,
    additional_notes: embedTermsInNotesFallback('Note', fallback.record),
  });
  assert.deepEqual(extracted, primary.record);
});

test('serviceRequiresTermsAndConditions returns true only for Home Nursing Care', () => {
  assert.equal(serviceRequiresTermsAndConditions('Home Nursing Care'), true);
  assert.equal(serviceRequiresTermsAndConditions('  home nursing care  '), true);

  assert.equal(serviceRequiresTermsAndConditions('Medical Doctor Consultation'), false);
  assert.equal(serviceRequiresTermsAndConditions('Physiotherapy & Rehabilitation'), false);
  assert.equal(serviceRequiresTermsAndConditions('Dietician & Nutrition Services'), false);
  assert.equal(serviceRequiresTermsAndConditions('Hospital Care (Day / Night)'), false);
  assert.equal(serviceRequiresTermsAndConditions('Day & Night Rotational Care'), false);
  assert.equal(serviceRequiresTermsAndConditions('24-Hour Live-In Care'), false);
  assert.equal(serviceRequiresTermsAndConditions('Recurring Home Healthcare'), false);
  assert.equal(serviceRequiresTermsAndConditions(''), false);
  assert.equal(serviceRequiresTermsAndConditions(null), false);
  assert.equal(serviceRequiresTermsAndConditions(undefined), false);
});

test('resolveGeneralServiceFromSelection maps Our Services titles and slugs to form options', () => {
  assert.equal(resolveGeneralServiceFromSelection('01. Home Nursing Care'), 'Home Nursing Care');
  assert.equal(resolveGeneralServiceFromSelection('home-nursing'), 'Home Nursing Care');
  assert.equal(
    resolveGeneralServiceFromSelection('02. Medical Doctor Consultations'),
    'Medical Doctor Consultation'
  );
  assert.equal(
    resolveGeneralServiceFromSelection('doctor-consultations'),
    'Medical Doctor Consultation'
  );
  assert.equal(
    resolveGeneralServiceFromSelection('03. Physiotherapy Services'),
    'Physiotherapy & Rehabilitation'
  );
  assert.equal(
    resolveGeneralServiceFromSelection('04. Dietician Services'),
    'Dietician & Nutrition Services'
  );
  assert.equal(
    resolveGeneralServiceFromSelection('05. Hospital Care Support'),
    'Hospital Care (Day / Night)'
  );
  assert.equal(
    resolveGeneralServiceFromSelection('06. Day, Night & 24-Hour Live-In Care'),
    '24-Hour Live-In Care'
  );
  assert.equal(resolveGeneralServiceFromSelection('Custom Wound Care'), 'Custom Wound Care');
  assert.equal(resolveGeneralServiceFromSelection(''), null);
  assert.equal(resolveGeneralServiceFromSelection(null), null);
});

test('buildFamilyPortalActivationSmsMessage formats a professional privacy-safe activation SMS', () => {
  const link = 'https://www.elismccornielconsultltd.com/family-activate?token=abc_123-XYZ';
  const msg = buildFamilyPortalActivationSmsMessage({
    requesterName: 'Kwame Mensah',
    requestReference: 'EMC-REQ-20261225-AB12',
    activationLink: link,
    validDays: 7,
  });

  assert.match(msg, /ELIS-McCORNIEL CONSULT LTD/);
  assert.match(msg, /^Dear Kwame,/);
  assert.match(msg, /EMC-REQ-20261225-AB12/);
  assert.match(msg, /approved/i);
  assert.match(msg, /set your password/i);
  assert.match(msg, /valid 7 days/i);
  assert.ok(msg.endsWith(link), 'SMS should end cleanly with the clickable activation link');
  assert.equal(sanitizeSmsPrivacyMessage(msg), msg);

  const fallbackGreeting = buildFamilyPortalActivationSmsMessage({
    requesterName: '   ',
    requestReference: 'EMC-REQ-99',
    activationLink: link,
  });
  assert.match(fallbackGreeting, /^Hello,/);
  assert.equal(sanitizeSmsPrivacyMessage(fallbackGreeting), fallbackGreeting);
});

