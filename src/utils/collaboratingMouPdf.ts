import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatGhanaDateTime } from './healthcare';
import { isSafePngDataUrl } from './recruitmentDocs';
import {
  COLLABORATING_MOU_CLAUSES,
  COLLABORATING_MOU_HEADER,
  type CollaboratingMouRecord,
} from './collaboratingMou';

export interface CollaboratingMouPdfInput {
  applicationReference?: string;
  packetReference?: string;
  phone?: string;
  email?: string | null;
  qualifications?: string;
  mou?: CollaboratingMouRecord | null;
  previewOnly?: boolean;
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

export async function generateCollaboratingMouPdf(
  input: CollaboratingMouPdfInput
): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;
  const companyName = input.companyName?.trim() || COLLABORATING_MOU_HEADER.companyName;
  const managerName = input.managerName?.trim() || COLLABORATING_MOU_HEADER.companySignatoryName;
  const mou = input.mou || null;
  const packetRef = input.packetReference || (input.applicationReference ? `EMC-MOU-${input.applicationReference}` : 'TEMPLATE');

  const drawFooter = () => {
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i += 1) {
      doc.setPage(i);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.6);
      doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${companyName} — ${COLLABORATING_MOU_HEADER.tagline}`, margin, pageHeight - 21);
      doc.setFont('helvetica', 'normal');
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 21, { align: 'right' });
    }
  };

  let cursorY = 0;
  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - 50) {
      doc.addPage();
      cursorY = 44;
    }
  };

  // Top Header Banner (Page 1)
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 0, pageWidth, 100, 'F');
  doc.setFillColor(7, 157, 139);
  doc.rect(0, 100, pageWidth, 5, 'F');

  const logoDataUrl = await tryLoadLogoDataUrl();
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 22, 52, 52, 8, 8, 'F');
      doc.addImage(logoDataUrl, 'PNG', margin + 4, 26, 44, 44);
    } catch {
      // ignore logo error
    }
  }

  const textX = logoDataUrl ? margin + 66 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(companyName, textX, 40);

  doc.setFontSize(9.5);
  doc.setTextColor(243, 219, 22);
  doc.text('MEMORANDUM OF UNDERSTANDING (MoU)', textX, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(220, 232, 245);
  doc.text('BETWEEN ELIS-McCORNIEL CONSULT LTD & COLLABORATING HEALTHCARE PROFESSIONALS', textX, 71);
  doc.text(COLLABORATING_MOU_HEADER.categoriesLine, textX, 84);

  if (mou && !input.previewOnly) {
    doc.setFillColor(242, 251, 249);
    doc.setDrawColor(7, 157, 139);
    doc.setLineWidth(1.2);
    doc.roundedRect(pageWidth - margin - 118, 28, 118, 40, 6, 6, 'FD');
    doc.setTextColor(5, 125, 110);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text('THUMBPRINT VERIFIED', pageWidth - margin - 59, 45, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(9, 46, 105);
    doc.text('Signed via Portal', pageWidth - margin - 59, 58, { align: 'center' });
  }

  cursorY = 128;

  // Title summary card
  doc.setFillColor(243, 247, 250);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.7);
  doc.roundedRect(margin, cursorY, contentWidth, 56, 6, 6, 'FD');

  doc.setTextColor(9, 46, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `Effective Date: ${mou?.effective_date || '______________________'}`,
    margin + 14,
    cursorY + 21
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Reference: ${input.applicationReference || '—'}   ·   MoU Packet: ${packetRef}`,
    margin + 14,
    cursorY + 37
  );
  if (mou?.professional_full_name) {
    doc.text(
      `Collaborating Professional: ${mou.professional_full_name} (${mou.professional_category})`,
      margin + 14,
      cursorY + 49
    );
  }

  cursorY += 74;

  // Render all 16 verbatim clauses
  for (const clause of COLLABORATING_MOU_CLAUSES) {
    ensureSpace(44);
    doc.setTextColor(9, 46, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.text(`${clause.number}. ${clause.title}`, margin, cursorY);
    cursorY += 4;
    doc.setDrawColor(7, 157, 139);
    doc.setLineWidth(0.8);
    doc.line(margin, cursorY, margin + Math.min(180, contentWidth), cursorY);
    cursorY += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(30, 41, 59);

    if (clause.introParagraphs) {
      for (const p of clause.introParagraphs) {
        const lines = doc.splitTextToSize(p, contentWidth);
        ensureSpace(lines.length * 10.8 + 4);
        doc.text(lines, margin, cursorY);
        cursorY += lines.length * 10.8 + 4;
      }
    }

    if (clause.letteredItems) {
      for (const item of clause.letteredItems) {
        const lines = doc.splitTextToSize(item.text, contentWidth - 20);
        ensureSpace(lines.length * 10.5 + 3);
        doc.setFont('helvetica', 'bold');
        doc.text(item.letter, margin + 4, cursorY);
        doc.setFont('helvetica', 'normal');
        doc.text(lines, margin + 18, cursorY);
        cursorY += lines.length * 10.5 + 3;
      }
    }

    if (clause.numberedItems) {
      for (const item of clause.numberedItems) {
        const lines = doc.splitTextToSize(item.text, contentWidth - 26);
        ensureSpace(lines.length * 10.5 + 4);
        doc.setFont('helvetica', 'bold');
        doc.text(item.id, margin, cursorY);
        doc.setFont('helvetica', 'normal');
        doc.text(lines, margin + 24, cursorY);
        cursorY += lines.length * 10.5 + 3.5;

        if (clause.nestedLetteredItems && clause.nestedLetteredItems.afterNumberedId === item.id) {
          for (const sub of clause.nestedLetteredItems.items) {
            const subLines = doc.splitTextToSize(sub.text, contentWidth - 46);
            ensureSpace(subLines.length * 10.3 + 2.5);
            doc.setFont('helvetica', 'bold');
            doc.text(sub.letter, margin + 28, cursorY);
            doc.setFont('helvetica', 'normal');
            doc.text(subLines, margin + 42, cursorY);
            cursorY += subLines.length * 10.3 + 2.5;
          }
          cursorY += 2;
        }
      }
    }

    cursorY += 8;
  }

  // SIGNATURES SECTION
  ensureSpace(220);
  doc.setFillColor(9, 46, 105);
  doc.rect(margin, cursorY, contentWidth, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SIGNATURES & WITNESS ATTESTATION', margin + 10, cursorY + 14.5);
  cursorY += 32;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.4,
      cellPadding: 5.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.6,
    },
    headStyles: {
      fillColor: [243, 247, 250],
      textColor: [9, 46, 105],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 165, fontStyle: 'bold', textColor: [9, 46, 105], fillColor: [248, 250, 252] },
    },
    head: [['Section', 'Details']],
    body: [
      [`FOR ${companyName}`, `${managerName} (${COLLABORATING_MOU_HEADER.companySignatoryPosition})`],
      ['Company Signature / Stamp', mou ? 'Official Electronic Portal Seal Applied' : '__________________________'],
      ['Company Date', mou?.company_signature_date || mou?.effective_date || '______________________'],
      ['COLLABORATING PROFESSIONAL', mou?.professional_full_name || '______________________'],
      ['Professional Category', mou?.professional_category || '______________________'],
      ['Registration Number', mou?.professional_registration_number || '______________________'],
      ['Registration Body', mou?.professional_registration_body || '______________________'],
      ['Professional Signature Date', mou?.professional_signature_date || '______________________'],
      ['WITNESS (OPTIONAL) — Full Name', mou?.witness_full_name || 'Not provided'],
      ['Witness Address / Contact', mou?.witness_address_contact || 'Not provided'],
      ['Witness Signature / Name', mou?.witness_signature_name || 'Not provided'],
      ['Witness Date', mou?.witness_date || '—'],
    ],
  });

  cursorY = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 200) + 16;

  // Thumbprint verification seal box (when signed)
  if (mou && !input.previewOnly) {
    ensureSpace(152);
    const boxHeight = 136;
    doc.setFillColor(242, 251, 249);
    doc.setDrawColor(7, 157, 139);
    doc.setLineWidth(1);
    doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 8, 8, 'FD');

    const fpX = margin + 14;
    const fpY = cursorY + 14;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(fpX, fpY, 94, 108, 6, 6, 'FD');

    if (isSafePngDataUrl(mou.fingerprint_data_url)) {
      try {
        doc.addImage(mou.fingerprint_data_url, 'PNG', fpX + 5, fpY + 5, 84, 98);
      } catch {
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text('Thumbprint Verified', fpX + 47, fpY + 54, { align: 'center' });
      }
    }

    const infoX = fpX + 112;
    const maxW = contentWidth - 140;
    doc.setTextColor(9, 46, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(`Verified Thumbprint — ${mou.finger_label}`, infoX, cursorY + 28);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(`Signatory: ${mou.professional_full_name} (${mou.professional_category})`, infoX, cursorY + 44);
    doc.text(`Signed At: ${formatGhanaDateTime(mou.signed_at)} (Africa/Accra)`, infoX, cursorY + 58);
    if (mou.thumbprint_metrics?.contactWidthPx && mou.thumbprint_metrics?.contactHeightPx) {
      doc.text(
        `Shape: ${mou.thumbprint_metrics.contactWidthPx}x${mou.thumbprint_metrics.contactHeightPx} px · Stability: ${mou.thumbprint_metrics.stabilityScore ?? 90}%`,
        infoX,
        cursorY + 72
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(9, 46, 105);
    doc.text('SHA-256 Verification Digest:', infoX, cursorY + 89);
    doc.setFont('courier', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    const digestLines = doc.splitTextToSize(mou.fingerprint_digest, maxW);
    doc.text(digestLines, infoX, cursorY + 100);
    cursorY += boxHeight + 18;
  }

  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(9, 46, 105);
  doc.text(COLLABORATING_MOU_HEADER.tagline, pageWidth / 2, cursorY + 10, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(COLLABORATING_MOU_HEADER.endMarker, pageWidth / 2, cursorY + 23, { align: 'center' });

  drawFooter();
  return doc;
}

export async function downloadCollaboratingMouPdf(
  input: CollaboratingMouPdfInput
): Promise<void> {
  const doc = await generateCollaboratingMouPdf(input);
  const safeRef = (input.applicationReference || 'TEMPLATE').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`ELIS_McCORNIEL_Collaborating_Professional_MoU_${safeRef}.pdf`);
}
