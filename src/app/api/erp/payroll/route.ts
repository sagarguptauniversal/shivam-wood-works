import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { calculateSalaryEstimate, getTodayIST } from "@/lib/utils";

const slipSchema = z.object({
  worker_id: z.string().uuid().optional(),
  bulk_all: z.boolean().optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  bonus_amount: z.coerce.number().min(0).default(0),
  deduction_amount: z.coerce.number().min(0).default(0),
  workflow_status: z.enum(["draft", "approved", "paid"]).default("draft"),
  paid_amount: z.coerce.number().min(0).default(0),
  payment_mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  note: z.string().trim().max(250).optional(),
  log_to_daybook: z.boolean().default(true),
});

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

  const prevDate = new Date(y, m - 2, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;

  const [workersRes, attRes, advRes, slipsRes, prevSlipsRes] = await Promise.all([
    check.supabase
      .from("profiles")
      .select("id, employee_code, full_name, phone, pay_type, base_rate, ot_rate")
      .eq("role", "worker")
      .eq("is_active", true)
      .order("employee_code", { ascending: true }),
    check.supabase
      .from("attendance")
      .select("worker_id, status, ot_hours, is_late")
      .gte("work_date", start)
      .lte("work_date", end),
    check.supabase
      .from("salary_advances")
      .select("worker_id, amount")
      .gte("advance_date", start)
      .lte("advance_date", end),
    check.supabase.from("salary_slips").select("*").eq("month", month),
    check.supabase
      .from("salary_slips")
      .select("worker_id, carry_forward_out")
      .eq("month", prevMonth),
  ]);

  const slipsByWorker = new Map((slipsRes.data ?? []).map((s) => [s.worker_id, s]));
  const prevCarryByWorker = new Map(
    (prevSlipsRes.data ?? []).map((s) => [s.worker_id, Number(s.carry_forward_out ?? 0)])
  );

  const summaries = (workersRes.data ?? []).map((w) => {
    const wAtt = (attRes.data ?? []).filter((a) => a.worker_id === w.id);
    const fullDays = wAtt.filter((a) => a.status === "present").length;
    const halfDays = wAtt.filter((a) => a.status === "half_day").length;
    const absentDays = wAtt.filter((a) => a.status === "absent").length;
    const lateCount = wAtt.filter((a) => a.is_late).length;
    const otHours = wAtt.reduce((sum, a) => sum + Number(a.ot_hours ?? 0), 0);
    const advancesTotal = (advRes.data ?? [])
      .filter((a) => a.worker_id === w.id)
      .reduce((sum, a) => sum + Number(a.amount), 0);

    const existing = slipsByWorker.get(w.id);
    const carryIn = existing ? Number(existing.carry_forward_in ?? 0) : prevCarryByWorker.get(w.id) ?? 0;
    const bonus = Number(existing?.bonus_amount ?? 0);
    const deduction = Number(existing?.deduction_amount ?? 0);

    const calc = calculateSalaryEstimate({
      payType: w.pay_type as "monthly" | "daily",
      baseRate: Number(w.base_rate),
      otRate: Number(w.ot_rate),
      fullDays,
      halfDays,
      absentDays,
      otHours,
      advancesTotal: advancesTotal + carryIn,
      daysInMonth,
      adjustment: bonus - deduction,
    });

    const net = existing ? Number(existing.net_payable) : Math.max(0, calc.netPayable);
    const carryOut = existing
      ? Number(existing.carry_forward_out ?? 0)
      : calc.netPayable < 0
        ? Math.abs(calc.netPayable)
        : 0;

    return {
      worker_id: w.id,
      employee_code: w.employee_code,
      worker_name: w.full_name,
      phone: w.phone,
      pay_type: w.pay_type,
      base_rate: Number(w.base_rate),
      ot_rate: Number(w.ot_rate),
      month,
      full_days: fullDays,
      half_days: halfDays,
      absent_days: absentDays,
      late_count: lateCount,
      ot_hours: otHours,
      advances_total: advancesTotal,
      carry_forward_in: carryIn,
      carry_forward_out: carryOut,
      bonus_amount: bonus,
      deduction_amount: deduction,
      earned_amount: existing ? Number(existing.earned_amount) : calc.earnedAmount,
      ot_amount: existing ? Number(existing.ot_amount) : calc.otAmount,
      adjustment: bonus - deduction,
      net_payable: net,
      paid_amount: Number(existing?.paid_amount ?? (existing?.paid_status === "paid" ? net : 0)),
      payment_mode: existing?.payment_mode ?? "cash",
      workflow_status: existing?.workflow_status ?? (existing?.paid_status === "paid" ? "paid" : "draft"),
      paid_status: existing?.paid_status ?? "pending",
      paid_at: existing?.paid_at ?? null,
      note: existing?.note ?? null,
      id: existing?.id ?? `draft-${w.id}`,
    };
  });

  return NextResponse.json({ month, summaries });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = slipSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payroll payload" }, { status: 400 });
  }

  // Bulk "Generate All Slips" for the month
  if (parsed.data.bulk_all) {
    const { data: workers } = await check.supabase
      .from("profiles")
      .select("id")
      .eq("role", "worker")
      .eq("is_active", true);

    const results = [];
    for (const w of workers ?? []) {
      const { data: slip } = await check.supabase.rpc("upsert_salary_slip_v2", {
        p_worker_id: w.id,
        p_month: parsed.data.month,
        p_bonus: 0,
        p_deduction: 0,
        p_workflow_status: "draft",
        p_paid_amount: 0,
        p_payment_mode: "cash",
        p_note: null,
        p_log_to_daybook: false,
      });
      if (slip) results.push(slip);
    }
    return NextResponse.json({ generated: results.length });
  }

  if (!parsed.data.worker_id) {
    return NextResponse.json({ error: "worker_id is required" }, { status: 400 });
  }

  let { data: slip, error } = await check.supabase.rpc("upsert_salary_slip_v2", {
    p_worker_id: parsed.data.worker_id,
    p_month: parsed.data.month,
    p_bonus: parsed.data.bonus_amount,
    p_deduction: parsed.data.deduction_amount,
    p_workflow_status: parsed.data.workflow_status,
    p_paid_amount: parsed.data.paid_amount,
    p_payment_mode: parsed.data.payment_mode,
    p_note: parsed.data.note ?? null,
    p_log_to_daybook: parsed.data.log_to_daybook,
  });

  // Fallback to v1 RPC if migration 0005 hasn't been applied yet
  if (error && error.message.includes("upsert_salary_slip_v2")) {
    const fallback = await check.supabase.rpc("upsert_salary_slip_atomic", {
      p_worker_id: parsed.data.worker_id,
      p_month: parsed.data.month,
      p_adjustment: parsed.data.bonus_amount - parsed.data.deduction_amount,
      p_note: parsed.data.note ?? null,
      p_mark_paid: parsed.data.workflow_status === "paid",
    });
    slip = fallback.data;
    error = fallback.error;
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ slip });
}
