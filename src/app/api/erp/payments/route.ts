import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const paymentSchema = z.object({
  party_id: z.string().uuid(),
  direction: z.enum(["in", "out"]),
  mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  amount: z.coerce.number().positive(),
  payment_date: z.string().optional(),
  bill_id: z.string().uuid().nullable().optional(),
  note: z.string().trim().max(250).optional(),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("payments")
    .select("id, party_id, bill_id, direction, mode, amount, payment_date, note, created_at, parties(name)")
    .order("payment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const payments = (data ?? []).map((row) => {
    const party = row.parties as unknown as { name?: string } | null;
    return {
      ...row,
      party_name: party?.name ?? "Customer",
      amount: Number(row.amount),
    };
  });
  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment entry" }, { status: 400 });
  }

  const { data: paymentId, error } = await check.supabase.rpc("record_payment_atomic", {
    p_party_id: parsed.data.party_id,
    p_direction: parsed.data.direction,
    p_mode: parsed.data.mode,
    p_amount: parsed.data.amount,
    p_payment_date: parsed.data.payment_date ?? null,
    p_bill_id: parsed.data.bill_id ?? null,
    p_note: parsed.data.note ?? null,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: paymentId }, { status: 201 });
}
