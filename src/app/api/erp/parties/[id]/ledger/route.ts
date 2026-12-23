import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { LedgerEntry } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { id } = await context.params;

  const [partyRes, billsRes, paymentsRes, purchasesRes, lastRatesRes] = await Promise.all([
    check.supabase.from("parties").select("*").eq("id", id).single(),
    check.supabase
      .from("bills")
      .select("id, bill_number, doc_type, bill_date, total_amount, status, notes")
      .eq("party_id", id)
      .eq("status", "active")
      .order("bill_date", { ascending: true }),
    check.supabase
      .from("payments")
      .select("id, direction, mode, amount, payment_date, note")
      .eq("party_id", id)
      .order("payment_date", { ascending: true }),
    check.supabase
      .from("purchases")
      .select("id, purchase_number, purchase_date, total_amount, notes")
      .eq("party_id", id)
      .order("purchase_date", { ascending: true }),
    check.supabase
      .from("bill_items")
      .select("product_name, rate, unit, bill_date, bills!inner(status)")
      .eq("party_id", id)
      .eq("bills.status", "active")
      .order("bill_date", { ascending: false })
      .limit(30),
  ]);

  if (partyRes.error || !partyRes.data) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }

  const party = partyRes.data;
  const raw: Array<Omit<LedgerEntry, "balance">> = [];

  for (const b of billsRes.data ?? []) {
    const dt = (b.doc_type as string) || "sale";
    if (dt === "estimate" || dt === "challan") continue;
    const amt = Number(b.total_amount);
    raw.push({
      id: `b-${b.id}`,
      date: b.bill_date,
      type: dt === "return" ? "return" : "sale",
      ref: b.bill_number,
      note: b.notes || (dt === "return" ? "Sale Return" : "Sale Bill"),
      debit: dt === "sale" ? amt : 0,
      credit: dt === "return" ? amt : 0,
    });
  }

  for (const p of purchasesRes.data ?? []) {
    raw.push({
      id: `pur-${p.id}`,
      date: p.purchase_date,
      type: "purchase",
      ref: p.purchase_number,
      note: p.notes || "Purchase Bill",
      debit: Number(p.total_amount),
      credit: 0,
    });
  }

  for (const pay of paymentsRes.data ?? []) {
    raw.push({
      id: `pay-${pay.id}`,
      date: pay.payment_date,
      type: pay.direction === "in" ? "payment_in" : "payment_out",
      ref: `${pay.mode.toUpperCase()}`,
      note: pay.note || (pay.direction === "in" ? "Payment Received" : "Payment Paid"),
      debit: 0,
      credit: Number(pay.amount),
    });
  }

  raw.sort((a, b) => a.date.localeCompare(b.date));

  let running = 0;
  const entries: LedgerEntry[] = raw.map((row) => {
    running = Math.round((running + row.debit - row.credit) * 100) / 100;
    return { ...row, balance: running };
  });

  // Deduplicate latest special rates charged to this customer
  const rateMap = new Map<string, { product_name: string; rate: number; unit: string; bill_date: string }>();
  for (const row of lastRatesRes.data ?? []) {
    const key = String(row.product_name);
    if (!rateMap.has(key)) {
      rateMap.set(key, {
        product_name: key,
        rate: Number(row.rate),
        unit: String(row.unit),
        bill_date: String(row.bill_date),
      });
    }
  }

  return NextResponse.json({
    party: { ...party, current_balance: Number(party.current_balance) },
    entries,
    specialRates: Array.from(rateMap.values()),
  });
}
