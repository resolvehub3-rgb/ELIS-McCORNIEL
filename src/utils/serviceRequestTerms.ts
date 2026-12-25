export type ShiftRequiredOption = 'live_in_24h' | 'live_out_12h';

export type WorkingDaysOption = 'monthly' | 'weekday' | 'weekend' | 'hospital_care';

export type HospitalCareShiftOption = 'day_night' | 'both';

export type PreferredGenderOption = 'male' | 'female' | 'both';

export type LiveInFeedingOption =
  | 'live_in_two_hot_meals'
  | 'live_in_food_items'
  | 'live_in_cash_60';

export type LiveOutFeedingOption =
  | 'live_out_one_hot_meal'
  | 'live_out_food_items'
  | 'live_out_cash_30';

export type FeedingArrangementOption = LiveInFeedingOption | LiveOutFeedingOption;

export interface ServiceRequestTermsSelection {
  shift_required: ShiftRequiredOption | '';
  working_days: WorkingDaysOption | '';
  hospital_care_shift: HospitalCareShiftOption | '';
  preferred_gender: PreferredGenderOption | '';
  feeding_arrangement: FeedingArrangementOption | '';
}

export interface ServiceRequestTermsRecord {
  version: 1;
  shift_required: ShiftRequiredOption;
  shift_required_label: string;
  working_days: WorkingDaysOption;
  working_days_label: string;
  hospital_care_shift: HospitalCareShiftOption | null;
  hospital_care_shift_label: string | null;
  preferred_gender: PreferredGenderOption;
  preferred_gender_label: string;
  feeding_arrangement: FeedingArrangementOption;
  feeding_arrangement_group: ShiftRequiredOption;
  feeding_arrangement_label: string;
  feeding_cash_allowance_ghs: number | null;
}

export const EMPTY_SERVICE_REQUEST_TERMS: ServiceRequestTermsSelection = {
  shift_required: '',
  working_days: '',
  hospital_care_shift: '',
  preferred_gender: '',
  feeding_arrangement: '',
};

export const SHIFT_REQUIRED_OPTIONS: ReadonlyArray<{
  value: ShiftRequiredOption;
  prefix: string;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'live_in_24h',
    prefix: 'a.',
    label: '24-hours live-in (care providers will live with client)',
    shortLabel: '24-hours live-in',
  },
  {
    value: 'live_out_12h',
    prefix: 'b.',
    label: '12-hours live-out (care providers do not live with client)',
    shortLabel: '12-hours live-out',
  },
] as const;

export const WORKING_DAYS_OPTIONS: ReadonlyArray<{
  value: WorkingDaysOption;
  prefix: string;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'monthly',
    prefix: 'a.',
    label: 'Monthly Shift: Mondays to Sundays (30, 31 days)',
    shortLabel: 'Monthly (30–31 days)',
  },
  {
    value: 'weekday',
    prefix: 'b.',
    label: 'Weekday Shift only: Mondays to Fridays (20, 22 days)',
    shortLabel: 'Weekday (20–22 days)',
  },
  {
    value: 'weekend',
    prefix: 'c.',
    label: 'Weekend Shift only: Saturdays & Sundays (12 days)',
    shortLabel: 'Weekend (12 days)',
  },
  {
    value: 'hospital_care',
    prefix: 'd.',
    label: 'Hospital care',
    shortLabel: 'Hospital care',
  },
] as const;

export const HOSPITAL_CARE_SHIFT_OPTIONS: ReadonlyArray<{
  value: HospitalCareShiftOption;
  label: string;
}> = [
  { value: 'day_night', label: 'Day/night' },
  { value: 'both', label: 'Both' },
] as const;

export const PREFERRED_GENDER_OPTIONS: ReadonlyArray<{
  value: PreferredGenderOption;
  label: string;
}> = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'both', label: 'Both' },
] as const;

export const LIVE_IN_FEEDING_OPTIONS: ReadonlyArray<{
  value: LiveInFeedingOption;
  group: 'live_in_24h';
  prefix: string;
  label: string;
  shortLabel: string;
  cashAllowanceGhs: number | null;
}> = [
  {
    value: 'live_in_two_hot_meals',
    group: 'live_in_24h',
    prefix: 'a.',
    label: 'Family may provide Two Hot Meals + light breakfast',
    shortLabel: 'Two Hot Meals + light breakfast',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_in_food_items',
    group: 'live_in_24h',
    prefix: 'b.',
    label: 'Family can provide food items to the nurse to prepare his/her own food',
    shortLabel: 'Food items provided (self-prepared)',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_in_cash_60',
    group: 'live_in_24h',
    prefix: 'c.',
    label:
      'Family can provide feeding cash allowance of GH₵60.00 per day for nurse to arrange his/her food',
    shortLabel: 'GH₵60.00/day feeding allowance',
    cashAllowanceGhs: 60,
  },
] as const;

export const LIVE_OUT_FEEDING_OPTIONS: ReadonlyArray<{
  value: LiveOutFeedingOption;
  group: 'live_out_12h';
  prefix: string;
  label: string;
  shortLabel: string;
  cashAllowanceGhs: number | null;
}> = [
  {
    value: 'live_out_one_hot_meal',
    group: 'live_out_12h',
    prefix: 'a.',
    label: 'Family may provide one Hot Meal per day',
    shortLabel: 'One Hot Meal per day',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_out_food_items',
    group: 'live_out_12h',
    prefix: 'b.',
    label: 'Family can provide food items to the nurse to prepare his/her own food',
    shortLabel: 'Food items provided (self-prepared)',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_out_cash_30',
    group: 'live_out_12h',
    prefix: 'c.',
    label:
      'Family can provide feeding cash allowance of GH₵30.00 per day for nurse to arrange his/her food',
    shortLabel: 'GH₵30.00/day feeding allowance',
    cashAllowanceGhs: 30,
  },
] as const;

const ALL_FEEDING_OPTIONS = [...LIVE_IN_FEEDING_OPTIONS, ...LIVE_OUT_FEEDING_OPTIONS] as const;

const TERMS_EMBED_START = '<!--EMC_TERMS_JSON:';
const TERMS_EMBED_END = ':END_EMC_TERMS-->';

export const HOME_NURSING_SERVICE_NAME = 'Home Nursing Care';

export function serviceRequiresTermsAndConditions(
  service: string | null | undefined
): boolean {
  return typeof service === 'string' && service.trim().toLowerCase() === HOME_NURSING_SERVICE_NAME.toLowerCase();
}

export interface FamilyPortalActivationSmsInput {
  requesterName: string;
  requestReference: string;
  activationLink: string;
  validDays?: number;
}

export function buildFamilyPortalActivationSmsMessage(
  input: FamilyPortalActivationSmsInput
): string {
  const cleanName = (input.requesterName || '').trim().replace(/\s+/g, ' ');
  const firstName = cleanName ? cleanName.split(' ')[0] : '';
  const greeting = firstName ? `Dear ${firstName},` : 'Hello,';
  const ref = (input.requestReference || '').trim() || 'your care request';
  const days =
    typeof input.validDays === 'number' && Number.isFinite(input.validDays) && input.validDays > 0
      ? Math.round(input.validDays)
      : 7;
  const link = input.activationLink.trim();

  return `${greeting} your request (${ref}) with ELIS-McCORNIEL CONSULT LTD has been approved. Activate your account now to set your password and access your portal in real time (link valid ${days} days): ${link}`;
}

export function isShiftRequired(value: unknown): value is ShiftRequiredOption {
  return value === 'live_in_24h' || value === 'live_out_12h';
}

export function isWorkingDays(value: unknown): value is WorkingDaysOption {
  return value === 'monthly' || value === 'weekday' || value === 'weekend' || value === 'hospital_care';
}

export function isHospitalCareShift(value: unknown): value is HospitalCareShiftOption {
  return value === 'day_night' || value === 'both';
}

export function isPreferredGender(value: unknown): value is PreferredGenderOption {
  return value === 'male' || value === 'female' || value === 'both';
}

export function getFeedingOptionMeta(value: unknown) {
  return ALL_FEEDING_OPTIONS.find((opt) => opt.value === value) || null;
}

export function getMissingTermsSections(selection: Partial<ServiceRequestTermsSelection>): string[] {
  const missing: string[] = [];
  if (!isShiftRequired(selection.shift_required)) {
    missing.push('A. Shift Required');
  }
  if (!isWorkingDays(selection.working_days)) {
    missing.push('B. Working Days');
  } else if (
    selection.working_days === 'hospital_care' &&
    !isHospitalCareShift(selection.hospital_care_shift)
  ) {
    missing.push('B. Hospital Care Shift (Day/night or Both)');
  }
  if (!isPreferredGender(selection.preferred_gender)) {
    missing.push('C. Preferred Gender of Care Providers');
  }
  const feedingMeta = getFeedingOptionMeta(selection.feeding_arrangement);
  if (!feedingMeta) {
    missing.push('D. Nurse/Caregiver Feeding Arrangement');
  } else if (isShiftRequired(selection.shift_required) && feedingMeta.group !== selection.shift_required) {
    missing.push('D. Nurse/Caregiver Feeding Arrangement (matching selected shift)');
  }
  return missing;
}

export function validateServiceRequestTerms(
  input: unknown
): { ok: true; record: ServiceRequestTermsRecord } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return {
      ok: false,
      error: 'Please complete Sections A–D under Terms & Conditions before submitting.',
    };
  }

  const raw = input as Record<string, unknown>;
  const shiftVal = raw.shift_required;
  const workingVal = raw.working_days;
  const hospitalVal = raw.hospital_care_shift;
  const genderVal = raw.preferred_gender;
  const feedingVal = raw.feeding_arrangement;

  if (!isShiftRequired(shiftVal)) {
    return { ok: false, error: 'Please tick a preferred option under A. Shift Required.' };
  }

  const shiftMeta = SHIFT_REQUIRED_OPTIONS.find((o) => o.value === shiftVal)!;

  if (!isWorkingDays(workingVal)) {
    return { ok: false, error: 'Please tick a preferred option under B. Working Days.' };
  }

  const workingMeta = WORKING_DAYS_OPTIONS.find((o) => o.value === workingVal)!;

  let resolvedHospitalShift: HospitalCareShiftOption | null = null;
  let resolvedHospitalLabel: string | null = null;
  if (workingVal === 'hospital_care') {
    if (!isHospitalCareShift(hospitalVal)) {
      return {
        ok: false,
        error: 'Please tick either Day/night or Both under B.d. Hospital care.',
      };
    }
    resolvedHospitalShift = hospitalVal;
    resolvedHospitalLabel =
      HOSPITAL_CARE_SHIFT_OPTIONS.find((o) => o.value === hospitalVal)!.label;
  }

  if (!isPreferredGender(genderVal)) {
    return {
      ok: false,
      error: 'Please tick a preferred gender under C. Preferred Gender of Care Providers.',
    };
  }

  const genderMeta = PREFERRED_GENDER_OPTIONS.find((o) => o.value === genderVal)!;

  const feedingMeta = getFeedingOptionMeta(feedingVal);
  if (!feedingMeta) {
    return {
      ok: false,
      error: 'Please tick a feeding option under D. Nurse/Caregiver Feeding Arrangement.',
    };
  }

  if (feedingMeta.group !== shiftVal) {
    const groupName = shiftVal === 'live_in_24h' ? 'Live-in 24hours shift' : 'Live-out 12hours shift';
    return {
      ok: false,
      error: `Please select a feeding arrangement matching your ${groupName} selection in Section A.`,
    };
  }

  return {
    ok: true,
    record: {
      version: 1,
      shift_required: shiftVal,
      shift_required_label: shiftMeta.label,
      working_days: workingVal,
      working_days_label: workingMeta.label,
      hospital_care_shift: resolvedHospitalShift,
      hospital_care_shift_label: resolvedHospitalLabel,
      preferred_gender: genderVal,
      preferred_gender_label: genderMeta.label,
      feeding_arrangement: feedingMeta.value,
      feeding_arrangement_group: feedingMeta.group,
      feeding_arrangement_label: feedingMeta.label,
      feeding_cash_allowance_ghs: feedingMeta.cashAllowanceGhs,
    },
  };
}

export function formatTermsInlineSummary(
  terms: ServiceRequestTermsRecord | Partial<ServiceRequestTermsSelection> | null | undefined
): string {
  if (!terms) return '';
  const parts: string[] = [];

  if (isShiftRequired(terms.shift_required)) {
    const shift = SHIFT_REQUIRED_OPTIONS.find((o) => o.value === terms.shift_required);
    if (shift) parts.push(shift.shortLabel);
  }

  if (isWorkingDays(terms.working_days)) {
    const wd = WORKING_DAYS_OPTIONS.find((o) => o.value === terms.working_days);
    if (wd) {
      if (terms.working_days === 'hospital_care' && isHospitalCareShift(terms.hospital_care_shift)) {
        const hs = HOSPITAL_CARE_SHIFT_OPTIONS.find((o) => o.value === terms.hospital_care_shift);
        parts.push(`Hospital care (${hs ? hs.label : terms.hospital_care_shift})`);
      } else {
        parts.push(wd.shortLabel);
      }
    }
  }

  if (isPreferredGender(terms.preferred_gender)) {
    const g = PREFERRED_GENDER_OPTIONS.find((o) => o.value === terms.preferred_gender);
    if (g) parts.push(`Gender: ${g.label}`);
  }

  const feeding = getFeedingOptionMeta(terms.feeding_arrangement);
  if (feeding) {
    parts.push(feeding.shortLabel);
  }

  return parts.join(' · ');
}

export function buildTermsPlainTextBlock(terms: ServiceRequestTermsRecord): string {
  const workingLine =
    terms.working_days === 'hospital_care' && terms.hospital_care_shift_label
      ? `${terms.working_days_label} — ${terms.hospital_care_shift_label}`
      : terms.working_days_label;
  const shiftGroupLabel =
    terms.feeding_arrangement_group === 'live_in_24h'
      ? 'Live-in 24hours shift'
      : 'Live-out 12hours shift';

  return [
    'TERMS & CONDITIONS',
    `A. Shift Required: ${terms.shift_required_label}`,
    `B. Working Days: ${workingLine}`,
    `C. Preferred Gender: ${terms.preferred_gender_label}`,
    `D. Feeding Arrangement (${shiftGroupLabel}): ${terms.feeding_arrangement_label}`,
  ].join('\n');
}

export function embedTermsInNotesFallback(
  userNotes: string | null | undefined,
  terms: ServiceRequestTermsRecord
): string {
  const cleanUserNotes = stripEmbeddedTermsFromNotes(userNotes);
  const embedded = `${TERMS_EMBED_START}${JSON.stringify(terms)}${TERMS_EMBED_END}`;
  return cleanUserNotes ? `${cleanUserNotes}\n\n${embedded}` : embedded;
}

export function stripEmbeddedTermsFromNotes(notes: string | null | undefined): string {
  if (typeof notes !== 'string') return '';
  const startIdx = notes.indexOf(TERMS_EMBED_START);
  if (startIdx === -1) return notes.trim();
  const endIdx = notes.indexOf(TERMS_EMBED_END, startIdx);
  if (endIdx === -1) return notes.trim();
  const before = notes.slice(0, startIdx).trim();
  const after = notes.slice(endIdx + TERMS_EMBED_END.length).trim();
  return [before, after].filter(Boolean).join('\n\n');
}

export function extractServiceRequestTerms(source: {
  terms_and_conditions?: unknown;
  additional_notes?: string | null;
}): ServiceRequestTermsRecord | null {
  if (source.terms_and_conditions && typeof source.terms_and_conditions === 'object') {
    const validated = validateServiceRequestTerms(source.terms_and_conditions);
    if (validated.ok) return validated.record;
  }

  if (typeof source.additional_notes === 'string') {
    const startIdx = source.additional_notes.indexOf(TERMS_EMBED_START);
    if (startIdx !== -1) {
      const endIdx = source.additional_notes.indexOf(TERMS_EMBED_END, startIdx);
      if (endIdx !== -1) {
        const jsonText = source.additional_notes.slice(
          startIdx + TERMS_EMBED_START.length,
          endIdx
        );
        try {
          const parsed = JSON.parse(jsonText);
          const validated = validateServiceRequestTerms(parsed);
          if (validated.ok) return validated.record;
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

export function mapTermsToArrangementType(
  terms: ServiceRequestTermsRecord | null
):
  | 'live_in_24h'
  | 'shift_12h'
  | 'monthly_care'
  | 'weekday_care'
  | 'weekend_care'
  | 'hospital_care'
  | 'combined_day_night'
  | 'recurring_nursing' {
  if (!terms) return 'recurring_nursing';
  if (terms.working_days === 'hospital_care') {
    return terms.hospital_care_shift === 'both' ? 'combined_day_night' : 'hospital_care';
  }
  if (terms.shift_required === 'live_in_24h') return 'live_in_24h';
  if (terms.working_days === 'weekend') return 'weekend_care';
  if (terms.working_days === 'weekday') return 'weekday_care';
  if (terms.working_days === 'monthly') return 'monthly_care';
  return 'shift_12h';
}

export const GENERAL_REQUEST_SERVICES = [
  'Home Nursing Care',
  'Medical Doctor Consultation',
  'Physiotherapy & Rehabilitation',
  'Dietician & Nutrition Services',
  'Hospital Care (Day / Night)',
  'Day & Night Rotational Care',
  '24-Hour Live-In Care',
  'Recurring Home Healthcare',
] as const;

export function resolveGeneralServiceFromSelection(
  raw: string | null | undefined
): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^\d+\.\s*/, '');
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  const exact = GENERAL_REQUEST_SERVICES.find((srv) => srv.toLowerCase() === lower);
  if (exact) return exact;

  if (lower === 'home-nursing' || lower.includes('home nursing') || lower.includes('nursing care')) {
    return 'Home Nursing Care';
  }
  if (lower === 'doctor-consultations' || lower.includes('doctor') || lower.includes('physician')) {
    return 'Medical Doctor Consultation';
  }
  if (lower === 'physiotherapy' || lower.includes('physio')) {
    return 'Physiotherapy & Rehabilitation';
  }
  if (
    lower === 'dietician-services' ||
    lower.includes('dietician') ||
    lower.includes('dietitian') ||
    lower.includes('nutrition')
  ) {
    return 'Dietician & Nutrition Services';
  }
  if (lower === 'hospital-care' || lower.includes('hospital care')) {
    return 'Hospital Care (Day / Night)';
  }
  if (lower === 'day-night-24h' || lower.includes('live-in') || lower.includes('live in')) {
    return '24-Hour Live-In Care';
  }
  if (lower.includes('rotational')) {
    return 'Day & Night Rotational Care';
  }
  if (lower.includes('recurring')) {
    return 'Recurring Home Healthcare';
  }

  return cleaned;
}

