import { formatProfessionLabel, isRegisteredNurseProfession } from './nurseOnboardingDocs.js';
import type { ThumbprintMetrics } from './clientAgreement';

export interface MouClause {
  number: number;
  title: string;
  introParagraphs?: string[];
  numberedItems?: ReadonlyArray<{ id: string; text: string }>;
  letteredItems?: ReadonlyArray<{ letter: string; text: string }>;
  nestedLetteredItems?: {
    afterNumberedId: string;
    items: ReadonlyArray<{ letter: string; text: string }>;
  };
  closingParagraphs?: string[];
}

export const COLLABORATING_MOU_HEADER = {
  companyName: 'ELIS-McCORNIEL CONSULT LTD',
  title: 'MEMORANDUM OF UNDERSTANDING (MoU)',
  betweenLabel: 'BETWEEN',
  partyOne: 'ELIS-McCORNIEL CONSULT LTD',
  partyTwo: 'COLLABORATING HEALTHCARE PROFESSIONALS',
  categoriesLine: 'Medical Doctors | Physiotherapists | Clinical Dietitians',
  companySignatoryName: 'Francis Elikem Kosi Mawusi',
  companySignatoryPosition: 'Manager',
  tagline: 'Care with Dignity, Service with Excellence.',
  endMarker: 'END OF MEMORANDUM OF UNDERSTANDING',
} as const;

export const COLLABORATING_MOU_CLAUSES: ReadonlyArray<MouClause> = [
  {
    number: 1,
    title: 'INTRODUCTION',
    introParagraphs: [
      'This Memorandum of Understanding (MoU) establishes a professional framework for collaboration between Elis-McCorniel Consult Ltd (hereinafter referred to as "the Company") and independent healthcare professionals, including Medical Doctors, Physiotherapists and Clinical Dietitians (hereinafter referred to as "the Collaborating Professional").',
      'The purpose of this agreement is to promote professional cooperation, ethical healthcare practice, patient-centred service delivery, accountability and the provision of quality healthcare services.',
      'Both parties acknowledge the importance of mutual respect, professional independence, confidentiality and adherence to applicable laws and healthcare regulations in Ghana.',
    ],
  },
  {
    number: 2,
    title: 'PURPOSE AND OBJECTIVES',
    introParagraphs: ['The objectives of this MoU are to:'],
    letteredItems: [
      { letter: 'a.', text: 'Establish a professional working relationship between the Company and the Collaborating Professional.' },
      { letter: 'b.', text: 'Facilitate access to appropriate healthcare services for clients and patients.' },
      { letter: 'c.', text: 'Promote collaboration, referrals and coordinated healthcare delivery.' },
      { letter: 'd.', text: 'Maintain high standards of professionalism, integrity, discipline and accountability.' },
      { letter: 'e.', text: 'Protect the welfare, dignity, privacy and safety of patients and clients.' },
      { letter: 'f.', text: 'Establish clear expectations and responsibilities for both parties.' },
    ],
  },
  {
    number: 3,
    title: 'NATURE OF COLLABORATION',
    numberedItems: [
      {
        id: '3.1.',
        text: 'This MoU represents a framework for professional collaboration and does not automatically establish an employer-employee relationship, partnership, joint venture or agency relationship between the parties.',
      },
      {
        id: '3.2.',
        text: 'The Collaborating Professional shall retain independent professional judgment and clinical decision-making authority.',
      },
      {
        id: '3.3.',
        text: 'Nothing in this agreement shall be interpreted as granting Elis-McCorniel Consult Ltd the authority to regulate, license, discipline or independently control the professional practice of any healthcare practitioner.',
      },
      {
        id: '3.4.',
        text: 'Each professional shall operate strictly within their recognized qualifications, professional competence, authorised scope of practice and applicable regulatory requirements.',
      },
    ],
  },
  {
    number: 4,
    title: 'RESPONSIBILITIES OF THE COLLABORATING PROFESSIONAL',
    introParagraphs: ['The Collaborating Professional agrees to:'],
    letteredItems: [
      { letter: 'a.', text: 'Maintain valid professional registration, licences and other required credentials throughout the collaboration.' },
      { letter: 'b.', text: 'Provide services in accordance with applicable professional standards, ethical guidelines and Ghanaian laws.' },
      { letter: 'c.', text: 'Treat every patient with dignity, respect, fairness and confidentiality.' },
      { letter: 'd.', text: 'Exercise independent professional judgment in all clinical matters.' },
      { letter: 'e.', text: 'Obtain appropriate patient consent before undertaking consultations, assessments or treatment.' },
      { letter: 'f.', text: 'Maintain accurate and appropriate clinical records.' },
      { letter: 'g.', text: 'Communicate professionally with the Company, patients, families and other healthcare professionals.' },
      { letter: 'h.', text: 'Avoid negligence, misconduct, dishonesty, exploitation or any behaviour that may compromise patient safety.' },
      { letter: 'i.', text: 'Promptly disclose any circumstances that may affect their ability to provide agreed services.' },
      { letter: 'j.', text: 'Notify the Company of any relevant change in professional registration or licensing status.' },
    ],
  },
  {
    number: 5,
    title: 'RESPONSIBILITIES OF ELIS-McCORNIEL CONSULT LTD',
    introParagraphs: ['The Company agrees to:'],
    letteredItems: [
      { letter: 'a.', text: 'Facilitate professional collaboration and appropriate service coordination.' },
      { letter: 'b.', text: 'Treat all collaborating professionals with fairness, dignity and respect.' },
      { letter: 'c.', text: 'Communicate relevant service expectations and agreed terms clearly.' },
      { letter: 'd.', text: 'Protect confidential information entrusted to the Company.' },
      { letter: 'e.', text: 'Facilitate appropriate referrals and communication where mutually agreed.' },
      { letter: 'f.', text: 'Respect the clinical independence and professional judgment of each practitioner.' },
      { letter: 'g.', text: 'Provide reasonable administrative support within the scope of the agreed collaboration.' },
      { letter: 'h.', text: 'Address concerns and complaints professionally and fairly.' },
    ],
  },
  {
    number: 6,
    title: 'PROFESSIONAL CONDUCT AND ETHICAL STANDARDS',
    introParagraphs: ['Both parties shall uphold the following principles:'],
    letteredItems: [
      { letter: 'a.', text: 'Professional integrity and honesty.' },
      { letter: 'b.', text: 'Respect for patients, families, colleagues and other stakeholders.' },
      { letter: 'c.', text: 'Punctuality and reliability in agreed professional engagements.' },
      { letter: 'd.', text: 'Zero tolerance for harassment, discrimination, abuse or exploitation.' },
      { letter: 'e.', text: 'Responsible communication and appropriate professional boundaries.' },
      { letter: 'f.', text: 'Respect for patient autonomy and informed consent.' },
      { letter: 'g.', text: 'Commitment to patient safety and quality healthcare delivery.' },
      { letter: 'h.', text: 'Compliance with relevant professional codes of conduct and regulatory requirements.' },
    ],
  },
  {
    number: 7,
    title: 'PATIENT CONFIDENTIALITY AND DATA PROTECTION',
    numberedItems: [
      {
        id: '7.1.',
        text: 'All patient information, medical records, personal details and other confidential information obtained through the collaboration shall be protected.',
      },
      {
        id: '7.2.',
        text: 'Neither party shall disclose patient information to unauthorized persons without appropriate consent or lawful justification.',
      },
      {
        id: '7.3.',
        text: 'Both parties shall comply with applicable data protection and confidentiality requirements, including the Data Protection Act, 2012 (Act 843), where applicable.',
      },
      {
        id: '7.4.',
        text: 'Confidentiality obligations shall continue even after the termination of this MoU.',
      },
    ],
  },
  {
    number: 8,
    title: 'PROFESSIONAL INDEPENDENCE AND ACCOUNTABILITY',
    numberedItems: [
      {
        id: '8.1.',
        text: 'The Collaborating Professional shall remain individually accountable for their clinical decisions, professional conduct, treatment recommendations and services provided.',
      },
      {
        id: '8.2.',
        text: 'The Company shall not interfere with legitimate clinical decisions or attempt to override the professional judgment of a qualified practitioner.',
      },
      {
        id: '8.3.',
        text: 'Each party shall be responsible for addressing matters arising from its own acts, omissions, negligence or breach of applicable obligations, subject to the law.',
      },
      {
        id: '8.4.',
        text: 'The Collaborating Professional shall maintain appropriate professional indemnity insurance where required or appropriate to their practice.',
      },
    ],
  },
  {
    number: 9,
    title: 'FINANCIAL ARRANGEMENTS',
    numberedItems: [
      {
        id: '9.1.',
        text: 'Consultation fees, service charges, professional remuneration and any applicable administrative arrangements shall be agreed upon separately in writing before the commencement of each engagement.',
      },
      {
        id: '9.2.',
        text: 'Neither party shall introduce unauthorized charges or make financial representations on behalf of the other party without prior agreement.',
      },
      {
        id: '9.3.',
        text: 'All financial transactions shall be handled transparently and supported by appropriate documentation.',
      },
    ],
  },
  {
    number: 10,
    title: 'CONFLICT OF INTEREST AND PROFESSIONAL BOUNDARIES',
    introParagraphs: [
      'Both parties shall disclose any actual or potential conflict of interest that may affect the collaboration.',
      "The Collaborating Professional shall not misuse the Company's name, identity, resources, client information or business relationships for unauthorized purposes.",
      "Any use of the Company's name, logo or official communication platforms must receive appropriate authorisation.",
    ],
  },
  {
    number: 11,
    title: 'COMPLAINTS AND DISPUTE RESOLUTION',
    numberedItems: [
      {
        id: '11.1.',
        text: 'Any concern relating to the collaboration shall initially be communicated to the relevant party for discussion and resolution.',
      },
      {
        id: '11.2.',
        text: 'Both parties shall make reasonable efforts to resolve disagreements amicably and professionally.',
      },
      {
        id: '11.3.',
        text: 'Where a complaint concerns clinical negligence, professional misconduct or a matter falling under the authority of a statutory regulator, the matter may be referred to the appropriate professional or regulatory body.',
      },
      {
        id: '11.4.',
        text: 'Nothing in this MoU shall prevent either party from reporting suspected criminal conduct or fulfilling a legal reporting obligation to the appropriate authorities.',
      },
    ],
  },
  {
    number: 12,
    title: 'SUSPENSION AND TERMINATION',
    numberedItems: [
      {
        id: '12.1.',
        text: "Either party may terminate this MoU by giving fourteen (14) days' written notice to the other party, unless otherwise agreed.",
      },
      {
        id: '12.2.',
        text: 'The Company may immediately suspend a collaboration or terminate this MoU where there are reasonable grounds to believe that:',
      },
      {
        id: '12.3.',
        text: 'Where appropriate, the matter shall be referred to the relevant regulatory or law enforcement authority.',
      },
      {
        id: '12.4.',
        text: 'Termination shall not remove any outstanding financial obligations, confidentiality responsibilities or liabilities arising before termination.',
      },
    ],
    nestedLetteredItems: {
      afterNumberedId: '12.2.',
      items: [
        { letter: 'a.', text: 'There is a serious threat to patient safety.' },
        { letter: 'b.', text: 'The Collaborating Professional has provided false credentials or materially misrepresented their professional status.' },
        { letter: 'c.', text: 'The professionals registration or licence has expired, been suspended or revoked, where such registration or licence is required.' },
        { letter: 'd.', text: 'There has been serious misconduct, fraud, dishonesty or a material breach of this agreement.' },
        { letter: 'e.', text: 'The continued collaboration presents a significant legal, ethical or reputational risk to the Company.' },
      ],
    },
  },
  {
    number: 13,
    title: 'LIMITATION OF AUTHORITY',
    introParagraphs: [
      'This MoU does not confer upon Elis-McCorniel Consult Ltd any statutory regulatory, licensing or disciplinary powers over Medical Doctors, Physiotherapists, Clinical Dietitians or any other regulated healthcare professionals.',
      'All professional matters relating to licensing, registration, professional discipline and statutory oversight shall remain within the jurisdiction of the relevant authorised regulatory bodies in Ghana.',
    ],
  },
  {
    number: 14,
    title: 'AMENDMENTS',
    introParagraphs: [
      'Any amendment or addition to this MoU shall be made in writing and acknowledged by both parties.',
    ],
  },
  {
    number: 15,
    title: 'GOVERNING LAW',
    introParagraphs: [
      'This MoU shall be governed by and interpreted in accordance with the laws of the Republic of Ghana.',
      'Any legally enforceable obligations arising from this agreement shall be subject to the applicable laws of Ghana.',
    ],
  },
  {
    number: 16,
    title: 'DECLARATION AND ACCEPTANCE',
    introParagraphs: [
      'By signing this document, both parties acknowledge that they have read, understood and voluntarily agreed to the terms and principles contained in this Memorandum of Understanding.',
      'Both parties undertake to uphold the professional standards, ethical principles and collaborative responsibilities established herein.',
    ],
  },
] as const;

export interface CollaboratingMouRecord {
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
  thumbprint_metrics: Partial<ThumbprintMetrics> | {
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
}

export function isCollaboratingProfessionalRole(profession: string | null | undefined): boolean {
  const normalized = String(profession || '').trim().toLowerCase();
  if (!normalized) return false;
  return !isRegisteredNurseProfession(normalized);
}

export function getDefaultRegistrationBody(profession: string | null | undefined): string {
  switch (String(profession || '').trim().toLowerCase()) {
    case 'doctor':
      return 'Medical and Dental Council (MDC) Ghana';
    case 'physiotherapist':
    case 'dietician':
      return 'Allied Health Professions Council (AHPC) Ghana';
    default:
      return '';
  }
}

export function getDefaultProfessionalCategory(profession: string | null | undefined): string {
  const normalized = String(profession || '').trim().toLowerCase();
  if (normalized === 'other') return 'Other Healthcare Professional';
  return formatProfessionLabel(normalized);
}

export interface CollaboratingMouValidationInput {
  effective_date?: unknown;
  professional_full_name?: unknown;
  professional_category?: unknown;
  professional_registration_number?: unknown;
  professional_registration_body?: unknown;
  professional_signature_date?: unknown;
  witness_full_name?: unknown;
  witness_address_contact?: unknown;
  witness_signature_name?: unknown;
  witness_date?: unknown;
  declaration_accepted?: unknown;
}

export interface ValidatedCollaboratingMouFields {
  effective_date: string;
  professional_full_name: string;
  professional_category: string;
  professional_registration_number: string;
  professional_registration_body: string;
  professional_signature_date: string;
  witness_full_name: string | null;
  witness_address_contact: string | null;
  witness_signature_name: string | null;
  witness_date: string | null;
  declaration_accepted: true;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function validateCollaboratingMouFields(
  input: CollaboratingMouValidationInput
): { ok: true; data: ValidatedCollaboratingMouFields } | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Please complete the Memorandum of Understanding form.' };
  }

  const effectiveDate = cleanString(input.effective_date, 20);
  if (!effectiveDate || !DATE_PATTERN.test(effectiveDate)) {
    return { ok: false, error: 'Please select a valid Effective Date for the MoU.' };
  }

  const fullName = cleanString(input.professional_full_name, 160);
  if (fullName.length < 2) {
    return { ok: false, error: 'Please enter the Collaborating Healthcare Professional full name.' };
  }

  const category = cleanString(input.professional_category, 100);
  if (category.length < 2) {
    return { ok: false, error: 'Please confirm your Professional Category.' };
  }

  const regNumber = cleanString(input.professional_registration_number, 100);
  if (regNumber.length < 2) {
    return { ok: false, error: 'Please enter your Professional Registration Number.' };
  }

  const regBody = cleanString(input.professional_registration_body, 140);
  if (regBody.length < 2) {
    return { ok: false, error: 'Please enter your Professional Registration Body.' };
  }

  const sigDateRaw = cleanString(input.professional_signature_date, 20);
  const sigDate = sigDateRaw && DATE_PATTERN.test(sigDateRaw) ? sigDateRaw : effectiveDate;

  if (input.declaration_accepted !== true) {
    return {
      ok: false,
      error: 'Please confirm Section 16 (Declaration and Acceptance) before submitting.',
    };
  }

  const witnessName = cleanString(input.witness_full_name, 160) || null;
  const witnessContact = cleanString(input.witness_address_contact, 200) || null;
  const witnessSig = cleanString(input.witness_signature_name, 160) || null;
  const witnessDateRaw = cleanString(input.witness_date, 20);
  const witnessDate =
    witnessDateRaw && DATE_PATTERN.test(witnessDateRaw)
      ? witnessDateRaw
      : witnessName
        ? sigDate
        : null;

  if (witnessContact && !witnessName) {
    return {
      ok: false,
      error: 'Please enter the Witness Full Name when providing witness contact details.',
    };
  }

  return {
    ok: true,
    data: {
      effective_date: effectiveDate,
      professional_full_name: fullName,
      professional_category: category,
      professional_registration_number: regNumber,
      professional_registration_body: regBody,
      professional_signature_date: sigDate,
      witness_full_name: witnessName,
      witness_address_contact: witnessContact,
      witness_signature_name: witnessSig || witnessName,
      witness_date: witnessDate,
      declaration_accepted: true,
    },
  };
}

export function buildAdminCollaboratingMouSmsMessage(params: {
  applicantName: string;
  applicationReference: string;
  phone: string;
  packetReference: string;
  professionalCategory: string;
  witnessName?: string | null;
  adminLink?: string;
}): string {
  const witnessText = params.witnessName ? ` Witness: ${params.witnessName}.` : '';
  const linkSuffix = params.adminLink ? `\nReview here: ${params.adminLink}` : '';
  return `ELIS-McCORNIEL CONSULT LTD: New ${params.professionalCategory.toUpperCase()} recruitment (${params.applicationReference}) submitted by ${params.applicantName} (${params.phone}). Collaborating Healthcare Professional MoU signed with thumbprint (${params.packetReference}).${witnessText} Please open the Admin Portal to review and confirm.${linkSuffix}`;
}
