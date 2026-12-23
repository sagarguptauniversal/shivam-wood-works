import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const createOrderSchema = z.object({
  party_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().trim().min(1).max(120),
  due_date: z.string().nullable().optional(),
  advance_paid: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(400).optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().nullable().optional(),
        product_name: z.string().trim().min(1).max(120),
        qty: z.coerce.number().positive(),
        unit: z.string().trim().default("pcs"),
        rate: z.coerce.number().min(0).default(0),
        notes: z.string().trim().max(200).optional(),
      })
    )
    .min(1),
});

const patchOrderSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "ready", "delivered", "billed", "cancelled"]).optional(),
  advance_paid: z.coerce.number().min(0).optional(),
  due_date: z.string().nullable().optional(),
  notes: z.string().trim().max(400).optional(),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("orders")
    .select("*, parties(phone), order_items(id, product_id, product_name, qty, unit, rate, notes)")
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const orders = (data ?? []).map((row) => {
    const party = row.parties as unknown as { phone?: string | null } | null;
    const rawItems = (row.order_items as unknown as Array<Record<string, unknown>>) ?? [];
    return {
      ...row,
      advance_paid: Number(row.advance_paid),
      estimated_total: Number(row.estimated_total),
      customer_phone: party?.phone ?? null,
      items: rawItems.map((it) => ({
        id: String(it.id),
        product_id: (it.product_id as string) ?? null,
        product_name: String(it.product_name),
        qty: Number(it.qty),
        unit: String(it.unit),
        rate: Number(it.rate),
        notes: (it.notes as string) ?? null,
      })),
    };
  });

  return NextResponse.json({ orders });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order details" }, { status: 400 });
  }

  const estimatedTotal = parsed.data.items.reduce(
    (sum, item) => sum + item.qty * item.rate,
    0
  );

  const { data: order, error } = await check.supabase
    .from("orders")
    .insert({
      party_id: parsed.data.party_id ?? null,
      customer_name: parsed.data.customer_name,
      status: "pending",
      due_date: parsed.data.due_date || null,
      advance_paid: parsed.data.advance_paid,
      estimated_total: Math.round(estimatedTotal * 100) / 100,
      notes: parsed.data.notes || null,
    })
    .select("*")
    .single();

  if (error || !order) {
    return NextResponse.json({ error: error?.message ?? "Failed to create order" }, { status: 500 });
  }

  const itemRows = parsed.data.items.map((item) => ({
    order_id: order.id,
    product_id: item.product_id ?? null,
    product_name: item.product_name,
    qty: item.qty,
    unit: item.unit,
    rate: item.rate,
    notes: item.notes ?? null,
  }));

  await check.supabase.from("order_items").insert(itemRows);

  return NextResponse.json({ order: { ...order, items: itemRows } }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = patchOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const { id, ...patch } = parsed.data;
  const { data, error } = await check.supabase
    .from("orders")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ order: data });
}
