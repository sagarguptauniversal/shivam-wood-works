import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDateIN(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatTimeIN(dateInput: string | Date | null): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function calculateWorkedHours(checkIn: string | null, checkOut: string | null): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn).getTime();
  const end = new Date(checkOut).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round(((end - start) / (1000 * 60 * 60)) * 100) / 100;
}

export function calculateSalaryEstimate(params: {
  payType: "monthly" | "daily";
  baseRate: number;
  otRate: number;
  fullDays: number;
  halfDays: number;
  absentDays: number;
  otHours: number;
  advancesTotal: number;
  daysInMonth?: number;
  adjustment?: number;
}) {
  const {
    payType,
    baseRate,
    otRate,
    fullDays,
    halfDays,
    absentDays,
    otHours,
    advancesTotal,
    daysInMonth = 30,
    adjustment = 0,
  } = params;

  const perDay = payType === "monthly" ? baseRate / daysInMonth : baseRate;
  const earnedBase =
    payType === "monthly"
      ? Math.max(0, baseRate - absentDays * perDay - halfDays * 0.5 * perDay)
      : fullDays * baseRate + halfDays * 0.5 * baseRate;

  const otAmount = Math.round(otHours * otRate * 100) / 100;
  const earnedAmount = Math.round(earnedBase * 100) / 100;
  const netPayable = Math.round((earnedAmount + otAmount - advancesTotal + adjustment) * 100) / 100;

  return { earnedAmount, otAmount, netPayable };
}

/**
 * Maps a human-friendly Employee ID (e.g. SWW-001) to a deterministic synthetic auth email.
 */
export function employeeCodeToEmail(employeeCode: string): string {
  const normalized = employeeCode.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `${normalized}@staff.shivamwoodworks.local`;
}

export function looksLikeEmployeeCode(input: string): boolean {
  const trimmed = input.trim();
  return !trimmed.includes("@") && /^sww-\d+$/i.test(trimmed);
}

/**
 * Converts an INR amount into clean Indian words (Thousand / Lakh / Crore) for Vyapar-style invoices.
 */
export function amountToWordsINR(amount: number): string {
  const rounded = Math.round(Math.max(0, amount));
  if (rounded === 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? `${ones[h]} Hundred${rem ? " " : ""}` : ""}${rem ? twoDigits(rem) : ""}`;
  };

  let n = rounded;
  const parts: string[] = [];

  const crore = Math.floor(n / 10_000_000);
  if (crore) {
    parts.push(`${twoDigits(crore)} Crore`);
    n %= 10_000_000;
  }
  const lakh = Math.floor(n / 100_000);
  if (lakh) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    n %= 100_000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    n %= 1000;
  }
  if (n > 0) {
    parts.push(threeDigits(n));
  }

  return `Rupees ${parts.join(" ").trim()} Only`;
}
