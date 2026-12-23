import type { SalarySlip } from "./types";

function fmtRs(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface PayslipPdfParams {
  slip: SalarySlip;
  workerName: string;
  employeeCode: string;
  payType: "monthly" | "daily";
  baseRate: number;
}

async function buildPayslipBlob(params: PayslipPdfParams) {
  const { jsPDF } = await import("jspdf");
  const { slip, workerName, employeeCode, payType, baseRate } = params;

  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const w = 148;
  const m = 12;

  doc.setFillColor(107, 62, 38);
  doc.rect(0, 0, w, 26, "F");
  doc.setTextColor(250, 247, 242);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("SHIVAM WOOD WORKS", m, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Salary Slip  |  Apna Nagar, Shelar, Bhiwandi", m, 17);
  doc.text(`Month: ${slip.month}`, w - m, 17, { align: "right" });

  let y = 35;
  doc.setTextColor(28, 25, 23);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`${workerName} (${employeeCode})`, m, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(87, 83, 78);
  y += 6;
  doc.text(
    `Pay Type: ${payType === "monthly" ? "Monthly Salary" : "Daily Wage"} (${fmtRs(baseRate)})`,
    m,
    y
  );
  doc.text(`Status: ${slip.paid_status.toUpperCase()}`, w - m, y, { align: "right" });

  y += 8;
  doc.setFillColor(246, 243, 238);
  doc.roundedRect(m, y, w - m * 2, 18, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(68, 64, 60);
  doc.text(`Full Days: ${slip.full_days}`, m + 5, y + 7);
  doc.text(`Half Days: ${slip.half_days}`, m + 42, y + 7);
  doc.text(`Absent: ${slip.absent_days}`, m + 78, y + 7);
  doc.text(`Overtime: ${slip.ot_hours} hrs`, m + 5, y + 14);

  y += 26;
  const drawRow = (label: string, value: string, bold = false, color?: [number, number, number]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 10.5 : 9.5);
    doc.setTextColor(color ? color[0] : 41, color ? color[1] : 37, color ? color[2] : 36);
    doc.text(label, m, y);
    doc.text(value, w - m, y, { align: "right" });
    y += bold ? 8 : 6.5;
  };

  drawRow("Earned Base Salary", fmtRs(slip.earned_amount));
  drawRow("Overtime Amount", `+ ${fmtRs(slip.ot_amount)}`);
  if (slip.adjustment !== 0) {
    drawRow(
      "Bonus / Adjustment",
      slip.adjustment > 0 ? `+ ${fmtRs(slip.adjustment)}` : `- ${fmtRs(Math.abs(slip.adjustment))}`
    );
  }
  drawRow("Advances (Upad) Deducted", `- ${fmtRs(slip.advances_total)}`, false, [190, 18, 60]);

  doc.setDrawColor(107, 62, 38);
  doc.line(m, y - 2, w - m, y - 2);
  y += 4;
  drawRow("Net Payable", fmtRs(slip.net_payable), true, [15, 118, 110]);

  if (slip.note) {
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(120, 113, 108);
    doc.text(`Note: ${slip.note}`, m, y, { maxWidth: w - m * 2 });
  }

  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108);
  doc.text("Authorized Signatory — Shivam Wood Works", w / 2, 195, { align: "center" });

  return {
    blob: doc.output("blob"),
    filename: `Payslip_${employeeCode}_${slip.month}.pdf`,
  };
}

export async function previewPayslipPdf(params: PayslipPdfParams): Promise<void> {
  const { blob } = await buildPayslipBlob(params);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadPayslipPdf(params: PayslipPdfParams): Promise<void> {
  const { blob, filename } = await buildPayslipBlob(params);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareOrDownloadPayslipPdf(
  params: PayslipPdfParams
): Promise<"shared" | "downloaded"> {
  const { blob, filename } = await buildPayslipBlob(params);
  const file = new File([blob], filename, { type: "application/pdf" });

  if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: `Payslip ${params.slip.month}`, files: [file] });
      return "shared";
    } catch {
      // Fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
