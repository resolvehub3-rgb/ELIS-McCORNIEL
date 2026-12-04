import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function exportTableToExcel(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, string | number | boolean | null | undefined>>
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportReportToPdf(params: {
  title: string;
  subtitle?: string;
  filename: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  companyName?: string;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const company = params.companyName || 'ELIS-McCORNIEL CONSULT LTD';

  doc.setFillColor(243, 247, 250);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 64, doc.internal.pageSize.getWidth(), 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 46, 105);
  doc.setFontSize(15);
  doc.text(company, 40, 30);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(7, 157, 139);
  doc.text(params.title, 40, 48);
  doc.setFont('helvetica', 'normal');

  if (params.subtitle) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.text(params.subtitle, 40, 88);
  }

  autoTable(doc, {
    startY: params.subtitle ? 104 : 88,
    head: [params.headers],
    body: params.rows,
    styles: { fontSize: 8.5, cellPadding: 6 },
    headStyles: { fillColor: [7, 157, 139], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [243, 247, 250] },
  });

  doc.save(`${params.filename}.pdf`);
}

export function exportInvoiceOrReceiptPdf(params: {
  documentType: 'INVOICE' | 'OFFICIAL RECEIPT';
  referenceNumber: string;
  companyName: string;
  companyAddress?: string | null;
  companyPhone?: string | null;
  patientName: string;
  issueDate: string;
  paymentMethod?: string;
  currency: string;
  lines: Array<{ description: string; unit: string; qty: number; unitPrice: number; total: number }>;
  totalAmount: number;
  amountPaid: number;
  notes?: string | null;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFillColor(243, 247, 250);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 82, 'F');
  doc.setFillColor(9, 46, 105);
  doc.rect(0, 78, doc.internal.pageSize.getWidth(), 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 46, 105);
  doc.setFontSize(15);
  doc.text(params.companyName, 40, 32);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(
    [params.companyAddress, params.companyPhone].filter(Boolean).join(' · ') || 'Healthcare Management Platform',
    40,
    49
  );

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(7, 157, 139);
  doc.setFontSize(12);
  doc.text(`${params.documentType}: ${params.referenceNumber}`, 40, 68);
  doc.setFont('helvetica', 'normal');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Patient / Responsible Account: ${params.patientName}`, 40, 110);
  doc.text(`Date: ${params.issueDate}`, 40, 126);
  if (params.paymentMethod) {
    doc.text(`Payment Method: ${params.paymentMethod.replace('_', ' ').toUpperCase()}`, 40, 142);
  }

  autoTable(doc, {
    startY: params.paymentMethod ? 162 : 148,
    head: [['Description', 'Unit', 'Qty', `Unit Price (${params.currency})`, `Total (${params.currency})`]],
    body: params.lines.map((l) => [
      l.description,
      l.unit,
      String(l.qty),
      l.unitPrice.toFixed(2),
      l.total.toFixed(2),
    ]),
    headStyles: { fillColor: [7, 157, 139], textColor: [255, 255, 255] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 260;
  doc.setFontSize(11);
  doc.text(`Total Amount: ${params.currency} ${params.totalAmount.toFixed(2)}`, 40, finalY + 28);
  doc.text(`Amount Paid: ${params.currency} ${params.amountPaid.toFixed(2)}`, 40, finalY + 46);
  doc.text(
    `Outstanding Balance: ${params.currency} ${Math.max(0, params.totalAmount - params.amountPaid).toFixed(2)}`,
    40,
    finalY + 64
  );

  if (params.notes) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Notes: ${params.notes}`, 40, finalY + 90);
  }

  doc.save(`${params.referenceNumber}.pdf`);
}
