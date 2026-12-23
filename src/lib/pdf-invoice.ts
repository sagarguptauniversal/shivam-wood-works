import type { BillRecord } from "./types";
import { amountToWordsINR, formatDateIN, formatINR } from "./utils";

function fmtPdfAmount(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface InvoicePdfOptions {
  companyName?: string;
  address?: string;
  primaryPhone?: string;
  secondaryPhone?: string;
  upiId?: string | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
  bankIfsc?: string | null;
  bankBranch?: string | null;
  invoiceTerms?: string | null;
  showPrevBalance?: boolean;
  size?: "a4" | "a5";
}

function getDocTitle(bill: BillRecord): string {
  if (bill.gst_enabled && (bill.doc_type ?? "sale") === "sale") return "TAX INVOICE";
  switch (bill.doc_type) {
    case "estimate":
      return "ESTIMATE / QUOTATION";
    case "challan":
      return "DELIVERY CHALLAN";
    case "return":
      return "SALE RETURN / CREDIT NOTE";
    default:
      return "SALE BILL / INVOICE";
  }
}

/**
 * Vyapar-grade branded PDF invoice generator.
 * Lazy-loads jsPDF & qrcode ONLY when user clicks Preview / Download / Share.
 */
export async function generateInvoicePdfBlob(
  bill: BillRecord,
  options: InvoicePdfOptions = {}
): Promise<{ blob: Blob; filename: string }> {
  const { jsPDF } = await import("jspdf");

  const companyName = options.companyName ?? "SHIVAM WOOD WORKS";
  const address = options.address ?? "Apna Nagar, Shelar, Bhiwandi, Maharashtra, India";
  const primaryPhone = options.primaryPhone ?? "9762227392";
  const secondaryPhone = options.secondaryPhone ?? "7798133350";
  const terms =
    options.invoiceTerms ??
    "Goods once sold will not be taken back. Subject to Bhiwandi jurisdiction.";
  const showPrevBalance = options.showPrevBalance ?? true;
  const format = options.size === "a5" ? "a5" : "a4";

  const doc = new jsPDF({ unit: "mm", format });
  const pageWidth = format === "a5" ? 148 : 210;
  const pageHeight = format === "a5" ? 210 : 297;
  const margin = format === "a5" ? 10 : 14;
  const contentWidth = pageWidth - margin * 2;
  const compact = format === "a5";

  // Top Header Strip
  doc.setFillColor(107, 62, 38); // wood-700
  doc.rect(0, 0, pageWidth, compact ? 28 : 34, "F");

  doc.setTextColor(250, 247, 242);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 14 : 18);
  doc.text(companyName.toUpperCase(), margin, compact ? 11 : 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 7.5 : 8.8);
  doc.text("Wooden Household Products & Industrial Components  |  Est. 2000", margin, compact ? 17 : 21);
  doc.text(`${address}  |  Ph: ${primaryPhone} / ${secondaryPhone}`, margin, compact ? 22.5 : 27);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 9 : 11);
  doc.text(getDocTitle(bill), pageWidth - margin, compact ? 11 : 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 8 : 9.5);
  doc.text(`No: ${bill.bill_number}`, pageWidth - margin, compact ? 17 : 21, { align: "right" });
  doc.text(`Date: ${formatDateIN(bill.bill_date)}`, pageWidth - margin, compact ? 22.5 : 27, {
    align: "right",
  });

  let y = compact ? 34 : 42;

  // Bill To Box
  doc.setFillColor(248, 245, 240);
  doc.setDrawColor(234, 226, 214);
  doc.roundedRect(margin, y, contentWidth, compact ? 18 : 22, 2, 2, "FD");

  doc.setTextColor(120, 113, 108);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text(bill.doc_type === "challan" ? "DELIVER TO" : "BILL TO", margin + 4, y + 5.5);

  doc.setTextColor(28, 25, 23);
  doc.setFontSize(compact ? 10 : 11.5);
  doc.text(bill.customer_name, margin + 4, y + 11.5);

  if (bill.customer_phone) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(87, 83, 78);
    doc.text(`Ph: ${bill.customer_phone}${bill.customer_address ? `  |  ${bill.customer_address}` : ""}`, margin + 4, y + (compact ? 16 : 17.5));
  }

  // Status badge on right
  const statusLabel =
    bill.status === "cancelled"
      ? "CANCELLED"
      : bill.doc_type === "estimate"
        ? "ESTIMATE ONLY"
        : bill.doc_type === "challan"
          ? "CHALLAN"
          : bill.payment_status === "paid"
            ? "PAID"
            : bill.payment_status === "partial"
              ? "PARTIAL PAID"
              : "CREDIT / UDHAAR";

  const isAlert =
    bill.status === "cancelled" ||
    (bill.payment_status === "unpaid" && (bill.doc_type ?? "sale") === "sale");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 8 : 9);
  doc.setTextColor(isAlert ? 190 : 15, isAlert ? 18 : 118, isAlert ? 60 : 110);
  doc.text(statusLabel, pageWidth - margin - 4, y + 11.5, { align: "right" });

  y += compact ? 23 : 29;

  // Table Columns
  const colNo = margin + 2.5;
  const colItem = margin + (compact ? 8 : 10);
  const colQty = margin + contentWidth * (compact ? 0.56 : 0.58);
  const colRate = margin + contentWidth * (compact ? 0.72 : 0.73);
  const colDisc = margin + contentWidth * (compact ? 0.83 : 0.84);
  const colAmt = pageWidth - margin - 2.5;

  const hasItemDiscount = bill.items.some((i) => (i.discount_pct ?? 0) > 0);

  doc.setFillColor(62, 34, 20);
  doc.rect(margin, y, contentWidth, 8.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 7 : 8.2);
  doc.text("#", colNo, y + 5.7);
  doc.text("ITEM DESCRIPTION", colItem, y + 5.7);
  doc.text("QTY", colQty, y + 5.7, { align: "right" });
  doc.text("RATE", colRate, y + 5.7, { align: "right" });
  if (hasItemDiscount) doc.text("DISC", colDisc, y + 5.7, { align: "right" });
  doc.text("AMOUNT", colAmt, y + 5.7, { align: "right" });

  y += 8.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 7.8 : 9.2);
  doc.setTextColor(28, 25, 23);

  bill.items.forEach((item, idx) => {
    if (y > pageHeight - 78) {
      doc.addPage();
      y = 18;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(250, 248, 245);
      doc.rect(margin, y, contentWidth, 8.2, "F");
    }

    doc.text(String(idx + 1), colNo, y + 5.5);
    doc.text(item.product_name.slice(0, compact ? 28 : 44), colItem, y + 5.5);
    doc.text(`${item.qty} ${item.unit}`, colQty, y + 5.5, { align: "right" });
    doc.text(fmtPdfAmount(item.rate), colRate, y + 5.5, { align: "right" });
    if (hasItemDiscount) {
      doc.text(item.discount_pct ? `${item.discount_pct}%` : "-", colDisc, y + 5.5, { align: "right" });
    }
    doc.setFont("helvetica", "bold");
    doc.text(fmtPdfAmount(item.line_total), colAmt, y + 5.5, { align: "right" });
    doc.setFont("helvetica", "normal");

    doc.setDrawColor(231, 229, 228);
    doc.line(margin, y + 8.2, pageWidth - margin, y + 8.2);
    y += 8.2;
  });

  // Total Qty row
  const totalQty = bill.items.reduce((s, i) => s + Number(i.qty), 0);
  doc.setFillColor(246, 243, 238);
  doc.rect(margin, y, contentWidth, 7.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 7.5 : 8.5);
  doc.setTextColor(68, 64, 60);
  doc.text(`Total Items: ${bill.items.length}`, colItem, y + 5);
  doc.text(`Total Qty: ${totalQty}`, colQty, y + 5, { align: "right" });
  doc.text(fmtPdfAmount(bill.subtotal), colAmt, y + 5, { align: "right" });
  y += 12;

  // Two-column bottom section: Left = Amount in Words + UPI QR + Bank | Right = Totals + Prev Balance
  const leftWidth = contentWidth * 0.52;
  const rightX = margin + leftWidth + 6;
  const startBottomY = y;

  // Right Totals
  let ry = startBottomY;
  const drawRightRow = (
    label: string,
    value: string,
    bold = false,
    color?: [number, number, number]
  ) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? (compact ? 9 : 10.5) : compact ? 7.8 : 9);
    doc.setTextColor(color ? color[0] : 68, color ? color[1] : 64, color ? color[2] : 60);
    doc.text(label, rightX, ry);
    doc.text(value, colAmt, ry, { align: "right" });
    ry += bold ? 6.8 : 5.5;
  };

  drawRightRow("Subtotal", fmtPdfAmount(bill.subtotal));
  if (bill.tempo_charge > 0) drawRightRow("Tempo / Bhada", fmtPdfAmount(bill.tempo_charge));
  if (bill.discount_amount > 0) drawRightRow("Discount", `- ${fmtPdfAmount(bill.discount_amount)}`);
  if (bill.round_off && bill.round_off !== 0) {
    drawRightRow("Round Off", `${bill.round_off > 0 ? "+" : ""}${fmtPdfAmount(bill.round_off)}`);
  }
  if (bill.gst_enabled && bill.gst_amount > 0) drawRightRow("GST", fmtPdfAmount(bill.gst_amount));

  doc.setDrawColor(107, 62, 38);
  doc.setLineWidth(0.45);
  doc.line(rightX, ry - 1.8, colAmt, ry - 1.8);
  ry += 2.8;

  drawRightRow("Invoice Total", fmtPdfAmount(bill.total_amount), true, [28, 25, 23]);

  const balanceDue = Math.max(0, bill.total_amount - bill.paid_amount);
  if ((bill.doc_type ?? "sale") === "sale" || bill.doc_type === "return") {
    drawRightRow("Received", fmtPdfAmount(bill.paid_amount), false, [15, 118, 110]);
    drawRightRow(
      "Current Due",
      fmtPdfAmount(balanceDue),
      true,
      balanceDue > 0 ? [190, 18, 60] : [15, 118, 110]
    );

    if (showPrevBalance && (bill.prev_balance ?? 0) !== 0) {
      const prevBal = bill.prev_balance ?? 0;
      const totalCombined =
        bill.doc_type === "return"
          ? prevBal - balanceDue
          : prevBal + balanceDue;
      doc.setDrawColor(214, 211, 209);
      doc.line(rightX, ry - 1.8, colAmt, ry - 1.8);
      ry += 2.2;
      drawRightRow("Previous Balance", fmtPdfAmount(prevBal), false, [87, 83, 78]);
      drawRightRow(
        "Total Outstanding",
        fmtPdfAmount(Math.max(0, totalCombined)),
        true,
        totalCombined > 0 ? [190, 18, 60] : [15, 118, 110]
      );
    }
  }

  // Left: Amount in Words + UPI QR Code + Bank Details
  let ly = startBottomY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 7 : 7.8);
  doc.setTextColor(120, 113, 108);
  doc.text("AMOUNT IN WORDS", margin, ly);
  ly += 4.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 7.5 : 8.5);
  doc.setTextColor(28, 25, 23);
  const wordsLines = doc.splitTextToSize(amountToWordsINR(bill.total_amount), leftWidth);
  doc.text(wordsLines, margin, ly);
  ly += wordsLines.length * 4 + 3;

  // Dynamic UPI QR Code if UPI ID configured
  const upiId = options.upiId?.trim();
  if (upiId && (bill.doc_type ?? "sale") === "sale" && balanceDue > 0) {
    try {
      const QRCode = (await import("qrcode")).default;
      const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
        companyName
      )}&am=${balanceDue.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Bill ${bill.bill_number}`)}`;
      const qrDataUrl = await QRCode.toDataURL(upiUri, { margin: 1, width: 140 });
      const qrSize = compact ? 18 : 23;
      doc.addImage(qrDataUrl, "PNG", margin, ly, qrSize, qrSize);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(compact ? 7 : 8);
      doc.setTextColor(15, 118, 110);
      doc.text("Scan & Pay via UPI", margin + qrSize + 3, ly + 5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(compact ? 6.8 : 7.6);
      doc.setTextColor(87, 83, 78);
      doc.text(upiId, margin + qrSize + 3, ly + 9.5);
      doc.text(fmtPdfAmount(balanceDue), margin + qrSize + 3, ly + 14);
      ly += qrSize + 4;
    } catch {
      // Skip QR gracefully if generation fails
    }
  }

  // Bank Details
  if (options.bankName || options.bankAccountNo) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(120, 113, 108);
    doc.text("BANK DETAILS", margin, ly);
    ly += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(compact ? 6.8 : 7.8);
    doc.setTextColor(68, 64, 60);
    if (options.bankName) {
      doc.text(`Bank: ${options.bankName}`, margin, ly);
      ly += 3.8;
    }
    if (options.bankAccountNo) {
      doc.text(`A/C: ${options.bankAccountNo}`, margin, ly);
      ly += 3.8;
    }
    if (options.bankIfsc) {
      doc.text(`IFSC: ${options.bankIfsc}${options.bankBranch ? ` (${options.bankBranch})` : ""}`, margin, ly);
      ly += 3.8;
    }
  }

  y = Math.max(ly, ry) + 6;
  if (bill.notes) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(compact ? 7 : 8);
    doc.setTextColor(87, 83, 78);
    doc.text(`Note: ${bill.notes}`, margin, y, { maxWidth: contentWidth });
  }

  // Bottom Terms + Authorized Signatory
  const footerY = pageHeight - (compact ? 26 : 32);
  doc.setDrawColor(231, 229, 228);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 6.8 : 7.5);
  doc.setTextColor(120, 113, 108);
  doc.text("TERMS & CONDITIONS", margin, footerY + 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 6.5 : 7.5);
  doc.text(doc.splitTextToSize(terms, contentWidth * 0.6), margin, footerY + 9);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(compact ? 7 : 8.2);
  doc.setTextColor(62, 34, 20);
  doc.text(`For ${companyName}`, colAmt, footerY + 5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(compact ? 6.8 : 7.5);
  doc.setTextColor(120, 113, 108);
  doc.text("Authorized Signatory", colAmt, footerY + (compact ? 17 : 21), { align: "right" });

  const safeNum = bill.bill_number.replace(/[^a-zA-Z0-9-]/g, "_");
  const filename = `${safeNum}_${bill.customer_name.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 20)}.pdf`;
  return { blob: doc.output("blob"), filename };
}

export async function downloadInvoicePdf(
  bill: BillRecord,
  options?: InvoicePdfOptions
): Promise<void> {
  const { blob, filename } = await generateInvoicePdfBlob(bill, options);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function previewInvoicePdf(
  bill: BillRecord,
  options?: InvoicePdfOptions
): Promise<void> {
  const { blob } = await generateInvoicePdfBlob(bill, options);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function shareOrDownloadInvoicePdf(
  bill: BillRecord,
  options?: InvoicePdfOptions
): Promise<"shared" | "downloaded"> {
  const { blob, filename } = await generateInvoicePdfBlob(bill, options);
  const balanceDue = Math.max(0, bill.total_amount - bill.paid_amount);
  const summaryText =
    `Shivam Wood Works — ${bill.bill_number}\n` +
    `Date: ${formatDateIN(bill.bill_date)}\n` +
    `Total: ${formatINR(bill.total_amount)}\n` +
    `Paid: ${formatINR(bill.paid_amount)}\n` +
    `Balance Due: ${formatINR(balanceDue)}`;

  const file = new File([blob], filename, { type: "application/pdf" });

  if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: bill.bill_number, text: summaryText, files: [file] });
      return "shared";
    } catch {
      // Fall back to download
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
