import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const bodySchema = z.object({
  tempo_charge: z.coerce.number().min(0).default(0),
  payment_mode: z.enum(["cash", "upi", "bank"]).default("cash"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const rawBody = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(rawBody);
  const { id } = await context.params;

  const { data: billId, error } = await check.supabase.rpc("convert_order_to_bill_atomic", {
    p_order_id: id,
    p_tempo_charge: parsed.success ? parsed.data.tempo_charge : 0,
    p_payment_mode: parsed.success ? parsed.data.payment_mode : "cash",
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  revalidateTag(PUBLIC_CATALOG_TAG);
  return NextResponse.json({ bill_id: billId, revalidated: true });
}
