import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const purchaseSchema = z.object({
  party_id: z.string().uuid().nullable().optional(),
  supplier_name: z.string().trim().min(1).max(120),
  supplier_bill_no: z.string().trim().max(50).nullable().optional(),
  purchase_date: z.string().optional(),
  transport_charge: z.coerce.number().min(0).default(0),
  paid_amount: z.coerce.number().min(0).default(0),
  payment_mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  add_to_stock: z.boolean().default(false),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().nullable().optional(),
        item_name: z.string().trim().min(1).max(120),
        qty: z.coerce.number().positive(),
        unit: z.string().trim().default("pcs"),
        rate: z.coerce.number().min(0),
      })
    )
    .min(1),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("purchases")
    .select("*, purchase_items(id, product_id, item_name, qty, unit, rate, line_total)")
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(80);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const purchases = (data ?? []).map((row) => ({
    ...row,
    subtotal: Number(row.subtotal),
    transport_charge: Number(row.transport_charge),
    total_amount: Number(row.total_amount),
    paid_amount: Number(row.paid_amount),
    items: ((row.purchase_items as Array<Record<string, unknown>>) ?? []).map((it) => ({
      id: String(it.id),
      product_id: (it.product_id as string) ?? null,
      item_name: String(it.item_name),
      qty: Number(it.qty),
      unit: String(it.unit),
      rate: Number(it.rate),
      line_total: Number(it.line_total),
    })),
  }));

  return NextResponse.json({ purchases });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = purchaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid purchase bill" }, { status: 400 });
  }

  const { data: purchaseId, error } = await check.supabase.rpc("create_purchase_atomic", {
    p_party_id: parsed.data.party_id ?? null,
    p_supplier_name: parsed.data.supplier_name,
    p_supplier_bill_no: parsed.data.supplier_bill_no ?? null,
    p_purchase_date: parsed.data.purchase_date ?? null,
    p_transport_charge: parsed.data.transport_charge,
    p_paid_amount: parsed.data.paid_amount,
    p_payment_mode: parsed.data.payment_mode,
    p_add_to_stock: parsed.data.add_to_stock,
    p_notes: parsed.data.notes ?? null,
    p_items: parsed.data.items,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (parsed.data.add_to_stock) {
    revalidateTag(PUBLIC_CATALOG_TAG);
  }
  return NextResponse.json({ id: purchaseId }, { status: 201 });
}
