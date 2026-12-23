import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const settingsSchema = z.object({
  company_name: z.string().trim().min(2).max(120).optional(),
  owner_name: z.string().trim().min(2).max(100).optional(),
  tagline: z.string().trim().max(200).optional(),
  address: z.string().trim().max(300).optional(),
  primary_phone: z.string().trim().max(20).optional(),
  secondary_phone: z.string().trim().max(20).optional(),
  whatsapp_phone: z.string().trim().max(20).optional(),
  gst_enabled: z.boolean().optional(),
  gstin: z.string().trim().max(20).nullable().optional(),
  upi_id: z.string().trim().max(100).nullable().optional(),
  bank_name: z.string().trim().max(120).nullable().optional(),
  bank_account_no: z.string().trim().max(40).nullable().optional(),
  bank_ifsc: z.string().trim().max(20).nullable().optional(),
  bank_branch: z.string().trim().max(100).nullable().optional(),
  invoice_terms: z.string().trim().max(500).optional(),
  show_prev_balance_on_bill: z.boolean().optional(),
  invoice_size: z.enum(["a4", "a5"]).optional(),
  shift_start_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  shift_end_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  late_grace_minutes: z.coerce.number().int().min(0).max(120).optional(),
  weekly_off_day: z.coerce.number().int().min(0).max(6).optional(),
  auto_ot_enabled: z.boolean().optional(),
  geofence_enabled: z.boolean().optional(),
  workshop_lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  workshop_lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  geofence_radius_m: z.coerce.number().int().min(30).max(5000).optional(),
  show_stock_status: z.boolean().optional(),
  show_trending: z.boolean().optional(),
  trending_mode: z.enum(["top_n", "threshold"]).optional(),
  trending_top_n: z.coerce.number().int().min(1).max(20).optional(),
  trending_min_qty: z.coerce.number().min(1).max(100000).optional(),
  show_specs: z.boolean().optional(),
  ai_enabled: z.boolean().optional(),
});

async function requireOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "owner") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { supabase };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwner();
  if ("error" in check) return check.error;

  const { data, error } = await check.supabase
    .from("business_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ settings: data });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwner();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { data, error } = await check.supabase
    .from("business_settings")
    .update({
      ...parsed.data,
      last_synced_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Immediately refresh the cached public website catalogue asynchronously
  revalidateTag(PUBLIC_CATALOG_TAG);

  return NextResponse.json({ settings: data, revalidated: true });
}
