import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { id } = await context.params;
  const { error } = await check.supabase.rpc("cancel_bill_atomic", {
    p_bill_id: id,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  revalidateTag(PUBLIC_CATALOG_TAG);
  return NextResponse.json({ cancelled: true, revalidated: true });
}
