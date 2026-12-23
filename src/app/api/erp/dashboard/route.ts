import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const today = getTodayIST();

  const [todayBillsRes, partiesRes, lowStockRes, ordersRes, attRes, workersRes] = await Promise.all([
    check.supabase
      .from("bills")
      .select("total_amount")
      .eq("bill_date", today)
      .eq("status", "active"),
    check.supabase
      .from("parties")
      .select("current_balance")
      .eq("type", "customer")
      .gt("current_balance", 0),
    check.supabase
      .from("products")
      .select("id, stock_qty, low_stock_alert, public_stock_override"),
    check.supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "ready"]),
    check.supabase
      .from("attendance")
      .select("id", { count: "exact", head: true })
      .eq("work_date", today)
      .in("status", ["present", "half_day"]),
    check.supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "worker")
      .eq("is_active", true),
  ]);

  const salesToday = (todayBillsRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.total_amount),
    0
  );
  const pendingUdhaar = (partiesRes.data ?? []).reduce(
    (sum, r) => sum + Number(r.current_balance),
    0
  );
  const lowStockCount = (lowStockRes.data ?? []).filter(
    (p) => p.public_stock_override !== "made_to_order" && Number(p.stock_qty) <= Number(p.low_stock_alert)
  ).length;

  return NextResponse.json({
    salesToday,
    billsTodayCount: todayBillsRes.data?.length ?? 0,
    pendingUdhaar,
    lowStockCount,
    pendingOrdersCount: ordersRes.count ?? 0,
    presentCount: attRes.count ?? 0,
    totalWorkers: workersRes.count ?? 0,
  });
}
