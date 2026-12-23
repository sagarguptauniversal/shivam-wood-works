import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptTempPassword } from "@/lib/crypto";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

const patchEmployeeSchema = z.object({
  full_name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  emergency_contact: z.string().trim().max(40).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  id_doc_label: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
  pay_type: z.enum(["monthly", "daily"]).optional(),
  base_rate: z.coerce.number().min(0).max(1000000).optional(),
  ot_rate: z.coerce.number().min(0).max(50000).optional(),
  is_active: z.boolean().optional(),
  joined_at: z.string().optional(),
  rate_change_note: z.string().trim().max(200).optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") || getTodayIST().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const start = `${month}-01`;
  const end = `${month}-${String(daysInMonth).padStart(2, "0")}`;

  const [profileRes, attRes, advRes, slipRes, rateRes, allSlipsRes] = await Promise.all([
    check.supabase.from("profiles").select("*").eq("id", id).single(),
    check.supabase
      .from("attendance")
      .select("*")
      .eq("worker_id", id)
      .gte("work_date", start)
      .lte("work_date", end)
      .order("work_date", { ascending: true }),
    check.supabase
      .from("salary_advances")
      .select("*")
      .eq("worker_id", id)
      .order("advance_date", { ascending: false })
      .limit(50),
    check.supabase
      .from("salary_slips")
      .select("*")
      .eq("worker_id", id)
      .order("month", { ascending: false })
      .limit(12),
    check.supabase
      .from("employee_rate_history")
      .select("*")
      .eq("worker_id", id)
      .order("effective_date", { ascending: false }),
    check.supabase
      .from("salary_slips")
      .select("earned_amount, ot_amount, carry_forward_out, paid_status")
      .eq("worker_id", id),
  ]);

  if (profileRes.error || !profileRes.data) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const p = profileRes.data;
  const tempPassword = p.temp_password_enc ? decryptTempPassword(p.temp_password_enc) : null;
  const attendance = attRes.data ?? [];
  const fullDays = attendance.filter((a) => a.status === "present").length;
  const halfDays = attendance.filter((a) => a.status === "half_day").length;
  const absentDays = attendance.filter((a) => a.status === "absent").length;
  const lateCount = attendance.filter((a) => a.is_late).length;
  const otHours = attendance.reduce((s, a) => s + Number(a.ot_hours ?? 0), 0);
  const remoteCount = attendance.filter((a) => a.check_in_inside_fence === false).length;

  const lifetimeEarned = (allSlipsRes.data ?? [])
    .filter((s) => s.paid_status === "paid")
    .reduce((sum, s) => sum + Number(s.earned_amount ?? 0) + Number(s.ot_amount ?? 0), 0);

  const latestSlip = (slipRes.data ?? [])[0];
  const monthAdvances = (advRes.data ?? [])
    .filter((a) => a.advance_date >= start && a.advance_date <= end)
    .reduce((sum, a) => sum + Number(a.amount), 0);

  return NextResponse.json({
    employee: {
      id: p.id,
      role: p.role,
      employee_code: p.employee_code,
      full_name: p.full_name,
      phone: p.phone,
      emergency_contact: p.emergency_contact ?? null,
      address: p.address ?? null,
      id_doc_label: p.id_doc_label ?? null,
      id_doc_url: p.id_doc_url ?? null,
      notes: p.notes ?? null,
      pay_type: p.pay_type,
      base_rate: Number(p.base_rate),
      ot_rate: Number(p.ot_rate),
      must_change_password: p.must_change_password,
      is_active: p.is_active,
      joined_at: p.joined_at,
      created_at: p.created_at,
      temp_password: tempPassword,
    },
    month,
    stats: {
      fullDays,
      halfDays,
      absentDays,
      lateCount,
      otHours,
      remoteCount,
      monthAdvances,
      carryForwardBalance: Number(latestSlip?.carry_forward_out ?? 0),
      lifetimeEarned: Math.round(lifetimeEarned),
    },
    attendance,
    advances: (advRes.data ?? []).map((a) => ({ ...a, amount: Number(a.amount) })),
    slips: slipRes.data ?? [],
    rateHistory: rateRes.data ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile fields" }, { status: 400 });
  }

  const { data: current } = await check.supabase
    .from("profiles")
    .select("pay_type, base_rate, ot_rate")
    .eq("id", id)
    .single();

  if (!current) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  const { rate_change_note, ...profilePatch } = parsed.data;
  const { data: updated, error } = await check.supabase
    .from("profiles")
    .update(profilePatch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Automatically record salary/rate revision history when pay changes!
  const rateChanged =
    (parsed.data.base_rate !== undefined && parsed.data.base_rate !== Number(current.base_rate)) ||
    (parsed.data.ot_rate !== undefined && parsed.data.ot_rate !== Number(current.ot_rate));

  if (rateChanged) {
    await check.supabase.from("employee_rate_history").insert({
      worker_id: id,
      pay_type: parsed.data.pay_type ?? current.pay_type,
      old_rate: Number(current.base_rate),
      new_rate: parsed.data.base_rate ?? Number(current.base_rate),
      old_ot_rate: Number(current.ot_rate),
      new_ot_rate: parsed.data.ot_rate ?? Number(current.ot_rate),
      effective_date: getTodayIST(),
      note: rate_change_note || "Rate updated by owner",
      created_by: check.user.id,
    });
  }

  return NextResponse.json({ employee: updated, rateLogged: rateChanged });
}
