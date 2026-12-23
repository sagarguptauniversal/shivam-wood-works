import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

const overrideSchema = z.object({
  worker_id: z.string().uuid(),
  work_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "half_day", "absent"]),
  check_in: z.string().nullable().optional(),
  check_out: z.string().nullable().optional(),
  ot_hours: z.coerce.number().min(0).max(24).default(0),
  edit_note: z.string().trim().max(250).optional(),
});

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || getTodayIST();

  const { data: workers } = await check.supabase
    .from("profiles")
    .select("id, employee_code, full_name, pay_type, base_rate, ot_rate")
    .eq("role", "worker")
    .eq("is_active", true)
    .order("employee_code", { ascending: true });

  const { data: records, error } = await check.supabase
    .from("attendance")
    .select("*")
    .eq("work_date", date);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byWorker = new Map((records ?? []).map((r) => [r.worker_id, r]));

  const rows = (workers ?? []).map((w) => {
    const rec = byWorker.get(w.id);
    return {
      worker_id: w.id,
      employee_code: w.employee_code,
      full_name: w.full_name,
      work_date: date,
      id: rec?.id ?? null,
      status: rec?.status ?? "absent",
      check_in: rec?.check_in ?? null,
      check_out: rec?.check_out ?? null,
      ot_hours: Number(rec?.ot_hours ?? 0),
      edited_by: rec?.edited_by ?? null,
      edited_at: rec?.edited_at ?? null,
      edit_note: rec?.edit_note ?? "",
      has_record: Boolean(rec),
    };
  });

  return NextResponse.json({ date, rows });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = overrideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid attendance override" }, { status: 400 });
  }

  const toIso = (workDate: string, timeOrIso?: string | null) => {
    if (!timeOrIso) return null;
    if (timeOrIso.includes("T")) return timeOrIso;
    // Interpret HH:mm in IST (+05:30)
    return `${workDate}T${timeOrIso}:00+05:30`;
  };

  const { data, error } = await check.supabase
    .from("attendance")
    .upsert(
      {
        worker_id: parsed.data.worker_id,
        work_date: parsed.data.work_date,
        status: parsed.data.status,
        check_in: toIso(parsed.data.work_date, parsed.data.check_in),
        check_out: toIso(parsed.data.work_date, parsed.data.check_out),
        ot_hours: parsed.data.ot_hours,
        edited_by: check.user.id,
        edited_at: new Date().toISOString(),
        edit_note: parsed.data.edit_note || "Updated by owner",
      },
      { onConflict: "worker_id,work_date" }
    )
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ record: data });
}
