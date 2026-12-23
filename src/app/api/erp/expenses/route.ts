import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getTodayIST } from "@/lib/utils";

const expenseSchema = z.object({
  category: z.string().trim().min(1).max(60),
  amount: z.coerce.number().positive(),
  mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  expense_date: z.string().optional(),
  note: z.string().trim().max(250).optional(),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    expenses: (data ?? []).map((e) => ({ ...e, amount: Number(e.amount) })),
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = expenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid expense details" }, { status: 400 });
  }

  const { data, error } = await check.supabase
    .from("expenses")
    .insert({
      category: parsed.data.category,
      amount: parsed.data.amount,
      mode: parsed.data.mode,
      expense_date: parsed.data.expense_date || getTodayIST(),
      note: parsed.data.note || null,
      created_by: check.user.id,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expense: { ...data, amount: Number(data.amount) } }, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Expense ID required" }, { status: 400 });

  const { error } = await check.supabase.from("expenses").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
