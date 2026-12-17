import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function num(v) {
  return Number(v || 0).toFixed(2);
}

export function downloadInvoicePDF({ invoice, items, settings }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const company = settings?.company_name || 'BlueFlame LPG & Power Solutions';

  // Blue header banner
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(company, 14, 14);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(settings?.tagline || 'Authorized LPG Gas & Battery Distributor', 14, 20);
  doc.text(
    `GSTIN: ${settings?.gstin || '-'} | Phone: ${settings?.phone || '-'}`,
    14,
    26
  );

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', 196, 15, { align: 'right' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.invoice_number, 196, 21, { align: 'right' });
  doc.text(new Date(invoice.created_at).toLocaleDateString('en-IN'), 196, 26, { align: 'right' });

  // Customer & Billing Details
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill To:', 14, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.customer_name || 'Walk-in Customer', 14, 48);
  if (invoice.customer_phone) doc.text(`Phone: ${invoice.customer_phone}`, 14, 53);
  if (invoice.customer_gstin) doc.text(`GSTIN: ${invoice.customer_gstin}`, 14, 58);
  if (invoice.customer_address) doc.text(`Address: ${invoice.customer_address}`, 14, 63);

  doc.setFont('helvetica', 'bold');
  doc.text('Payment Info:', 135, 42);
  doc.setFont('helvetica', 'normal');
  doc.text(`Mode: ${String(invoice.payment_method).toUpperCase()}`, 135, 48);
  doc.text(`Status: ${String(invoice.payment_status).toUpperCase()}`, 135, 53);
  if (invoice.upi_reference) doc.text(`UPI Ref: ${invoice.upi_reference}`, 135, 58);

  const tableRows = items.map((item, idx) => [
    idx + 1,
    item.product_name +
      (item.serial_number ? `\nS/N: ${item.serial_number}` : '') +
      (item.empty_returned_qty > 0 ? `\nEmpty Ret: ${item.empty_returned_qty}` : ''),
    item.hsn_code || '-',
    item.quantity,
    `Rs. ${num(item.unit_price)}`,
    `${num(item.gst_rate)}%`,
    `Rs. ${num(item.gst_amount)}`,
    `Rs. ${num(item.line_total)}`,
  ]);

  autoTable(doc, {
    startY: 70,
    head: [['#', 'Product / Description', 'HSN', 'Qty', 'Rate', 'GST%', 'GST Amt', 'Total']],
    body: tableRows,
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { cellWidth: 10 },
      2: { cellWidth: 20 },
      3: { cellWidth: 12, halign: 'right' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 15, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 25, halign: 'right' },
    },
  });

  const finalY = doc.lastAutoTable.finalY + 8;
  doc.setFontSize(9.5);
  doc.text('Subtotal:', 140, finalY);
  doc.text(`Rs. ${num(invoice.subtotal)}`, 196, finalY, { align: 'right' });

  doc.text('Discount:', 140, finalY + 6);
  doc.text(`- Rs. ${num(invoice.discount_amount)}`, 196, finalY + 6, { align: 'right' });

  doc.text('CGST:', 140, finalY + 12);
  doc.text(`Rs. ${num(invoice.cgst_amount)}`, 196, finalY + 12, { align: 'right' });

  doc.text('SGST:', 140, finalY + 18);
  doc.text(`Rs. ${num(invoice.sgst_amount)}`, 196, finalY + 18, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(29, 78, 216);
  doc.text('Grand Total:', 140, finalY + 26);
  doc.text(`Rs. ${num(invoice.total_amount)}`, 196, finalY + 26, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Paid Amount:', 140, finalY + 33);
  doc.text(`Rs. ${num(invoice.paid_amount)}`, 196, finalY + 33, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('Balance Due:', 140, finalY + 39);
  doc.text(`Rs. ${num(invoice.balance_amount)}`, 196, finalY + 39, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(100, 116, 139);
  doc.text('Thank you for your business! Subject to local jurisdiction.', 14, 282);

  doc.save(`${invoice.invoice_number}.pdf`);
}

export function downloadReportPDF({ period, summary, invoices }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`Sales & GST Report (${String(period).toUpperCase()})`, 14, 15);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Invoices: ${summary.invoice_count} | Total Sales: Rs. ${num(summary.total_sales)} | GST: Rs. ${num(summary.gst_total)} | Collected: Rs. ${num(summary.total_collected)} | Pending: Rs. ${num(summary.total_pending)}`,
    14,
    34
  );

  autoTable(doc, {
    startY: 40,
    head: [['Invoice #', 'Customer', 'Date', 'Mode', 'Status', 'GST', 'Total', 'Balance']],
    body: invoices.map((inv) => [
      inv.invoice_number,
      inv.customer_name,
      new Date(inv.created_at).toLocaleDateString('en-IN'),
      String(inv.payment_method).toUpperCase(),
      String(inv.payment_status).toUpperCase(),
      `Rs. ${num(inv.gst_amount)}`,
      `Rs. ${num(inv.total_amount)}`,
      `Rs. ${num(inv.balance_amount)}`,
    ]),
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
  });

  doc.save(`sales-report-${period}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
