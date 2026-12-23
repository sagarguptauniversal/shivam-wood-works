import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DaybookEntry } from "@/lib/types";
import { getTodayIST } from "@/lib/utils";

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const today = getTodayIST();
  const from = searchParams.get("from") || today;
  const to = searchParams.get("to") || from;

  const [billsRes, payRes, expRes, advRes, purRes] = await Promise.all([
    check.supabase
      .from("bills")
      .select("id, bill_number, doc_type, customer_name, bill_date, total_amount, status")
      .eq("status", "active")
      .gte("bill_date", from)
      .lte("bill_date", to),
    check.supabase
      .from("payments")
      .select("id, direction, mode, amount, payment_date, note, parties(name)")
      .gte("payment_date", from)
      .lte("payment_date", to),
    check.supabase
      .from("expenses")
      .select("id, category, mode, amount, expense_date, note")
      .gte("expense_date", from)
      .lte("expense_date", to),
    check.supabase
      .from("salary_advances")
      .select("id, mode, amount, advance_date, note, profiles!salary_advances_worker_id_fkey(full_name)")
      .gte("advance_date", from)
      .lte("advance_date", to),
    check.supabase
      .from("purchases")
      .select("id, purchase_number, supplier_name, purchase_date, total_amount")
      .gte("purchase_date", from)
      .lte("purchase_date", to),
  ]);

  const entries: DaybookEntry[] = [];
  const summary = {
    cashIn: 0,
    cashOut: 0,
    upiIn: 0,
    upiOut: 0,
    bankIn: 0,
    bankOut: 0,
    totalSales: 0,
    totalPurchases: 0,
  };

  for (const b of billsRes.data ?? []) {
    const dt = (b.doc_type as string) || "sale";
    if (dt === "estimate" || dt === "challan") continue;
    const amt = Number(b.total_amount);
    if (dt === "sale") summary.totalSales += amt;
    entries.push({
      id: `b-${b.id}`,
      date: b.bill_date,
      kind: dt === "return" ? "return" : "sale",
      title: `${dt === "return" ? "Return" : "Bill"} ${b.bill_number}`,
      subtitle: b.customer_name,
      mode: dt === "return" ? "CREDIT NOTE" : "INVOICE",
      moneyIn: dt === "sale" ? amt : 0,
      moneyOut: dt === "return" ? amt : 0,
    });
  }

  for (const p of payRes.data ?? []) {
    const amt = Number(p.amount);
    const party = p.parties as unknown as { name?: string } | null;
    const mode = p.mode as "cash" | "upi" | "bank";
    if (p.direction === "in") {
      if (mode === "cash") summary.cashIn += amt;
      if (mode === "upi") summary.upiIn += amt;
      if (mode === "bank") summary.bankIn += amt;
    } else {
      if (mode === "cash") summary.cashOut += amt;
      if (mode === "upi") summary.upiOut += amt;
      if (mode === "bank") summary.bankOut += amt;
    }
    entries.push({
      id: `p-${p.id}`,
      date: p.payment_date,
      kind: p.direction === "in" ? "payment_in" : "payment_out",
      title: p.direction === "in" ? "Payment Received" : "Payment Paid",
      subtitle: `${party?.name ?? "Party"}${p.note ? ` · ${p.note}` : ""}`,
      mode: mode.toUpperCase(),
      moneyIn: p.direction === "in" ? amt : 0,
      moneyOut: p.direction === "out" ? amt : 0,
    });
  }

  for (const pur of purRes.data ?? []) {
    const amt = Number(pur.total_amount);
    summary.totalPurchases += amt;
    entries.push({
      id: `pur-${pur.id}`,
      date: pur.purchase_date,
      kind: "purchase",
      title: `Purchase ${pur.purchase_number}`,
      subtitle: pur.supplier_name,
      mode: "BILL",
      moneyIn: 0,
      moneyOut: amt,
    });
  }

  for (const e of expRes.data ?? []) {
    const amt = Number(e.amount);
    const mode = e.mode as "cash" | "upi" | "bank";
    if (mode === "cash") summary.cashOut += amt;
    if (mode === "upi") summary.upiOut += amt;
    if (mode === "bank") summary.bankOut += amt;
    entries.push({
      id: `e-${e.id}`,
      date: e.expense_date,
      kind: "expense",
      title: `Expense · ${e.category}`,
      subtitle: e.note || "Workshop expense",
      mode: mode.toUpperCase(),
      moneyIn: 0,
      moneyOut: amt,
    });
  }

  for (const a of advRes.data ?? []) {
    const amt = Number(a.amount);
    const mode = a.mode as "cash" | "upi" | "bank";
    const prof = a.profiles as unknown as { full_name?: string } | null;
    if (mode === "cash") summary.cashOut += amt;
    if (mode === "upi") summary.upiOut += amt;
    if (mode === "bank") summary.bankOut += amt;
    entries.push({
      id: `a-${a.id}`,
      date: a.advance_date,
      kind: "advance",
      title: "Staff Advance (Upad)",
      subtitle: `${prof?.full_name ?? "Worker"}${a.note ? ` · ${a.note}` : ""}`,
      mode: mode.toUpperCase(),
      moneyIn: 0,
      moneyOut: amt,
    });
  }

  entries.sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({ from, to, summary, entries });
}
