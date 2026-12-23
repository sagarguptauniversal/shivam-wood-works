import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

const advanceSchema = z.object({
  worker_id: z.string().uuid(),
  amount: z.coerce.number().positive(),
  mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  advance_date: z.string().optional(),
  note: z.string().trim().max(250).optional(),
});

const patchAdvanceSchema = z.object({
  id: z.string().uuid(),
  amount: z.coerce.number().positive().optional(),
  mode: z.enum(["cash", "upi", "bank"]).optional(),
  advance_date: z.string().optional(),
  note: z.string().trim().max(250).nullable().optional(),
});

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  const workerId = searchParams.get("worker_id");

  let query = check.supabase
    .from("salary_advances")
    .select("*, profiles!salary_advances_worker_id_fkey(full_name, employee_code, phone)")
    .order("advance_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(150);

  if (workerId) query = query.eq("worker_id", workerId);

  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    query = query
      .gte("advance_date", start)
      .lte("advance_date", `${month}-${String(lastDay).padStart(2, "0")}`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const advances = (data ?? []).map((row) => {
    const prof = row.profiles as unknown as {
      full_name?: string;
      employee_code?: string;
      phone?: string | null;
    } | null;
    return {
      ...row,
      amount: Number(row.amount),
      worker_name: prof?.full_name ?? "Worker",
      employee_code: prof?.employee_code ?? null,
      worker_phone: prof?.phone ?? null,
    };
  });

  return NextResponse.json({ advances });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = advanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid advance entry" }, { status: 400 });
  }

  const { data, error } = await check.supabase
    .from("salary_advances")
    .insert({
      worker_id: parsed.data.worker_id,
      amount: parsed.data.amount,
      mode: parsed.data.mode,
      advance_date: parsed.data.advance_date || getTodayIST(),
      note: parsed.data.note || null,
      created_by: check.user.id,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ advance: { ...data, amount: Number(data.amount) } }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = patchAdvanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid advance update" }, { status: 400 });
  }

  const { id, ...patch } = parsed.data;
  const { data, error } = await check.supabase
    .from("salary_advances")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ advance: data });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Advance ID required" }, { status: 400 });

  const { error } = await check.supabase.from("salary_advances").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
