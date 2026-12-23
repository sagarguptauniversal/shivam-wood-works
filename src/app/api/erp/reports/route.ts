import { NextResponse } from "next/server";
import { MONTH_LABELS, type BusinessReportData } from "@/lib/reports";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const yearParam = Number(searchParams.get("year"));
  const year = yearParam >= 2020 && yearParam <= 2100 ? yearParam : new Date().getFullYear();
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  const [billsRes, itemsRes, expensesRes, paymentsRes, partiesRes, slipsRes] = await Promise.all([
    check.supabase
      .from("bills")
      .select("id, party_id, customer_name, bill_date, total_amount, tempo_charge, status")
      .eq("status", "active")
      .gte("bill_date", startDate)
      .lte("bill_date", endDate),
    check.supabase
      .from("bill_items")
      .select("bill_id, product_name, qty, line_total, bill_date, bills!inner(status)")
      .eq("bills.status", "active")
      .gte("bill_date", startDate)
      .lte("bill_date", endDate),
    check.supabase
      .from("expenses")
      .select("amount, expense_date")
      .gte("expense_date", startDate)
      .lte("expense_date", endDate),
    check.supabase
      .from("payments")
      .select("amount, mode, direction, payment_date")
      .eq("direction", "in")
      .gte("payment_date", startDate)
      .lte("payment_date", endDate),
    check.supabase
      .from("parties")
      .select("id, name, current_balance")
      .eq("type", "customer"),
    check.supabase
      .from("salary_slips")
      .select("net_payable, earned_amount, ot_amount, paid_status, month")
      .like("month", `${year}-%`),
  ]);

  const bills = billsRes.data ?? [];
  const items = itemsRes.data ?? [];
  const expenses = expensesRes.data ?? [];
  const payments = paymentsRes.data ?? [];
  const parties = partiesRes.data ?? [];
  const slips = slipsRes.data ?? [];

  // Monthly series
  const monthly = MONTH_LABELS.map((label, idx) => ({
    month: label,
    monthKey: `${year}-${String(idx + 1).padStart(2, "0")}`,
    sales: 0,
    expenses: 0,
    billsCount: 0,
  }));

  let totalSales = 0;
  let totalTempo = 0;
  const partyDueMap = new Map<string, number>();
  for (const p of parties) {
    partyDueMap.set(p.id, Math.max(0, Number(p.current_balance)));
  }

  const custMap = new Map<string, { name: string; revenue: number; billsCount: number; pendingDue: number }>();

  for (const b of bills) {
    const amt = Number(b.total_amount);
    totalSales += amt;
    totalTempo += Number(b.tempo_charge ?? 0);
    const mIdx = Number(String(b.bill_date).slice(5, 7)) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      monthly[mIdx].sales += amt;
      monthly[mIdx].billsCount += 1;
    }

    const key = b.party_id || b.customer_name;
    const prev = custMap.get(key) ?? {
      name: b.customer_name,
      revenue: 0,
      billsCount: 0,
      pendingDue: b.party_id ? (partyDueMap.get(b.party_id) ?? 0) : 0,
    };
    prev.revenue += amt;
    prev.billsCount += 1;
    custMap.set(key, prev);
  }

  let totalExpenses = 0;
  for (const e of expenses) {
    const amt = Number(e.amount);
    totalExpenses += amt;
    const mIdx = Number(String(e.expense_date).slice(5, 7)) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      monthly[mIdx].expenses += amt;
    }
  }

  const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const it of items) {
    const name = String(it.product_name);
    const prev = prodMap.get(name) ?? { name, qty: 0, revenue: 0 };
    prev.qty += Number(it.qty);
    prev.revenue += Number(it.line_total);
    prodMap.set(name, prev);
  }

  const collections = { cash: 0, upi: 0, bank: 0 };
  for (const p of payments) {
    const mode = p.mode as "cash" | "upi" | "bank";
    if (mode in collections) collections[mode] += Number(p.amount);
  }

  const totalSalariesPaid = slips
    .filter((s) => s.paid_status === "paid")
    .reduce((sum, s) => sum + Number(s.earned_amount) + Number(s.ot_amount), 0);

  const totalReceivables = parties.reduce((sum, p) => sum + Math.max(0, Number(p.current_balance)), 0);

  const report: BusinessReportData = {
    year,
    totalSales: Math.round(totalSales),
    totalBills: bills.length,
    totalTempo: Math.round(totalTempo),
    totalExpenses: Math.round(totalExpenses),
    totalSalariesPaid: Math.round(totalSalariesPaid),
    estimatedProfit: Math.round(totalSales - totalExpenses - totalSalariesPaid),
    totalReceivables: Math.round(totalReceivables),
    collections: {
      cash: Math.round(collections.cash),
      upi: Math.round(collections.upi),
      bank: Math.round(collections.bank),
    },
    monthly: monthly.map((m) => ({
      ...m,
      sales: Math.round(m.sales),
      expenses: Math.round(m.expenses),
    })),
    topCustomers: Array.from(custMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8),
    topProducts: Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8),
  };

  return NextResponse.json({ report });
}
