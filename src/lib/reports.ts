export interface ReportMonthlyPoint {
  month: string; // e.g. "Jan"
  monthKey: string; // e.g. "2026-01"
  sales: number;
  expenses: number;
  billsCount: number;
}

export interface ReportTopCustomer {
  name: string;
  revenue: number;
  billsCount: number;
  pendingDue: number;
}

export interface ReportTopProduct {
  name: string;
  qty: number;
  revenue: number;
}

export interface BusinessReportData {
  year: number;
  totalSales: number;
  totalBills: number;
  totalTempo: number;
  totalExpenses: number;
  totalSalariesPaid: number;
  estimatedProfit: number;
  totalReceivables: number;
  collections: {
    cash: number;
    upi: number;
    bank: number;
  };
  monthly: ReportMonthlyPoint[];
  topCustomers: ReportTopCustomer[];
  topProducts: ReportTopProduct[];
}

export const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Shared CSV download helper (Excel-compatible UTF-8 BOM).
 */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? "");
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv =
    "\uFEFF" +
    [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
