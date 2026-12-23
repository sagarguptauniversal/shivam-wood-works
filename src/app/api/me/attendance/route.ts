import { NextResponse } from "next/server";
import { z } from "zod";
import { haversineDistanceMeters, isCheckInLate, suggestOvertimeHours } from "@/lib/geo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getTodayIST } from "@/lib/utils";

const actionSchema = z.object({
  action: z.enum(["check_in", "check_out"]),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
});

/**
 * Independent worker self check-in / check-out with:
 *   • Automatic Late-Entry tagging based on shift_start_time + grace minutes
 *   • Free browser GPS Geofence distance flagging (never unfairly blocks work)
 *   • Automatic Overtime suggestion on checkout past shift_end_time
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const today = getTodayIST();
  const nowIso = new Date().toISOString();

  // Read shift & geofence rules server-side (business_settings is owner-only via RLS)
  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("business_settings")
    .select(
      "shift_start_time, shift_end_time, late_grace_minutes, auto_ot_enabled, geofence_enabled, workshop_lat, workshop_lng, geofence_radius_m"
    )
    .eq("id", 1)
    .maybeSingle();

  let distanceMeters: number | null = null;
  let insideFence: boolean | null = null;
  if (
    settings?.geofence_enabled &&
    settings.workshop_lat !== null &&
    settings.workshop_lng !== null &&
    parsed.data.lat !== null &&
    parsed.data.lat !== undefined &&
    parsed.data.lng !== null &&
    parsed.data.lng !== undefined
  ) {
    distanceMeters = haversineDistanceMeters(
      parsed.data.lat,
      parsed.data.lng,
      Number(settings.workshop_lat),
      Number(settings.workshop_lng)
    );
    insideFence = distanceMeters <= Number(settings.geofence_radius_m ?? 200);
  }

  if (parsed.data.action === "check_in") {
    const { data: existing } = await supabase
      .from("attendance")
      .select("*")
      .eq("worker_id", user.id)
      .eq("work_date", today)
      .maybeSingle();

    if (existing) return NextResponse.json({ record: existing });

    const lateFlag = isCheckInLate(
      nowIso,
      settings?.shift_start_time ?? "09:00",
      settings?.late_grace_minutes ?? 15
    );

    const { data, error } = await supabase
      .from("attendance")
      .insert({
        worker_id: user.id,
        work_date: today,
        check_in: nowIso,
        status: "present",
        is_late: lateFlag,
        check_in_lat: parsed.data.lat ?? null,
        check_in_lng: parsed.data.lng ?? null,
        check_in_distance_m: distanceMeters,
        check_in_inside_fence: insideFence,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ record: data }, { status: 201 });
  }

  // check_out
  const { data: existing } = await supabase
    .from("attendance")
    .select("*")
    .eq("worker_id", user.id)
    .eq("work_date", today)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Please check in first." }, { status: 400 });
  }
  if (existing.edited_by) {
    return NextResponse.json(
      { error: "Today's record was updated by the owner. Please contact the owner to adjust." },
      { status: 409 }
    );
  }

  const autoOt =
    settings?.auto_ot_enabled !== false
      ? suggestOvertimeHours(nowIso, settings?.shift_end_time ?? "18:00")
      : 0;

  const { data, error } = await supabase
    .from("attendance")
    .update({
      check_out: nowIso,
      ot_hours: Math.max(Number(existing.ot_hours ?? 0), autoOt),
      check_out_lat: parsed.data.lat ?? null,
      check_out_lng: parsed.data.lng ?? null,
      check_out_distance_m: distanceMeters,
      check_out_inside_fence: insideFence,
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ record: data, suggestedOt: autoOt });
}
