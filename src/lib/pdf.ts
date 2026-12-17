import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency } from './calculations';

export interface QuotationPdfPayload {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  quotationNumber: string;
  versionLabel: string;
  issuedDate: string;
  validityDate: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  customerAddress?: string | null;
  projectTitle: string;
  projectDescription: string;
  currencyCode: string;
  items: Array<{
    item_name: string;
    category_name: string;
    unit_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
  materialsSubtotal: number;
  labourCost: number;
  fabricationCost: number;
  installationCost: number;
  otherCosts: number;
  otherCostsDescription?: string | null;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paymentTerms: string;
  termsConditions: string;
}

export function generateQuotationPdf(payload: QuotationPdfPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const steelBlue: [number, number, number] = [49, 91, 125];
  const charcoal: [number, number, number] = [30, 41, 59];

  // Header band
  doc.setFillColor(...steelBlue);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(payload.companyName || 'Aluminium & Glass Company', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    [payload.companyAddress, payload.companyPhone, payload.companyEmail].filter(Boolean).join('  |  '),
    14,
    22,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('OFFICIAL QUOTATION', 196, 15, { align: 'right' });
  doc.setFontSize(10);
  doc.text(payload.versionLabel, 196, 22, { align: 'right' });

  // Customer & Quotation Meta
  doc.setTextColor(...charcoal);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Prepared For:', 14, 44);
  doc.setFont('helvetica', 'normal');
  doc.text(payload.customerName, 14, 50);
  if (payload.customerPhone) doc.text(payload.customerPhone, 14, 55);
  if (payload.customerEmail) doc.text(payload.customerEmail, 14, 60);
  if (payload.customerAddress) doc.text(payload.customerAddress, 14, 65);

  doc.setFont('helvetica', 'bold');
  doc.text('Quotation Details:', 130, 44);
  doc.setFont('helvetica', 'normal');
  doc.text(`Number: ${payload.quotationNumber}`, 130, 50);
  doc.text(`Version: ${payload.versionLabel}`, 130, 55);
  doc.text(`Issued: ${payload.issuedDate}`, 130, 60);
  doc.text(`Valid Until: ${payload.validityDate}`, 130, 65);

  doc.setFont('helvetica', 'bold');
  doc.text(`Project: ${payload.projectTitle}`, 14, 77);
  doc.setFont('helvetica', 'normal');
  const descLines = doc.splitTextToSize(payload.projectDescription || '', 182);
  doc.text(descLines, 14, 83);

  const tableStartY = 86 + descLines.length * 4.5;

  autoTable(doc, {
    startY: tableStartY,
    head: [['Item', 'Category', 'Qty', 'Unit', 'Unit Price', 'Line Total']],
    body: payload.items.map((item) => [
      item.item_name,
      item.category_name,
      String(item.quantity),
      item.unit_name,
      formatCurrency(item.unit_price, payload.currencyCode),
      formatCurrency(item.line_total, payload.currencyCode),
    ]),
    headStyles: { fillColor: steelBlue, textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: {
      2: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;

  const summaryRows: Array<[string, string]> = [
    ['Materials Subtotal', formatCurrency(payload.materialsSubtotal, payload.currencyCode)],
    ['Labour', formatCurrency(payload.labourCost, payload.currencyCode)],
    ['Fabrication', formatCurrency(payload.fabricationCost, payload.currencyCode)],
    ['Installation', formatCurrency(payload.installationCost, payload.currencyCode)],
  ];
  if (payload.otherCosts > 0) {
    summaryRows.push([
      payload.otherCostsDescription || 'Other Project Costs',
      formatCurrency(payload.otherCosts, payload.currencyCode),
    ]);
  }
  if (payload.discountAmount > 0) {
    summaryRows.push(['Discount', `- ${formatCurrency(payload.discountAmount, payload.currencyCode)}`]);
  }
  if (payload.taxAmount > 0) {
    summaryRows.push(['Tax', formatCurrency(payload.taxAmount, payload.currencyCode)]);
  }
  summaryRows.push(['TOTAL PROJECT PRICE', formatCurrency(payload.totalAmount, payload.currencyCode)]);

  autoTable(doc, {
    startY: finalY,
    margin: { left: 112 },
    body: summaryRows,
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 2 },
    columnStyles: {
      0: { fontStyle: 'bold' },
      1: { halign: 'right' },
    },
    didParseCell(data) {
      if (data.row.index === summaryRows.length - 1) {
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const termsY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? finalY + 35) + 10;
  doc.setFontSize(9);
  if (payload.paymentTerms) {
    doc.setFont('helvetica', 'bold');
    doc.text('Payment Terms:', 14, termsY);
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(payload.paymentTerms, 182), 14, termsY + 5);
  }
  if (payload.termsConditions) {
    const tcY = termsY + (payload.paymentTerms ? 18 : 0);
    doc.setFont('helvetica', 'bold');
    doc.text('Terms & Conditions:', 14, tcY);
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(payload.termsConditions, 182), 14, tcY + 5);
  }

  doc.save(`${payload.versionLabel.replace(/\s+/g, '_')}.pdf`);
}

export function generateReceiptPdf(params: {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  receiptNumber: string;
  paymentDate: string;
  customerName: string;
  projectOrQuotation: string;
  method: string;
  referenceNumber: string;
  amount: number;
  currencyCode: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  doc.setFillColor(49, 91, 125);
  doc.rect(0, 0, 148, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(params.companyName || 'Payment Receipt', 10, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`OFFICIAL PAYMENT RECEIPT  |  ${params.receiptNumber}`, 10, 19);

  doc.setTextColor(30, 41, 59);
  autoTable(doc, {
    startY: 34,
    body: [
      ['Receipt Number', params.receiptNumber],
      ['Date Verified', params.paymentDate],
      ['Customer', params.customerName],
      ['Applied To', params.projectOrQuotation],
      ['Payment Method', params.method.replace('_', ' ').toUpperCase()],
      ['Reference', params.referenceNumber || '—'],
      ['Amount Paid', formatCurrency(params.amount, params.currencyCode)],
    ],
    styles: { fontSize: 9.5, cellPadding: 3.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45 } },
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text([params.companyAddress, params.companyPhone].filter(Boolean).join(' · '), 10, 195);
  doc.save(`${params.receiptNumber}.pdf`);
}

export function generateReportPdf(title: string, columns: string[], rows: string[][]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(49, 91, 125);
  doc.text(title, 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toISOString()}`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [columns],
    body: rows,
    headStyles: { fillColor: [49, 91, 125], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.5 },
  });

  doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`);
}
