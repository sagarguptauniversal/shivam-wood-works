import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

/**
 * Returns the full All-Staff Monthly Attendance Matrix (workers x days of month).
 */
export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") || getTodayIST().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const start = `${month}-01`;
  const end = `${month}-${String(daysInMonth).padStart(2, "0")}`;

  const [workersRes, attRes, settingsRes] = await Promise.all([
    check.supabase
      .from("profiles")
      .select("id, employee_code, full_name, is_active")
      .eq("role", "worker")
      .order("employee_code", { ascending: true }),
    check.supabase
      .from("attendance")
      .select("*")
      .gte("work_date", start)
      .lte("work_date", end),
    check.supabase
      .from("business_settings")
      .select("weekly_off_day, shift_start_time, shift_end_time, geofence_enabled")
      .eq("id", 1)
      .single(),
  ]);

  return NextResponse.json({
    month,
    daysInMonth,
    weeklyOffDay: settingsRes.data?.weekly_off_day ?? 0,
    workers: workersRes.data ?? [],
    records: attRes.data ?? [],
  });
}
