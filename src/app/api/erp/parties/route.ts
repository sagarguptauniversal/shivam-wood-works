import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const partySchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["customer", "supplier"]),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(250).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  current_balance: z.coerce.number().optional(),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("parties")
    .select("*")
    .eq("is_active", true)
    .order("current_balance", { ascending: false })
    .order("name", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ parties: data ?? [] });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = partySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid party details" }, { status: 400 });
  }

  const { id: _ignored, ...payload } = parsed.data;
  void _ignored;

  const { data, error } = await check.supabase
    .from("parties")
    .insert({ ...payload, current_balance: payload.current_balance ?? 0 })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ party: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = partySchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: "Valid party ID required" }, { status: 400 });
  }

  const { id, ...payload } = parsed.data;
  const { data, error } = await check.supabase
    .from("parties")
    .update(payload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ party: data });
}
