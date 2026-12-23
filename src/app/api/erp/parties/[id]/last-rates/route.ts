import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { id } = await context.params;
  const { data, error } = await check.supabase.rpc("get_customer_last_rates", {
    p_party_id: id,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rates: Record<string, number> = {};
  for (const row of data ?? []) {
    rates[row.product_id] = Number(row.last_rate);
  }
  return NextResponse.json({ rates });
}
