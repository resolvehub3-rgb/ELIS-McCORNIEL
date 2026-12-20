import type { ServiceRequestTermsRecord } from './serviceRequestTerms';

export type TitleOption = 'Mr.' | 'Mrs.' | 'Miss' | 'Other';
export type MaritalStatusOption = 'Single' | 'Married' | 'Widowed' | 'Divorced';

export type MouShiftOption = 'live_in_24h' | 'live_out_12h';
export type MouWorkingDaysOption = 'monthly' | 'weekday' | 'weekend' | 'hospital_care';
export type MouHospitalShiftOption = 'day_night' | 'both';
export type MouPreferredGenderOption = 'male' | 'female' | 'both';

export type MouFeedingOption =
  | 'live_in_two_hot_meals'
  | 'live_in_food_items'
  | 'live_in_cash_80'
  | 'live_out_one_hot_meal'
  | 'live_out_food_items'
  | 'live_out_cash_40';

export const TITLE_OPTIONS: ReadonlyArray<TitleOption> = ['Mr.', 'Mrs.', 'Miss', 'Other'] as const;
export const MARITAL_STATUS_OPTIONS: ReadonlyArray<MaritalStatusOption> = [
  'Single',
  'Married',
  'Widowed',
  'Divorced',
] as const;

export const MOU_SHIFT_OPTIONS: ReadonlyArray<{
  value: MouShiftOption;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'live_in_24h',
    label: '24-hours live-in (care providers will live with the client).',
    shortLabel: '24-hours live-in',
  },
  {
    value: 'live_out_12h',
    label: '12-hours live-out (care providers do not live with the client).',
    shortLabel: '12-hours live-out',
  },
] as const;

export const MOU_WORKING_DAYS_OPTIONS: ReadonlyArray<{
  value: MouWorkingDaysOption;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'monthly',
    label: 'Monthly shift: Mondays to Sundays (30 or 31 days).',
    shortLabel: 'Monthly (30 or 31 days)',
  },
  {
    value: 'weekday',
    label: 'Weekday shift only: Mondays to Fridays (20 or 22 days).',
    shortLabel: 'Weekday (20 or 22 days)',
  },
  {
    value: 'weekend',
    label: 'Weekend shift only: Saturdays and Sundays (12 days).',
    shortLabel: 'Weekend (12 days)',
  },
  {
    value: 'hospital_care',
    label: 'Hospital care',
    shortLabel: 'Hospital care',
  },
] as const;

export const MOU_HOSPITAL_SHIFT_OPTIONS: ReadonlyArray<{
  value: MouHospitalShiftOption;
  label: string;
}> = [
  { value: 'day_night', label: 'Day/Night' },
  { value: 'both', label: 'Both' },
] as const;

export const MOU_GENDER_OPTIONS: ReadonlyArray<{
  value: MouPreferredGenderOption;
  label: string;
}> = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'both', label: 'Both' },
] as const;

export const MOU_FEEDING_LIVE_IN_OPTIONS: ReadonlyArray<{
  value: 'live_in_two_hot_meals' | 'live_in_food_items' | 'live_in_cash_80';
  group: 'live_in_24h';
  label: string;
  shortLabel: string;
  cashAllowanceGhs: number | null;
}> = [
  {
    value: 'live_in_two_hot_meals',
    group: 'live_in_24h',
    label: 'Family may provide two hot meals plus a light breakfast.',
    shortLabel: 'Two hot meals + light breakfast',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_in_food_items',
    group: 'live_in_24h',
    label: 'Family can provide food items for the nurse to prepare his/her own food.',
    shortLabel: 'Food items provided',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_in_cash_80',
    group: 'live_in_24h',
    label:
      'Family can provide a feeding cash allowance of GH₵80.00 per day for the nurse to arrange his/her food.',
    shortLabel: 'GH₵80.00/day feeding allowance',
    cashAllowanceGhs: 80,
  },
] as const;

export const MOU_FEEDING_LIVE_OUT_OPTIONS: ReadonlyArray<{
  value: 'live_out_one_hot_meal' | 'live_out_food_items' | 'live_out_cash_40';
  group: 'live_out_12h';
  label: string;
  shortLabel: string;
  cashAllowanceGhs: number | null;
}> = [
  {
    value: 'live_out_one_hot_meal',
    group: 'live_out_12h',
    label: 'Family may provide one hot meal per day.',
    shortLabel: 'One hot meal per day',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_out_food_items',
    group: 'live_out_12h',
    label: 'Family can provide food items for the nurse to prepare his/her own food.',
    shortLabel: 'Food items provided',
    cashAllowanceGhs: null,
  },
  {
    value: 'live_out_cash_40',
    group: 'live_out_12h',
    label:
      'Family can provide a feeding cash allowance of GH₵40.00 per day for the nurse to arrange his/her food.',
    shortLabel: 'GH₵40.00/day feeding allowance',
    cashAllowanceGhs: 40,
  },
] as const;

export const ALL_MOU_FEEDING_OPTIONS = [
  ...MOU_FEEDING_LIVE_IN_OPTIONS,
  ...MOU_FEEDING_LIVE_OUT_OPTIONS,
] as const;

export const MOU_CONCLUSION_CLAUSES: ReadonlyArray<string> = [
  'This agreement is subject to annual price review by both parties.',
  'This annual price review will be subject to the satisfaction of the service rendered.',
  'The client may terminate this agreement at any time by giving notice in writing or by verbal phone call to the CEO (0554530752 / 0205322728) at least one (1) month in advance. Failure to do so will attract 50% of the monthly bill.',
  'The agency, on the other hand, will replace nurses at most three (3) times at the request of the client to change his/her nurse. Anything beyond this will attract a transportation fee to bring the new nurse.',
  'Kindly note that you cannot engage the services of our caregivers/nurses privately. The monthly/fixed rate/change is subject to annual review by a 10% increment.',
  'This Memorandum of Understanding constitutes the entire understanding of the parties, and any change shall be in writing and signed by both parties or communicated by phone call to the CEO/Nurse Manager.',
] as const;

export interface ApplicantInfo {
  title: TitleOption | '';
  titleOther: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  relationship: string;
}

export interface ClientPersonInfo {
  title: TitleOption | '';
  titleOther: string;
  name: string;
  dateOfBirth: string;
  age: string;
  profession: string;
  maritalStatus: MaritalStatusOption | '';
  religion: string;
  languagesSpoken: string;
  phone: string;
  email: string;
  addressIfDifferent: string;
  healthCondition: string;
}

export interface SignatoryEntry {
  name: string;
  signature: string;
  date: string;
}

export interface MouTermsSelection {
  shift_required: MouShiftOption | '';
  working_days: MouWorkingDaysOption | '';
  hospital_care_shift: MouHospitalShiftOption | '';
  preferred_gender: MouPreferredGenderOption | '';
  feeding_arrangement: MouFeedingOption | '';
}

export interface ClientAgreementFormData {
  applicant1: ApplicantInfo;
  applicant2: ApplicantInfo;
  client: ClientPersonInfo;
  contractDate: {
    day: string;
    month: string;
    year: string;
  };
  terms: MouTermsSelection;
  conclusionAccepted: boolean;
  signatories: {
    applicant1: SignatoryEntry;
    applicant2: SignatoryEntry;
    representative: SignatoryEntry;
    witness: SignatoryEntry;
  };
}

export interface ThumbprintMetrics {
  verificationMethod: 'touch_pad' | 'webauthn_and_touch_pad';
  shapeVerified: boolean;
  contactWidthPx: number;
  contactHeightPx: number;
  avgPressure: number;
  holdDurationMs: number;
  stabilityScore: number;
  pointerType: string;
  deviceBiometricConfirmed?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getTodayContractDate() {
  const now = new Date();
  return {
    day: String(now.getDate()),
    month: MONTH_NAMES[now.getMonth()] || 'January',
    year: String(now.getFullYear()),
  };
}

export function calculateAgeFromDob(dobIso: string): string {
  if (!dobIso) return '';
  const birth = new Date(`${dobIso}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  if (age < 0 || age > 130) return '';
  return String(age);
}

export function formatTitleDisplay(title: TitleOption | '', titleOther?: string): string {
  if (!title) return '';
  if (title === 'Other') return titleOther?.trim() || 'Other';
  return title;
}

export function getMouFeedingMeta(value: unknown) {
  return ALL_MOU_FEEDING_OPTIONS.find((opt) => opt.value === value) || null;
}

export function mapRequestTermsToMouTerms(
  terms: ServiceRequestTermsRecord | Partial<Record<string, unknown>> | null | undefined
): MouTermsSelection {
  if (!terms || typeof terms !== 'object') {
    return {
      shift_required: '',
      working_days: '',
      hospital_care_shift: '',
      preferred_gender: '',
      feeding_arrangement: '',
    };
  }

  const shift =
    terms.shift_required === 'live_in_24h' || terms.shift_required === 'live_out_12h'
      ? terms.shift_required
      : '';
  const workingDays =
    terms.working_days === 'monthly' ||
    terms.working_days === 'weekday' ||
    terms.working_days === 'weekend' ||
    terms.working_days === 'hospital_care'
      ? terms.working_days
      : '';
  const hospitalShift =
    terms.hospital_care_shift === 'day_night' || terms.hospital_care_shift === 'both'
      ? terms.hospital_care_shift
      : '';
  const gender =
    terms.preferred_gender === 'male' ||
    terms.preferred_gender === 'female' ||
    terms.preferred_gender === 'both'
      ? terms.preferred_gender
      : '';

  const rawFeeding = String(terms.feeding_arrangement || '');
  let feeding: MouFeedingOption | '' = '';
  if (rawFeeding === 'live_in_cash_60' || rawFeeding === 'live_in_cash_80') {
    feeding = 'live_in_cash_80';
  } else if (rawFeeding === 'live_out_cash_30' || rawFeeding === 'live_out_cash_40') {
    feeding = 'live_out_cash_40';
  } else if (ALL_MOU_FEEDING_OPTIONS.some((o) => o.value === rawFeeding)) {
    feeding = rawFeeding as MouFeedingOption;
  }

  return {
    shift_required: shift,
    working_days: workingDays,
    hospital_care_shift: hospitalShift,
    preferred_gender: gender,
    feeding_arrangement: feeding,
  };
}

export function buildEmptyAgreementData(): ClientAgreementFormData {
  const todayIso = getTodayIsoDate();
  return {
    applicant1: {
      title: '',
      titleOther: '',
      name: '',
      phone: '',
      email: '',
      address: '',
      relationship: '',
    },
    applicant2: {
      title: '',
      titleOther: '',
      name: '',
      phone: '',
      email: '',
      address: '',
      relationship: '',
    },
    client: {
      title: '',
      titleOther: '',
      name: '',
      dateOfBirth: '',
      age: '',
      profession: '',
      maritalStatus: '',
      religion: '',
      languagesSpoken: '',
      phone: '',
      email: '',
      addressIfDifferent: '',
      healthCondition: '',
    },
    contractDate: getTodayContractDate(),
    terms: {
      shift_required: '',
      working_days: '',
      hospital_care_shift: '',
      preferred_gender: '',
      feeding_arrangement: '',
    },
    conclusionAccepted: false,
    signatories: {
      applicant1: { name: '', signature: '', date: todayIso },
      applicant2: { name: '', signature: '', date: '' },
      representative: { name: 'Francis Elikem Kosi Mawusi', signature: '', date: todayIso },
      witness: { name: '', signature: '', date: todayIso },
    },
  };
}

export function buildInitialAgreementDataFromRequest(input: {
  requester_name?: string | null;
  requester_phone?: string | null;
  requester_email?: string | null;
  patient_name?: string | null;
  patient_location?: string | null;
  general_care_requirements?: string | null;
  terms?: ServiceRequestTermsRecord | Partial<Record<string, unknown>> | null;
  manager_name?: string | null;
}): ClientAgreementFormData {
  const base = buildEmptyAgreementData();
  const reqName = (input.requester_name || '').trim();
  const patientName = (input.patient_name || '').trim();
  const location = (input.patient_location || '').trim();

  base.applicant1.name = reqName;
  base.applicant1.phone = (input.requester_phone || '').trim();
  base.applicant1.email = (input.requester_email || '').trim();
  base.applicant1.address = location;

  base.client.name = patientName;
  base.client.addressIfDifferent = '';
  base.client.healthCondition = (input.general_care_requirements || '').trim();

  base.terms = mapRequestTermsToMouTerms(input.terms);
  base.signatories.applicant1.name = reqName;
  base.signatories.representative.name =
    input.manager_name?.trim() || 'Francis Elikem Kosi Mawusi';

  return base;
}

export function validateAgreementSectionAB(
  data: ClientAgreementFormData
): { ok: true } | { ok: false; error: string } {
  if (!data.applicant1.name.trim()) {
    return { ok: false, error: 'Please enter Applicant 1 full name.' };
  }
  if (!data.applicant1.phone.trim()) {
    return { ok: false, error: 'Please enter Applicant 1 telephone number.' };
  }
  if (!data.applicant1.address.trim()) {
    return { ok: false, error: 'Please enter Applicant 1 residential/digital address.' };
  }
  if (!data.applicant1.relationship.trim()) {
    return { ok: false, error: 'Please enter Applicant 1 relationship to client.' };
  }
  if (!data.client.name.trim()) {
    return { ok: false, error: 'Please enter the client (person to receive care) full name.' };
  }
  if (!data.client.healthCondition.trim()) {
    return { ok: false, error: 'Please briefly describe the health condition of the client.' };
  }
  return { ok: true };
}

export function validateAgreementMouSection(
  data: ClientAgreementFormData
): { ok: true } | { ok: false; error: string } {
  if (!data.terms.shift_required) {
    return { ok: false, error: 'Please tick a preferred option under A. Shift Required.' };
  }
  if (!data.terms.working_days) {
    return { ok: false, error: 'Please tick a preferred option under B. Working Days.' };
  }
  if (data.terms.working_days === 'hospital_care' && !data.terms.hospital_care_shift) {
    return { ok: false, error: 'Please tick Day/Night or Both under Hospital care.' };
  }
  if (!data.terms.preferred_gender) {
    return { ok: false, error: 'Please tick a preferred gender under C. Preferred Gender.' };
  }
  const feedingMeta = getMouFeedingMeta(data.terms.feeding_arrangement);
  if (!feedingMeta) {
    return {
      ok: false,
      error: 'Please tick a feeding option under D. Nurse/Caregiver Feeding Arrangement.',
    };
  }
  if (feedingMeta.group !== data.terms.shift_required) {
    return {
      ok: false,
      error: 'Please choose a feeding option matching your selected shift in Section A.',
    };
  }
  if (!data.conclusionAccepted) {
    return {
      ok: false,
      error: 'Please confirm that you have read and agree to the Memorandum of Understanding terms.',
    };
  }
  return { ok: true };
}

export function validateClientAgreementComplete(
  data: ClientAgreementFormData
): { ok: true } | { ok: false; error: string } {
  const abCheck = validateAgreementSectionAB(data);
  if (!abCheck.ok) return abCheck;

  const mouCheck = validateAgreementMouSection(data);
  if (!mouCheck.ok) return mouCheck;

  if (!data.signatories.applicant1.name.trim()) {
    return { ok: false, error: 'Please enter the Applicant 1 signatory name.' };
  }
  if (!data.signatories.applicant1.signature.trim()) {
    return { ok: false, error: 'Please enter your signature text under Applicant 1.' };
  }
  if (!data.signatories.witness.name.trim()) {
    return { ok: false, error: 'Please enter the Witness / Name of Nurse.' };
  }
  return { ok: true };
}

export function formatMouTermsSummary(terms: MouTermsSelection) {
  const shift = MOU_SHIFT_OPTIONS.find((o) => o.value === terms.shift_required);
  const working = MOU_WORKING_DAYS_OPTIONS.find((o) => o.value === terms.working_days);
  const hospital = MOU_HOSPITAL_SHIFT_OPTIONS.find((o) => o.value === terms.hospital_care_shift);
  const gender = MOU_GENDER_OPTIONS.find((o) => o.value === terms.preferred_gender);
  const feeding = getMouFeedingMeta(terms.feeding_arrangement);

  const workingLabel =
    working?.value === 'hospital_care' && hospital
      ? `Hospital care (${hospital.label})`
      : working?.shortLabel || '—';

  return {
    shiftLabel: shift?.shortLabel || '—',
    workingLabel,
    genderLabel: gender?.label || '—',
    feedingLabel: feeding?.shortLabel || '—',
  };
}

export function buildAgreementWhatsAppMessage(params: {
  agreementReference: string;
  data: ClientAgreementFormData;
  fingerLabel: string;
  fingerprintDigest: string;
  signedAtDisplay: string;
  companyName?: string;
}): string {
  const company = params.companyName?.trim() || 'ELIS-McCORNIEL CONSULT LTD';
  const summary = formatMouTermsSummary(params.data.terms);
  const digestShort = params.fingerprintDigest.slice(0, 16).toUpperCase();

  const lines = [
    `*${company} — SIGNED CLIENT REGISTRATION & MOU REPORT*`,
    `Reference: ${params.agreementReference}`,
    `Signed At: ${params.signedAtDisplay}`,
    '',
    `*Applicant 1:* ${formatTitleDisplay(params.data.applicant1.title, params.data.applicant1.titleOther)} ${params.data.applicant1.name}`.trim(),
    `Phone: ${params.data.applicant1.phone} (${params.data.applicant1.relationship})`,
    `Address: ${params.data.applicant1.address}`,
    ...(params.data.applicant2.name.trim()
      ? [
          `*Applicant 2:* ${params.data.applicant2.name.trim()} (${params.data.applicant2.phone || 'N/A'})`,
        ]
      : []),
    '',
    `*Client (Patient):* ${formatTitleDisplay(params.data.client.title, params.data.client.titleOther)} ${params.data.client.name}`.trim(),
    `Health Condition: ${params.data.client.healthCondition}`,
    '',
    `*MOU Terms Selected:*`,
    `• Shift: ${summary.shiftLabel}`,
    `• Working Days: ${summary.workingLabel}`,
    `• Preferred Gender: ${summary.genderLabel}`,
    `• Feeding: ${summary.feedingLabel}`,
    '',
    `*Thumbprint Verification:* VERIFIED (${params.fingerLabel})`,
    `Digest: ${digestShort}`,
    `Applicant 1 Signatory: ${params.data.signatories.applicant1.name}`,
    `Witness / Nurse: ${params.data.signatories.witness.name}`,
    '',
    'I have completed registration, reviewed the Memorandum of Understanding, and verified my thumbprint inside the Family Portal.',
  ];

  return lines.join('\n').slice(0, 1000);
}
