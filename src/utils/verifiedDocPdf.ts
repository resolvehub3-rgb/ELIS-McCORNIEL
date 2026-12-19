import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatGhanaDateTime } from './healthcare';
import { getFilenameFromStoragePath, isSafePngDataUrl } from './recruitmentDocs';

export interface VerifiedDocumentCertificateInput {
  applicationReference: string;
  verificationReference: string;
  applicantName: string;
  profession: string;
  phone: string;
  email: string | null;
  qualifications: string;
  approvedAt: string | null;
  verifiedAt: string;
  fingerLabel: string;
  fullNameConfirmed: string;
  fingerprintDigest: string;
  fingerprintDataUrl: string | null;
  verificationFormName: string | null;
  verificationFormPath: string | null;
  approvalNote: string | null;
  submittedDocuments: {
    cvPath?: string | null;
    licencePath?: string | null;
    passportPath?: string | null;
    legacyPath?: string | null;
  };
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

export async function generateVerifiedDocumentsPdf(
  input: VerifiedDocumentCertificateInput
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const companyName = input.companyName?.trim() || 'ELIS-McCORNIEL CONSULT LTD';
  const managerName = input.managerName?.trim() || 'Francis Elikem Kosi Mawusi';

  // Top Navy Header Band
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 0, pageWidth, 92, 'F');
  // Teal bottom accent bar
  doc.setFillColor(7, 157, 139);
  doc.rect(0, 92, pageWidth, 5, 'F');

  const logoDataUrl = await tryLoadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 20, 50, 50, 8, 8, 'F');
      doc.addImage(logoDataUrl, 'PNG', margin + 4, 24, 42, 42);
    } catch {
      // Skip logo cleanly if image fails to embed
    }
  }

  const textStartX = logoDataUrl ? margin + 64 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(companyName, textStartX, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(243, 219, 22);
  doc.text('RECRUITMENT DOCUMENT & FINGERPRINT VERIFICATION CERTIFICATE', textStartX, 60);

  doc.setFontSize(8.5);
  doc.setTextColor(220, 232, 245);
  doc.text(`Certificate ID: ${input.verificationReference}`, textStartX, 76);

  // Verified Status Stamp
  doc.setFillColor(242, 251, 249);
  doc.setDrawColor(7, 157, 139);
  doc.setLineWidth(1.2);
  doc.roundedRect(pageWidth - margin - 132, 24, 132, 42, 6, 6, 'FD');
  doc.setTextColor(7, 157, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('STATUS: VERIFIED', pageWidth - margin - 66, 42, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(9, 46, 105);
  doc.text('Digital Fingerprint Confirmed', pageWidth - margin - 66, 56, { align: 'center' });

  let cursorY = 122;

  // Applicant Details Table
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Applicant & Approval Summary', margin, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [9, 46, 105], fillColor: [243, 247, 250], cellWidth: 155 },
      1: { cellWidth: pageWidth - margin * 2 - 155 },
    },
    body: [
      ['Application Reference', input.applicationReference],
      ['Verification Reference', input.verificationReference],
      ['Applicant Full Name', input.applicantName],
      ['Confirmed Name on Sign-off', input.fullNameConfirmed],
      ['Profession / Track', input.profession.toUpperCase()],
      ['Phone / Email', `${input.phone}${input.email ? ` · ${input.email}` : ''}`],
      ['Qualifications & PIN', input.qualifications],
      ['Admin Approval Date', input.approvedAt ? formatGhanaDateTime(input.approvedAt) : 'Approved'],
      ['Fingerprint Verified At', `${formatGhanaDateTime(input.verifiedAt)} (Africa/Accra)`],
    ],
  });

  cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 180;
  cursorY += 20;

  // Documents Checklist Table
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Verified Supporting Documents', margin, cursorY);
  cursorY += 8;

  const docsRows: string[][] = [
    [
      'Admin Verification Form',
      input.verificationFormName ||
        (input.verificationFormPath
          ? getFilenameFromStoragePath(input.verificationFormPath)
          : 'Not uploaded at approval'),
      input.verificationFormPath || input.verificationFormName ? 'Reviewed & Verified' : 'Pending',
    ],
    [
      'Curriculum Vitae (Word / PDF)',
      input.submittedDocuments.cvPath
        ? getFilenameFromStoragePath(input.submittedDocuments.cvPath)
        : 'Not submitted',
      input.submittedDocuments.cvPath ? 'On File' : '—',
    ],
    [
      'Professional Licence (PDF)',
      input.submittedDocuments.licencePath
        ? getFilenameFromStoragePath(input.submittedDocuments.licencePath)
        : 'Not submitted',
      input.submittedDocuments.licencePath ? 'On File' : '—',
    ],
    [
      'Passport / Identification',
      input.submittedDocuments.passportPath
        ? getFilenameFromStoragePath(input.submittedDocuments.passportPath)
        : input.submittedDocuments.legacyPath
          ? getFilenameFromStoragePath(input.submittedDocuments.legacyPath)
          : 'Not submitted',
      input.submittedDocuments.passportPath || input.submittedDocuments.legacyPath ? 'On File' : '—',
    ],
  ];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [9, 46, 105],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: {
      font: 'helvetica',
      fontSize: 8.8,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { cellWidth: 155, fontStyle: 'bold' },
      2: { cellWidth: 110, halign: 'center' },
    },
    head: [['Document Type', 'File Name', 'Record Status']],
    body: docsRows,
  });

  cursorY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 120;
  cursorY += 20;

  // Fingerprint Verification Impression Box
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('3. On-Screen Digital Fingerprint Acknowledgment', margin, cursorY);
  cursorY += 10;

  const boxHeight = 148;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin, cursorY, pageWidth - margin * 2, boxHeight, 8, 8, 'FD');

  // Left slot: Fingerprint graphic
  const fpBoxX = margin + 16;
  const fpBoxY = cursorY + 16;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(7, 157, 139);
  doc.setLineWidth(1);
  doc.roundedRect(fpBoxX, fpBoxY, 102, 116, 6, 6, 'FD');

  if (input.fingerprintDataUrl && isSafePngDataUrl(input.fingerprintDataUrl)) {
    try {
      doc.addImage(input.fingerprintDataUrl, 'PNG', fpBoxX + 6, fpBoxY + 6, 90, 104);
    } catch {
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Print Recorded', fpBoxX + 51, fpBoxY + 60, { align: 'center' });
    }
  } else {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Digital Print', fpBoxX + 51, fpBoxY + 56, { align: 'center' });
    doc.text('Hash Verified', fpBoxX + 51, fpBoxY + 68, { align: 'center' });
  }

  // Right slot: Biometric acknowledgment metadata
  const infoX = fpBoxX + 120;
  const maxInfoWidth = pageWidth - margin * 2 - 152;
  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Captured Finger: ${input.fingerLabel}`, infoX, cursorY + 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Confirmed Signatory: ${input.fullNameConfirmed}`, infoX, cursorY + 46);
  doc.text(`Timestamp: ${formatGhanaDateTime(input.verifiedAt)} (Africa/Accra)`, infoX, cursorY + 60);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 46, 105);
  doc.setFontSize(8);
  doc.text('SHA-256 Verification Digest:', infoX, cursorY + 78);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  const digestLines = doc.splitTextToSize(input.fingerprintDigest, maxInfoWidth);
  doc.text(digestLines, infoX, cursorY + 90);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.6);
  doc.setTextColor(100, 116, 139);
  const disclaimer = doc.splitTextToSize(
    'Captured via on-screen digital fingerprint acknowledgment pad on the official verification portal. This certificate confirms applicant review and consent for administrative vetting.',
    maxInfoWidth
  );
  doc.text(disclaimer, infoX, cursorY + 114);

  cursorY += boxHeight + 16;

  // Declaration & Optional Admin Note
  if (input.approvalNote?.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(9, 46, 105);
    doc.text('Administrative Approval Note:', margin, cursorY);
    cursorY += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(input.approvalNote.trim(), pageWidth - margin * 2);
    doc.text(noteLines, margin, cursorY);
    cursorY += noteLines.length * 11 + 10;
  }

  // Signature Row
  const sigY = Math.max(cursorY + 32, pageHeight - 106);
  const colW = (pageWidth - margin * 2 - 40) / 2;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.7);
  doc.line(margin, sigY, margin + colW, sigY);
  doc.line(margin + colW + 40, sigY, pageWidth - margin, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(9, 46, 105);
  doc.text(input.fullNameConfirmed, margin, sigY + 13);
  doc.text(managerName, margin + colW + 40, sigY + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Applicant Signature / Verified Acknowledgment', margin, sigY + 25);
  doc.text(`Management · ${companyName}`, margin + colW + 40, sigY + 25);

  // Bottom Footer
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated by ${companyName} · Certificate ${input.verificationReference} · Keep for official HR verification records.`,
    pageWidth / 2,
    pageHeight - 24,
    { align: 'center' }
  );

  return doc;
}

export async function downloadVerifiedDocumentsPdf(
  input: VerifiedDocumentCertificateInput
): Promise<void> {
  const doc = await generateVerifiedDocumentsPdf(input);
  const safeRef = input.applicationReference.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`ELIS_McCORNIEL_Verified_${safeRef}.pdf`);
}
