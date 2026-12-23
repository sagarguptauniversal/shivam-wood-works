import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const secretHeader = request.headers.get("x-revalidate-secret");
  const expectedSecret = process.env.REVALIDATE_SECRET;
  const hasValidSecret = Boolean(expectedSecret && secretHeader === expectedSecret);

  if (!hasValidSecret) {
    if (!isSupabaseConfigured()) {
      revalidateTag(PUBLIC_CATALOG_TAG);
      return NextResponse.json({ revalidated: true, demo: true, syncedAt: new Date().toISOString() });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "owner") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await supabase
      .from("business_settings")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", 1);
  }

  revalidateTag(PUBLIC_CATALOG_TAG);

  return NextResponse.json({
    revalidated: true,
    tag: PUBLIC_CATALOG_TAG,
    syncedAt: new Date().toISOString(),
  });
}
