import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatGhanaDateTime } from './healthcare';
import { isSafePngDataUrl } from './recruitmentDocs';
import {
  MOU_CONCLUSION_CLAUSES,
  MOU_FEEDING_LIVE_IN_OPTIONS,
  MOU_FEEDING_LIVE_OUT_OPTIONS,
  MOU_GENDER_OPTIONS,
  MOU_HOSPITAL_SHIFT_OPTIONS,
  MOU_SHIFT_OPTIONS,
  MOU_WORKING_DAYS_OPTIONS,
  formatTitleDisplay,
  type ClientAgreementFormData,
} from './clientAgreement';

export interface ClientAgreementPdfInput {
  agreementReference: string;
  data: ClientAgreementFormData;
  fingerLabel: string | null;
  fingerprintDataUrl: string | null;
  fingerprintDigest: string | null;
  signedAt: string | null;
  shapeSummary?: string | null;
  companyName?: string;
}

async function tryLoadLogoDataUrl(): Promise<string | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch('/assets/aistudio/Elikem_10cb03e0.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawPageHeader(
  doc: jsPDF,
  pageWidth: number,
  margin: number,
  logoDataUrl: string | null,
  companyName: string
) {
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFillColor(7, 157, 139);
  doc.rect(0, 68, pageWidth, 4, 'F');

  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 12, 44, 44, 6, 6, 'F');
      doc.addImage(logoDataUrl, 'PNG', margin + 4, 16, 36, 36);
    } catch {
      // skip logo if unsupported
    }
  }

  const textX = logoDataUrl ? margin + 56 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('BRINGING HOSPITAL-LEVEL CARE HOME', textX, 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(126, 240, 223);
  doc.text('Your Health. Our Priority. Excellence in Care.', textX, 46);

  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(`${companyName}  |  P. O. BOX 1037 Adabraka Accra`, textX, 59);
}

function drawPageFooter(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  margin: number,
  pageNum: number,
  agreementReference: string
) {
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Elis-McCorniel Consult Ltd  |  Client Registration & Service Agreement  |  Ref: ${agreementReference}`,
    margin,
    pageHeight - 22
  );
  doc.text(`Page ${pageNum} of 3`, pageWidth - margin, pageHeight - 22, { align: 'right' });
}

function checkGlyph(checked: boolean): string {
  return checked ? '[X]' : '[ ]';
}

export async function generateClientAgreementPdf(
  input: ClientAgreementPdfInput
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const companyName = input.companyName?.trim() || 'ELIS-McCORNIEL CONSULT LTD';
  const logoDataUrl = await tryLoadLogoDataUrl();
  const { data } = input;

  // =========================================================================
  // PAGE 1 — CLIENT REGISTRATION FORM (SECTION A & B)
  // =========================================================================
  drawPageHeader(doc, pageWidth, margin, logoDataUrl, companyName);

  let y = 98;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CLIENT REGISTRATION FORM', pageWidth / 2, y, { align: 'center' });
  y += 18;
  doc.setFontSize(11);
  doc.setTextColor(9, 46, 105);
  doc.text('SECTION A', pageWidth / 2, y, { align: 'center' });
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('A. APPLICANT INFORMATION – FAMILY MEMBERS', margin, y);
  y += 8;

  const app1Title = formatTitleDisplay(data.applicant1.title, data.applicant1.titleOther) || '—';
  const app2Title = formatTitleDisplay(data.applicant2.title, data.applicant2.titleOther) || '—';

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.6,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [243, 247, 250],
      textColor: [9, 46, 105],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], cellWidth: 165, fillColor: [248, 250, 252] },
    },
    head: [['Applicant 1', 'Details']],
    body: [
      ['Title', app1Title],
      ['Name of applicant', data.applicant1.name || '—'],
      ['Telephone number', data.applicant1.phone || '—'],
      ['Email address (if any)', data.applicant1.email || '—'],
      ['Residential/Digital Address', data.applicant1.address || '—'],
      ['Relationship to client', data.applicant1.relationship || '—'],
    ],
  });

  y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 140;
  y += 12;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.6,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [243, 247, 250],
      textColor: [9, 46, 105],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], cellWidth: 165, fillColor: [248, 250, 252] },
    },
    head: [['Applicant 2 (Optional)', 'Details']],
    body: [
      ['Title', data.applicant2.name ? app2Title : '—'],
      ['Name of applicant', data.applicant2.name || '—'],
      ['Telephone number', data.applicant2.phone || '—'],
      ['Email address (if any)', data.applicant2.email || '—'],
      ['Residential/Digital Address', data.applicant2.address || '—'],
      ['Relationship to client', data.applicant2.relationship || '—'],
    ],
  });

  y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 140;
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(9, 46, 105);
  doc.text('B. CLIENT INFORMATION – PERSON TO RECEIVE CARE', margin, y);
  y += 8;

  const clientTitle = formatTitleDisplay(data.client.title, data.client.titleOther) || '—';

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.6,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], cellWidth: 165, fillColor: [248, 250, 252] },
    },
    body: [
      ['Title', clientTitle],
      ['Name of client', data.client.name || '—'],
      ['Date of Birth / Age', `${data.client.dateOfBirth || '—'}   |   Age: ${data.client.age || '—'}`],
      ['Profession', data.client.profession || '—'],
      ['Marital Status', data.client.maritalStatus || '—'],
      ['Religion', data.client.religion || '—'],
      ['Languages spoken', data.client.languagesSpoken || '—'],
      ['Telephone number', data.client.phone || '—'],
      ['Email address (if any)', data.client.email || '—'],
      ['Residential/Digital address (if different)', data.client.addressIfDifferent || 'Same as Applicant 1'],
      ['Health condition of client', data.client.healthCondition || '—'],
    ],
  });

  drawPageFooter(doc, pageWidth, pageHeight, margin, 1, input.agreementReference);

  // =========================================================================
  // PAGE 2 — MEMORANDUM OF UNDERSTANDING
  // =========================================================================
  doc.addPage();
  drawPageHeader(doc, pageWidth, margin, logoDataUrl, companyName);

  y = 100;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MEMORANDUM OF UNDERSTANDING', pageWidth / 2, y, { align: 'center' });
  y += 24;

  doc.setFontSize(10.5);
  doc.setTextColor(9, 46, 105);
  doc.text('THE CONTRACT', margin, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  const partyLine = `This Memorandum of Understanding is made this ${data.contractDate.day || '____'} day of ${data.contractDate.month || '________'}, ${data.contractDate.year || '20__'}, between Elis-McCorniel Consult Ltd and ${data.applicant1.name || '____________________________'}.`;
  const partyLines = doc.splitTextToSize(partyLine, pageWidth - margin * 2);
  doc.text(partyLines, margin, y);
  y += partyLines.length * 14 + 6;

  const introLines = doc.splitTextToSize(
    'Having undergone a preliminary needs assessment, the applicant hereby accepts the contract with Elis-McCorniel Consult Ltd on the terms and conditions below.',
    pageWidth - margin * 2
  );
  doc.text(introLines, margin, y);
  y += introLines.length * 14 + 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(9, 46, 105);
  doc.text('TERMS & CONDITIONS', margin, y);
  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  doc.text('Please tick the preferred option.', margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(9, 46, 105);
  doc.text('A. SHIFT REQUIRED', margin, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  for (const opt of MOU_SHIFT_OPTIONS) {
    doc.text(`${checkGlyph(data.terms.shift_required === opt.value)}  ${opt.label}`, margin + 8, y);
    y += 16;
  }

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(9, 46, 105);
  doc.text('B. WORKING DAYS', margin, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  for (const opt of MOU_WORKING_DAYS_OPTIONS) {
    if (opt.value === 'hospital_care') {
      doc.setFont('helvetica', 'bold');
      doc.text(`${checkGlyph(data.terms.working_days === 'hospital_care')}  Hospital care:`, margin + 8, y);
      doc.setFont('helvetica', 'normal');
      y += 15;
      for (const hOpt of MOU_HOSPITAL_SHIFT_OPTIONS) {
        const checked =
          data.terms.working_days === 'hospital_care' && data.terms.hospital_care_shift === hOpt.value;
        doc.text(`${checkGlyph(checked)}  ${hOpt.label}`, margin + 24, y);
        y += 14;
      }
    } else {
      doc.text(`${checkGlyph(data.terms.working_days === opt.value)}  ${opt.label}`, margin + 8, y);
      y += 16;
    }
  }

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(9, 46, 105);
  doc.text('CONCLUSION', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.1);
  doc.setTextColor(30, 41, 59);
  for (const clause of MOU_CONCLUSION_CLAUSES) {
    const bulletLines = doc.splitTextToSize(`•  ${clause}`, pageWidth - margin * 2 - 6);
    doc.text(bulletLines, margin + 4, y);
    y += bulletLines.length * 13 + 8;
  }

  drawPageFooter(doc, pageWidth, pageHeight, margin, 2, input.agreementReference);

  // =========================================================================
  // PAGE 3 — PREFERRED GENDER, FEEDING, SIGNATORIES & THUMBPRINT PROOF
  // =========================================================================
  doc.addPage();
  drawPageHeader(doc, pageWidth, margin, logoDataUrl, companyName);

  y = 98;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(9, 46, 105);
  doc.text('C. PREFERRED GENDER OF CARE PROVIDERS', margin, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  for (const opt of MOU_GENDER_OPTIONS) {
    doc.text(`${checkGlyph(data.terms.preferred_gender === opt.value)}  ${opt.label}`, margin + 8, y);
    y += 15;
  }

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(9, 46, 105);
  doc.text('D. NURSE/CAREGIVER FEEDING ARRANGEMENT', margin, y);
  y += 16;

  doc.setFontSize(9.2);
  doc.text('LIVE-IN 24-HOURS SHIFT', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.9);
  doc.setTextColor(30, 41, 59);
  for (const opt of MOU_FEEDING_LIVE_IN_OPTIONS) {
    const optLines = doc.splitTextToSize(
      `${checkGlyph(data.terms.feeding_arrangement === opt.value)}  ${opt.label}`,
      pageWidth - margin * 2 - 8
    );
    doc.text(optLines, margin + 8, y);
    y += optLines.length * 12.5 + 3;
  }

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(9, 46, 105);
  doc.text('LIVE-OUT 12-HOURS SHIFT', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.9);
  doc.setTextColor(30, 41, 59);
  for (const opt of MOU_FEEDING_LIVE_OUT_OPTIONS) {
    const optLines = doc.splitTextToSize(
      `${checkGlyph(data.terms.feeding_arrangement === opt.value)}  ${opt.label}`,
      pageWidth - margin * 2 - 8
    );
    doc.text(optLines, margin + 8, y);
    y += optLines.length * 12.5 + 3;
  }

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(9, 46, 105);
  doc.text('SIGNATORIES (ANYONE TO SIGN)', margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [9, 46, 105],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], cellWidth: 165 },
      1: { cellWidth: 140 },
      2: { cellWidth: 130 },
      3: { cellWidth: 80 },
    },
    head: [['Role', 'Name', 'Signature', 'Date']],
    body: [
      [
        'Applicant 1',
        data.signatories.applicant1.name || '—',
        data.signatories.applicant1.signature || '—',
        data.signatories.applicant1.date || '—',
      ],
      [
        'Applicant 2 (Optional)',
        data.signatories.applicant2.name || '—',
        data.signatories.applicant2.signature || '—',
        data.signatories.applicant2.date || '—',
      ],
      [
        'Elis-McCorniel Consult Ltd Rep.',
        data.signatories.representative.name || '—',
        data.signatories.representative.signature || 'Pending counter-sign',
        data.signatories.representative.date || '—',
      ],
      [
        'Witness / Name of Nurse',
        data.signatories.witness.name || '—',
        data.signatories.witness.signature || '—',
        data.signatories.witness.date || '—',
      ],
    ],
  });

  y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 130;
  y += 14;

  // Thumbprint verification card
  const boxHeight = 132;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(7, 157, 139);
  doc.setLineWidth(1);
  doc.roundedRect(margin, y, pageWidth - margin * 2, boxHeight, 6, 6, 'FD');

  const fpX = margin + 14;
  const fpY = y + 14;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.7);
  doc.roundedRect(fpX, fpY, 90, 104, 5, 5, 'FD');

  if (input.fingerprintDataUrl && isSafePngDataUrl(input.fingerprintDataUrl)) {
    try {
      doc.addImage(input.fingerprintDataUrl, 'PNG', fpX + 4, fpY + 4, 82, 96);
    } catch {
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Thumbprint', fpX + 45, fpY + 48, { align: 'center' });
      doc.text('Verified', fpX + 45, fpY + 60, { align: 'center' });
    }
  } else {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Awaiting', fpX + 45, fpY + 48, { align: 'center' });
    doc.text('Thumbprint', fpX + 45, fpY + 60, { align: 'center' });
  }

  const infoX = fpX + 106;
  const infoW = pageWidth - margin * 2 - 134;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(7, 157, 139);
  doc.text(
    input.fingerprintDigest ? 'MOBILE THUMBPRINT VERIFICATION: VERIFIED' : 'THUMBPRINT VERIFICATION: PENDING',
    infoX,
    y + 26
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(30, 41, 59);
  doc.text(`Verified Finger: ${input.fingerLabel || '—'}`, infoX, y + 43);
  doc.text(
    `Verified At: ${input.signedAt ? `${formatGhanaDateTime(input.signedAt)} (Africa/Accra)` : '—'}`,
    infoX,
    y + 57
  );
  if (input.shapeSummary) {
    doc.text(`Shape Check: ${input.shapeSummary}`, infoX, y + 71);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(9, 46, 105);
  doc.text('SHA-256 Tamper-Evident Digest:', infoX, y + 88);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  const digestLines = doc.splitTextToSize(input.fingerprintDigest || 'Not yet signed', infoW);
  doc.text(digestLines, infoX, y + 99);

  y += boxHeight + 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'The Memorandum of Understanding has been executed on the date above and is deemed to be binding on both parties.',
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  drawPageFooter(doc, pageWidth, pageHeight, margin, 3, input.agreementReference);
  return doc;
}

export async function downloadClientAgreementPdf(
  input: ClientAgreementPdfInput
): Promise<void> {
  const doc = await generateClientAgreementPdf(input);
  const safeRef = input.agreementReference.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`ELIS_McCORNIEL_Client_Agreement_${safeRef}.pdf`);
}
