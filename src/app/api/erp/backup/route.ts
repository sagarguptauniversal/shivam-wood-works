import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

/**
 * Full Owner-Only JSON Backup Export.
 * Explicitly excludes encrypted temporary passwords (temp_password_enc) for safety.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const [
    settingsRes,
    profilesRes,
    productsRes,
    movementsRes,
    partiesRes,
    billsRes,
    billItemsRes,
    paymentsRes,
    ordersRes,
    orderItemsRes,
    expensesRes,
    attendanceRes,
    advancesRes,
    slipsRes,
  ] = await Promise.all([
    check.supabase.from("business_settings").select("*"),
    check.supabase
      .from("profiles")
      .select("id, role, employee_code, full_name, phone, pay_type, base_rate, ot_rate, is_active, joined_at, created_at"),
    check.supabase.from("products").select("*"),
    check.supabase.from("stock_movements").select("*"),
    check.supabase.from("parties").select("*"),
    check.supabase.from("bills").select("*"),
    check.supabase.from("bill_items").select("*"),
    check.supabase.from("payments").select("*"),
    check.supabase.from("orders").select("*"),
    check.supabase.from("order_items").select("*"),
    check.supabase.from("expenses").select("*"),
    check.supabase.from("attendance").select("*"),
    check.supabase.from("salary_advances").select("*"),
    check.supabase.from("salary_slips").select("*"),
  ]);

  const backup = {
    exported_at: new Date().toISOString(),
    app: "Shivam Wood Works ERP",
    version: "1.0",
    data: {
      business_settings: settingsRes.data ?? [],
      profiles: profilesRes.data ?? [],
      products: productsRes.data ?? [],
      stock_movements: movementsRes.data ?? [],
      parties: partiesRes.data ?? [],
      bills: billsRes.data ?? [],
      bill_items: billItemsRes.data ?? [],
      payments: paymentsRes.data ?? [],
      orders: ordersRes.data ?? [],
      order_items: orderItemsRes.data ?? [],
      expenses: expensesRes.data ?? [],
      attendance: attendanceRes.data ?? [],
      salary_advances: advancesRes.data ?? [],
      salary_slips: slipsRes.data ?? [],
    },
  };

  const filename = `shivam_wood_works_backup_${getTodayIST()}.json`;
  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
