import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { calculateSalaryEstimate, getTodayIST } from "@/lib/utils";

/**
 * Worker self-service overview — strictly scoped to auth.uid() via RLS.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const today = getTodayIST();
  const month = today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-${String(daysInMonth).padStart(2, "0")}`;

  const [profileRes, attRes, advRes, slipRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, employee_code, full_name, pay_type, base_rate, ot_rate, must_change_password")
      .eq("id", user.id)
      .single(),
    supabase
      .from("attendance")
      .select("id, work_date, check_in, check_out, status, ot_hours, edited_by, edit_note")
      .eq("worker_id", user.id)
      .gte("work_date", monthStart)
      .lte("work_date", monthEnd)
      .order("work_date", { ascending: false }),
    supabase
      .from("salary_advances")
      .select("id, amount, mode, advance_date, note, created_at")
      .eq("worker_id", user.id)
      .gte("advance_date", monthStart)
      .lte("advance_date", monthEnd)
      .order("advance_date", { ascending: false }),
    supabase
      .from("salary_slips")
      .select("*")
      .eq("worker_id", user.id)
      .order("month", { ascending: false })
      .limit(6),
  ]);

  const profile = profileRes.data;
  if (!profile) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

  const records = attRes.data ?? [];
  const todayRecord = records.find((r) => r.work_date === today) ?? null;
  const fullDays = records.filter((r) => r.status === "present").length;
  const halfDays = records.filter((r) => r.status === "half_day").length;
  const absentDays = records.filter((r) => r.status === "absent").length;
  const otHours = records.reduce((sum, r) => sum + Number(r.ot_hours ?? 0), 0);
  const advances = (advRes.data ?? []).map((a) => ({ ...a, amount: Number(a.amount) }));
  const advancesTotal = advances.reduce((sum, a) => sum + a.amount, 0);

  const estimate = calculateSalaryEstimate({
    payType: profile.pay_type as "monthly" | "daily",
    baseRate: Number(profile.base_rate),
    otRate: Number(profile.ot_rate),
    fullDays,
    halfDays,
    absentDays,
    otHours,
    advancesTotal,
    daysInMonth,
  });

  return NextResponse.json({
    profile: {
      ...profile,
      base_rate: Number(profile.base_rate),
      ot_rate: Number(profile.ot_rate),
    },
    month,
    todayRecord,
    summary: { fullDays, halfDays, absentDays, otHours, advancesTotal, ...estimate },
    attendance: records,
    advances,
    slips: slipRes.data ?? [],
  });
}
