export type NurseDocKey = 'code_of_conduct' | 'mou_undertaking' | 'individual_care_plan';

export interface NurseDocSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface NurseOfficialDocument {
  key: NurseDocKey;
  order: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  pdfUrl: string;
  pdfFileName: string;
  pageCount: number;
  checkboxLabel: string;
  sections: NurseDocSection[];
}

export const NURSE_OFFICIAL_DOCUMENTS: readonly NurseOfficialDocument[] = [
  {
    key: 'code_of_conduct',
    order: 1,
    shortTitle: 'Codes of Conduct',
    title: 'STAFF CODES OF CONDUCT, RULES AND REGULATIONS',
    subtitle: 'ELIS-McCORNIEL CONSULT — Nursing Department Standard',
    pdfUrl: '/assets/aistudio/STAFF_CODES_OF_CONDUCT__RULES_AND_REGULATIONS_9f4aab8f.pdf',
    pdfFileName: 'STAFF_CODES_OF_CONDUCT__RULES_AND_REGULATIONS.pdf',
    pageCount: 2,
    checkboxLabel:
      'I have read, understood, and agree to abide by the Staff Codes of Conduct, Rules and Regulations (including the 6-month minimum commitment).',
    sections: [
      {
        heading: '1. Professional Conduct & Boundaries',
        bullets: [
          'Minimum Commitment: To ensure continuity of care for our clients, all nurses and caregivers are expected to complete a minimum of six (6) months of service before requesting a contract termination.',
          'Neutrality: Staff must remain professional at all times and must not become involved in the personal or private issues of the client’s family.',
          'Punctuality: Staff must report to their assigned duty post at the exact scheduled time without any delay.',
          'Personal Visitors: Inviting relatives or friends to the client’s residence during a shift is strictly prohibited.',
          'Device Usage: Mobile phones should not be used in the presence of the client, except for emergency communication with the agency.',
        ],
      },
      {
        heading: '2. Communication & Meetings',
        paragraphs: [
          'In line with our commitment to quality and supervision, ELIS-McCORNIEL CONSULT will conduct online meetings with assigned nurses periodically. The purpose of these meetings is to discuss client progress, address challenges, provide training, and communicate agency policies. Nurses will receive meeting invitations at least 24 hours in advance. Attendance is required and forms part of performance evaluation.',
        ],
      },
      {
        heading: '3. Health & Readiness for Duty',
        bullets: [
          'Prior Health Disclosure: All staff must communicate any existing or recurring health issues to the Agency Management before accepting a job offer. Failure to disclose health conditions that affect job performance may lead to immediate termination.',
          'Reporting: Any challenges or medical concerns faced at the client’s residence must be reported to the agency as soon as possible.',
        ],
      },
      {
        heading: '4. Financial Policies & Non-Disclosure',
        bullets: [
          'Wage Confidentiality: Staff are strictly prohibited from discussing their wages, salaries, or any financial arrangements with the client or the client’s family.',
          'Salary Increments: Requests for pay increases or bonuses must be directed solely to the Agency Management. Staff must never request an increment or tip directly from a client.',
        ],
      },
      {
        heading: 'Payment Policy',
        bullets: [
          'Payment Method: Salaries are processed via Bank Transfer or Mobile Money (MOMO), with applicable transaction charges deducted.',
          'Payment Timing: Salaries are typically disbursed one day following the completion of the scheduled shift.',
        ],
      },
      {
        heading: '5. Post-Termination & Legal Liability',
        bullets: [
          'Non-Contact Policy: Upon the termination of a contract, the nurse/caregiver is strictly prohibited from contacting the client or their family members for any reason.',
          'Liability: Any staff member found to be engaging in private, unauthorized work with a former agency client will be held personally and legally responsible. The Agency will not be held liable for any incidents or damages occurring during unauthorized private engagements.',
        ],
      },
      {
        heading: '6. Operational Procedures',
        bullets: [
          'Shift Commitment: Once a staff member has reported for duty, a change of client or location cannot be requested until the end of that specific shift.',
          'Resignation & Notice: A minimum of one (1) week notice must be given to the agency before terminating a contract or ending a shift rotation. Failure to do so will attract a financial penalty.',
        ],
      },
      {
        heading: 'Staff Acknowledgment',
        paragraphs: [
          '"I have read, understood, and agreed to abide by the rules and regulations of Elis-McCorniel Consult. I confirm that I am physically fit to perform my duties and understand the 6-month commitment required."',
        ],
      },
    ],
  },
  {
    key: 'mou_undertaking',
    order: 2,
    shortTitle: 'MOU & Undertaking',
    title: 'MEMORANDUM OF UNDERSTANDING & PROFESSIONAL UNDERTAKING',
    subtitle: 'Between ELIS-McCORNIEL CONSULT (P.O. Box 1037, Adabraka, Shai Osudoku, Greater Accra) & The Assigned Nurse',
    pdfUrl: '/assets/aistudio/MEMORANDUM_OF_UNDERSTANDING___PROFESSIONAL_UNDERTAKING_c6ac30ff.pdf',
    pdfFileName: 'MEMORANDUM_OF_UNDERSTANDING___PROFESSIONAL_UNDERTAKING.pdf',
    pageCount: 3,
    checkboxLabel:
      'I have read, understood, and voluntarily agree to all terms in the Memorandum of Understanding & Professional Undertaking (including confidentiality, financial integrity, and the 36-month non-solicitation clause).',
    sections: [
      {
        heading: 'Preamble',
        paragraphs: [
          'Elis-McCorniel Consult is committed to excellence, integrity, and protection of both our Clients and our Professional Nurses. This Memorandum binds The Assigned Nurse to uphold the highest standards of confidentiality, ethics, and business policy while on assignment.',
        ],
      },
      {
        heading: 'Section 1.1 — Confidentiality & Non-Disclosure of Crucial Matters',
        paragraphs: [
          'The Assigned Nurse shall not discuss, disclose, or share any of the following with the Client, Family, Friends, or any Third Party:',
        ],
        bullets: [
          'a. Client’s medical condition, diagnosis, or prognosis beyond what The Agency authorizes.',
          'b. Family matters, financial status, disputes, or personal issues observed in the home.',
          'c. Internal Agency policies, staff details, other client information, or company operations.',
          'd. Any information that may compromise the dignity, privacy, or safety of the Client.',
          'Breach of this clause is a direct violation of patient privacy and Agency trust.',
        ],
      },
      {
        heading: 'Section 1.2 — Financial Integrity & No Monetary Discussions',
        paragraphs: ['The Assigned Nurse is strictly forbidden to:'],
        bullets: [
          'a. Discuss salaries, fees, charges, bonuses, or any monetary matters with the Client or Family.',
          'b. Request, receive, or negotiate for cash, gifts, loans, or "tips" directly from the Client/Family.',
          'c. Quote prices or make promises about cost of services.',
          'Payment Policy: All nurse payments shall be made EXCLUSIVELY by Elis-McCorniel Consult via Mobile Money or Bank Transfer to the assigned nurse’s registered account only. ALL financial matters are handled EXCLUSIVELY by Elis-McCorniel Consult Accounts Office.',
          'Any offer of money/gift must be declined politely and reported to Management within 12 hours.',
        ],
      },
      {
        heading: 'Section 1.3 — Non-Solicitation & Loyalty Clause',
        paragraphs: [
          'For the duration of this assignment and 36 months thereafter, the Assigned Nurse shall not directly or indirectly offer private services to the Client or Family. All extensions or additional care must be booked ONLY through The Agency. This protects the Agency’s reputation, investment, and the continuity of professional care.',
        ],
      },
      {
        heading: 'Section 1.4 — Adherence to Agency Policy & Professional Conduct',
        paragraphs: ['The Assigned Nurse agrees to:'],
        bullets: [
          'a. Follow the Care Plan issued by the Agency without deviation.',
          'b. Maintain uniform, punctuality, and respectful communication.',
          'c. Report all incidents, complaints, and changes in client condition immediately to the Supervisor.',
          'd. Represent Elis-McCorniel Consult with professionalism and excellence at all times.',
        ],
      },
      {
        heading: 'Section 2 — Consequences of Breach',
        paragraphs: ['Any violation of Sections 1.1, 1.2, or 1.3 shall be considered GROSS MISCONDUCT. The Agency reserves the right to:'],
        bullets: [
          '1. Immediate termination of assignment.',
          '2. Blacklisting from all future Elis-McCorniel Consult deployments.',
          '3. Legal action to recover damages for loss of business and breach of trust.',
        ],
      },
      {
        heading: 'Section 3 — Declaration',
        paragraphs: [
          'I confirm that I have read, understood, and voluntarily agree to abide by all terms in this Memorandum. I understand that I represent Elis-McCorniel Consult and my conduct directly affects the Agency’s name.',
        ],
      },
    ],
  },
  {
    key: 'individual_care_plan',
    order: 3,
    shortTitle: 'Individual Care Plan',
    title: 'HOME CARE SERVICE — INDIVIDUAL CARE PLAN',
    subtitle: 'Professional Home Nursing & Patient Support Standard',
    pdfUrl: '/assets/aistudio/HOME_CARE_SERVICE_-_INDIVIDUAL_CARE_PLAN_22b63ae5.pdf',
    pdfFileName: 'HOME_CARE_SERVICE_-_INDIVIDUAL_CARE_PLAN.pdf',
    pageCount: 3,
    checkboxLabel:
      'I confirm this Home Care Service Individual Care Plan standard has been read, explained, and will be strictly followed on every assignment.',
    sections: [
      {
        heading: 'Section A — Patient Details (Completed per Assignment)',
        paragraphs: [
          'For every assigned client, the Care Plan documents: Client Name, Age, Sex (M/F), Diagnosis, Attending Doctor, Phone, Home Address, Date of Admission, Care Plan Review Date, Assigned Nurse, NMC PIN, Emergency Contact, and Relationship.',
        ],
      },
      {
        heading: 'Section B — Goals of Care',
        bullets: [
          '1. Maintain patient safety and comfort at home.',
          '2. Promote healing and prevent complications.',
          '3. Assist with Activities of Daily Living (ADLs).',
          '4. Support family with education and updates.',
        ],
      },
      {
        heading: 'Section C — Standard Nursing Care Interventions',
        table: {
          headers: ['Need', 'Intervention', 'Frequency', 'Responsible', 'Notes'],
          rows: [
            ['Vital Signs', 'Check BP, Pulse, Temp, Resp, SpO2', 'Four (4) Hourly', 'Nurse', 'Report abnormal readings to Supervisor'],
            ['Personal Care', 'Bathing, Oral care, Perineal care, Grooming', 'Daily (Morning)', 'Nurse / Family', 'Maintain dignity & privacy'],
            ['Medication', 'Administer drugs as prescribed + Document', 'As per chart', 'Nurse', 'No discussion of drug cost with family'],
            ['Nutrition', 'Assist with meals, Monitor fluid intake', '3 times daily or more', 'Nurse / Family', 'Record intake/output'],
            ['Mobility', 'Positioning, Assisted walking, Exercises, Regular turning', '2 Hourly', 'Nurse', 'Prevent bedsores'],
            ['Wound Care', 'Dressing change, Observe for infection', 'As ordered', 'Nurse', 'Use aseptic technique'],
            ['Elimination', 'Assist to toilet, Catheter care, Monitor bowels', 'As needed', 'Nurse', 'Report constipation/retention'],
            ['Emotional Support', 'Conversation, Companionship, Reassurance', 'Daily', 'Nurse', 'Report concerns to Agency'],
            ['Safety', 'Fall prevention, Clear hazards, Hand hygiene', 'Ongoing', 'Nurse / Family', 'Use PPE always'],
          ],
        },
      },
      {
        heading: 'Section D — Documentation & Reporting',
        bullets: [
          '1. Daily Nurse Report: Vitals, meds given, activities done, patient condition.',
          '2. Incident Report: Any fall, reaction, or change reported within 1 hour to Supervisor.',
          '3. Weekly Review: Supervisor visit/call to review care plan.',
        ],
      },
      {
        heading: 'Declaration & Acceptance',
        paragraphs: [
          'We confirm this care plan has been explained and will be followed. Property of ELIS-MCCORNIEL CONSULT — Confidential.',
        ],
      },
    ],
  },
] as const;

export const NURSING_DEPARTMENT_STEP2_DOCS: readonly NurseOfficialDocument[] =
  NURSE_OFFICIAL_DOCUMENTS.filter((doc) => doc.key !== 'individual_care_plan');

export const REGISTERED_NURSE_CARE_PLAN_DOC: NurseOfficialDocument =
  NURSE_OFFICIAL_DOCUMENTS.find((doc) => doc.key === 'individual_care_plan')!;

export const ALL_NURSE_DOC_KEYS: readonly NurseDocKey[] = [
  'code_of_conduct',
  'mou_undertaking',
  'individual_care_plan',
] as const;

export function isRegisteredNurseProfession(profession: string | null | undefined): boolean {
  return String(profession || '').trim().toLowerCase() === 'nurse';
}

export function getOnboardingDocsForProfession(
  profession: string | null | undefined
): readonly NurseOfficialDocument[] {
  return isRegisteredNurseProfession(profession)
    ? NURSE_OFFICIAL_DOCUMENTS
    : NURSING_DEPARTMENT_STEP2_DOCS;
}

export function formatProfessionLabel(profession: string | null | undefined): string {
  switch (String(profession || '').trim().toLowerCase()) {
    case 'nurse':
      return 'Registered Nurse';
    case 'doctor':
      return 'Medical Doctor';
    case 'physiotherapist':
      return 'Physiotherapist';
    case 'dietician':
      return 'Clinical Dietician';
    default:
      return 'Healthcare Professional';
  }
}

export interface NurseComplianceMeta {
  status?: 'awaiting_signoff' | 'signed';
  packet_type?: 'nursing_packet' | 'collaborating_mou';
  packet_reference?: string | null;
  token_hash?: string | null;
  token_expires_at?: string | null;
  acknowledged_docs?: {
    code_of_conduct?: boolean;
    mou_undertaking?: boolean;
    individual_care_plan?: boolean;
    collaborating_mou?: boolean;
  };
  collaborating_mou?: {
    effective_date: string;
    professional_full_name: string;
    professional_category: string;
    professional_registration_number: string;
    professional_registration_body: string;
    professional_signature_date: string;
    company_signatory_name: string;
    company_signatory_position: string;
    company_signature_date: string;
    witness_full_name: string | null;
    witness_address_contact: string | null;
    witness_signature_name: string | null;
    witness_date: string | null;
    declaration_accepted: boolean;
    finger_label: string;
    fingerprint_digest: string;
    fingerprint_data_url: string;
    thumbprint_metrics: {
      verificationMethod?: string;
      shapeVerified?: boolean;
      contactWidthPx?: number;
      contactHeightPx?: number;
      avgPressure?: number;
      holdDurationMs?: number;
      stabilityScore?: number;
      pointerType?: string;
      deviceBiometricConfirmed?: boolean;
    } | null;
    signed_at: string;
  } | null;
  full_name_confirmed?: string | null;
  nmc_pin?: string | null;
  ghana_card_number?: string | null;
  finger_label?: string | null;
  fingerprint_digest?: string | null;
  fingerprint_data_url?: string | null;
  thumbprint_metrics?: {
    verificationMethod?: string;
    shapeVerified?: boolean;
    contactWidthPx?: number;
    contactHeightPx?: number;
    avgPressure?: number;
    holdDurationMs?: number;
    stabilityScore?: number;
    pointerType?: string;
    deviceBiometricConfirmed?: boolean;
  } | null;
  signed_at?: string | null;
  admin_sms_sent_at?: string | null;
  approval_sms_sent_at?: string | null;
}

export function buildAdminNurseSubmittedSmsMessage(params: {
  applicantName: string;
  applicationReference: string;
  phone: string;
  packetReference: string;
  profession?: string;
  adminLink?: string;
}): string {
  const isNurse = isRegisteredNurseProfession(params.profession ?? 'nurse');
  const roleLabel = formatProfessionLabel(params.profession ?? 'nurse').toUpperCase();
  const docsText = isNurse
    ? 'Codes of Conduct, MOU & Registered Nurse Care Plan'
    : 'Staff Codes of Conduct & MOU';
  const linkSuffix = params.adminLink ? `\nReview here: ${params.adminLink}` : '';
  return `ELIS-McCORNIEL CONSULT LTD: New ${roleLabel} recruitment (${params.applicationReference}) submitted by ${params.applicantName} (${params.phone}). ${docsText} signed with thumbprint (${params.packetReference}). Please open the Admin Portal to review and confirm.${linkSuffix}`;
}

export function buildNurseApprovedNoPortalSmsMessage(params: {
  applicantName: string;
  applicationReference: string;
  portalLink?: string;
}): string {
  const firstName = params.applicantName.trim().split(/\s+/)[0] || 'Nurse';
  const linkSuffix = params.portalLink ? `\nCareers portal: ${params.portalLink}` : '';
  return `ELIS-McCORNIEL CONSULT LTD: Congratulations ${firstName}, your nursing recruitment application (${params.applicationReference}) has been approved. Our management team will contact you with next steps and deployment details.${linkSuffix}`;
}

export function areAllNurseDocsAcknowledged(
  acked: {
    code_of_conduct?: boolean;
    mou_undertaking?: boolean;
    individual_care_plan?: boolean;
  } | null | undefined,
  includeCarePlan = true
): boolean {
  if (!acked) return false;
  if (!acked.code_of_conduct || !acked.mou_undertaking) return false;
  return includeCarePlan ? Boolean(acked.individual_care_plan) : true;
}
