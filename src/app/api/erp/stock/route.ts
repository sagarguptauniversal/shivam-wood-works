import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const stockSchema = z.object({
  product_id: z.string().uuid(),
  change_qty: z.coerce.number().refine((v) => v !== 0, "Quantity cannot be 0"),
  reason: z.enum(["purchase", "adjustment", "sale", "cancel"]).default("adjustment"),
  note: z.string().trim().max(200).optional(),
});

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("stock_movements")
    .select("id, product_id, change_qty, reason, ref_id, note, created_at, products(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const movements = (data ?? []).map((row) => {
    const prod = row.products as unknown as { name?: string } | null;
    return {
      id: row.id,
      product_id: row.product_id,
      product_name: prod?.name ?? "Product",
      change_qty: Number(row.change_qty),
      reason: row.reason,
      ref_id: row.ref_id,
      note: row.note,
      created_at: row.created_at,
    };
  });

  return NextResponse.json({ movements });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = stockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid stock adjustment" }, { status: 400 });
  }

  const { data: newQty, error } = await check.supabase.rpc("adjust_stock_atomic", {
    p_product_id: parsed.data.product_id,
    p_change_qty: parsed.data.change_qty,
    p_reason: parsed.data.reason,
    p_note: parsed.data.note ?? null,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  revalidateTag(PUBLIC_CATALOG_TAG);
  return NextResponse.json({ stock_qty: Number(newQty), revalidated: true });
}
