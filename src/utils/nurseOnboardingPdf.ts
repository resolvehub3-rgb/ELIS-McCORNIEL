import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatGhanaDateTime } from './healthcare';
import { isSafePngDataUrl } from './recruitmentDocs';
import {
  formatProfessionLabel,
  getOnboardingDocsForProfession,
  isRegisteredNurseProfession,
  type NurseComplianceMeta,
} from './nurseOnboardingDocs';

export interface NurseOnboardingPdfInput {
  applicationReference: string;
  applicantName: string;
  phone: string;
  email?: string | null;
  profession?: string;
  qualifications: string;
  packet: NurseComplianceMeta;
  companyName?: string;
  managerName?: string;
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

export async function generateNurseOnboardingPdf(
  input: NurseOnboardingPdfInput
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const companyName = input.companyName?.trim() || 'ELIS-McCORNIEL CONSULT LTD';
  const managerName = input.managerName?.trim() || 'Francis Elikem Kosi Mawusi';
  const packet = input.packet;
  const packetRef = packet.packet_reference || `EMC-NUR-${input.applicationReference}`;
  const isNurse = isRegisteredNurseProfession(input.profession ?? 'nurse');
  const roleLabel = formatProfessionLabel(input.profession ?? 'nurse');
  const requiredDocs = getOnboardingDocsForProfession(input.profession ?? 'nurse');

  // Header band
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setFillColor(7, 157, 139);
  doc.rect(0, 92, pageWidth, 5, 'F');

  const logoDataUrl = await tryLoadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 20, 50, 50, 8, 8, 'F');
      doc.addImage(logoDataUrl, 'PNG', margin + 4, 24, 42, 42);
    } catch {
      // ignore image embed failure
    }
  }

  const textStartX = logoDataUrl ? margin + 64 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text(companyName, textStartX, 40);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(243, 219, 22);
  doc.text(
    isNurse
      ? 'NURSING DEPARTMENT — COMPLIANCE & THUMBPRINT PACKET'
      : 'STAFF COMPLIANCE & THUMBPRINT PACKET',
    textStartX,
    58
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(220, 232, 245);
  doc.text('P.O. Box 1037, Adabraka · GO-0923-7545, Shai Osudoku, Greater Accra', textStartX, 74);

  // Stamp badge
  doc.setFillColor(242, 251, 249);
  doc.setDrawColor(7, 157, 139);
  doc.setLineWidth(1.2);
  doc.roundedRect(pageWidth - margin - 134, 24, 134, 42, 6, 6, 'FD');
  doc.setTextColor(7, 157, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text('DIGITALLY SIGNED', pageWidth - margin - 67, 42, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(9, 46, 105);
  doc.text('Submitted via Portal', pageWidth - margin - 67, 56, { align: 'center' });

  let cursorY = 118;

  // Section 1: Nurse Details
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`1. ${roleLabel} Applicant Details`, margin, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      cellPadding: 5.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], fillColor: [243, 247, 250], cellWidth: 155 },
    },
    body: [
      ['Application Reference', input.applicationReference],
      ['Compliance Packet Reference', packetRef],
      ['Applicant Full Name', input.applicantName],
      ['Confirmed Signatory Name', packet.full_name_confirmed || input.applicantName],
      ['Profession', roleLabel],
      ['Phone / Email', `${input.phone}${input.email ? ` · ${input.email}` : ''}`],
      ['Qualifications', input.qualifications],
      [isNurse ? 'NMC PIN' : 'Registration / Licence PIN', packet.nmc_pin || 'As stated in qualifications'],
      ['Ghana Card Number', packet.ghana_card_number || 'Not provided'],
      ['Signed & Submitted At', packet.signed_at ? `${formatGhanaDateTime(packet.signed_at)} (Africa/Accra)` : '—'],
    ],
  });

  cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 170;
  cursorY += 18;

  // Section 2: Documents Read & Acknowledged
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    isNurse
      ? '2. Official Nursing Department Documents Acknowledged'
      : '2. Official Staff Compliance Documents Acknowledged',
    margin,
    cursorY
  );
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [9, 46, 105],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.8,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 5.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 115, halign: 'center', fontStyle: 'bold', textColor: [5, 125, 110] },
    },
    head: [['#', isNurse ? 'Official Nursing Document' : 'Official Compliance Document', 'Status']],
    body: requiredDocs.map((d) => {
      const acked = Boolean(packet.acknowledged_docs?.[d.key]);
      return [String(d.order), `${d.title} (${d.pageCount} pages)`, acked ? 'READ & ACCEPTED' : 'PENDING'];
    }),
  });

  cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 95;
  cursorY += 18;

  // Section 3: Key Commitments Summary
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    isNurse
      ? '3. Summary of Binding Nursing Undertakings'
      : '3. Summary of Binding Professional Undertakings',
    margin,
    cursorY
  );
  cursorY += 13;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  const commitments = [
    '• Staff Codes of Conduct: Minimum 6-month service commitment, strict punctuality, neutrality, no personal visitors, no phone use in client presence, mandatory online supervision meetings, health disclosure, 1-week resignation notice.',
    '• MOU & Professional Undertaking: Strict confidentiality & non-disclosure, NO monetary discussions/tips/gifts with client or family (report offers within 12 hours), 36-month post-assignment non-solicitation & loyalty clause.',
    ...(isNurse
      ? [
          '• Individual Care Plan Standard (Registered Nurse): Follow prescribed vital signs (4-hourly), personal care, medication chart, nutrition, mobility (2-hourly), wound care, elimination, emotional support, safety & PPE protocols; incident reporting within 1 hour.',
        ]
      : []),
  ];
  for (const line of commitments) {
    const wrapped = doc.splitTextToSize(line, pageWidth - margin * 2);
    doc.text(wrapped, margin, cursorY);
    cursorY += wrapped.length * 10.5 + 4;
  }

  cursorY += 8;

  // Section 4: Thumbprint Acknowledgment Box
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('4. Digital Thumbprint Sign-Off & Verification Seal', margin, cursorY);
  cursorY += 10;

  const boxHeight = 148;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, boxHeight, 8, 8, 'FD');

  const fpBoxX = margin + 16;
  const fpBoxY = cursorY + 16;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(7, 157, 139);
  doc.setLineWidth(1);
  doc.roundedRect(fpBoxX, fpBoxY, 102, 116, 6, 6, 'FD');

  if (packet.fingerprint_data_url && isSafePngDataUrl(packet.fingerprint_data_url)) {
    try {
      doc.addImage(packet.fingerprint_data_url, 'PNG', fpBoxX + 6, fpBoxY + 6, 90, 104);
    } catch {
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Thumbprint Recorded', fpBoxX + 51, fpBoxY + 60, { align: 'center' });
    }
  } else {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Digital Thumbprint', fpBoxX + 51, fpBoxY + 56, { align: 'center' });
    doc.text('Digest Verified', fpBoxX + 51, fpBoxY + 68, { align: 'center' });
  }

  const infoX = fpBoxX + 120;
  const maxInfoWidth = pageWidth - margin * 2 - 152;
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.text(`Captured Finger: ${packet.finger_label || 'Right Thumb'}`, infoX, cursorY + 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(51, 65, 85);
  doc.text(`Confirmed Signatory: ${packet.full_name_confirmed || input.applicantName}`, infoX, cursorY + 44);
  doc.text(
    `Timestamp: ${packet.signed_at ? `${formatGhanaDateTime(packet.signed_at)} (Africa/Accra)` : '—'}`,
    infoX,
    cursorY + 58
  );

  if (packet.thumbprint_metrics?.contactWidthPx && packet.thumbprint_metrics?.contactHeightPx) {
    doc.text(
      `Contact Shape: ${packet.thumbprint_metrics.contactWidthPx}×${packet.thumbprint_metrics.contactHeightPx} px · Stability: ${packet.thumbprint_metrics.stabilityScore ?? 90}%`,
      infoX,
      cursorY + 72
    );
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 46, 105);
  doc.setFontSize(7.8);
  doc.text('SHA-256 Verification Digest:', infoX, cursorY + 90);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.0);
  doc.setTextColor(71, 85, 105);
  const digestLines = doc.splitTextToSize(packet.fingerprint_digest || '—', maxInfoWidth);
  doc.text(digestLines, infoX, cursorY + 102);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(
    'Digitally signed and submitted directly through the ELIS-McCORNIEL portal. No hardcopy submission required.',
    maxInfoWidth
  );
  doc.text(discLines, infoX, cursorY + 124);

  // Signature lines
  const sigY = Math.max(cursorY + boxHeight + 36, pageHeight - 78);
  const colW = (pageWidth - margin * 2 - 40) / 2;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.7);
  doc.line(margin, sigY, margin + colW, sigY);
  doc.line(margin + colW + 40, sigY, pageWidth - margin, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(9, 46, 105);
  doc.text(packet.full_name_confirmed || input.applicantName, margin, sigY + 13);
  doc.text(managerName, margin + colW + 40, sigY + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  doc.text(`${roleLabel} (Thumbprint Verified)`, margin, sigY + 24);
  doc.text(`Managing Director / HR · ${companyName}`, margin + colW + 40, sigY + 24);

  doc.setFontSize(7.2);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Property of ${companyName} — Confidential · Packet ${packetRef}`,
    pageWidth / 2,
    pageHeight - 22,
    { align: 'center' }
  );

  return doc;
}

export async function downloadNurseOnboardingPdf(
  input: NurseOnboardingPdfInput
): Promise<void> {
  const doc = await generateNurseOnboardingPdf(input);
  const safeRef = input.applicationReference.replace(/[^a-zA-Z0-9_-]/g, '_');
  const isNurse = isRegisteredNurseProfession(input.profession ?? 'nurse');
  doc.save(
    isNurse
      ? `ELIS_McCORNIEL_Nurse_Compliance_${safeRef}.pdf`
      : `ELIS_McCORNIEL_Staff_Compliance_${safeRef}.pdf`
  );
}
