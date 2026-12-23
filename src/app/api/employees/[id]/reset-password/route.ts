import { NextResponse } from "next/server";
import { encryptTempPassword, generateTempPassword } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: caller } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (caller?.role !== "owner") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const admin = createAdminClient();
  const newTempPassword = generateTempPassword(8);
  const tempPasswordEnc = encryptTempPassword(newTempPassword);

  const { error: authErr } = await admin.auth.admin.updateUserById(id, {
    password: newTempPassword,
  });

  if (authErr) {
    return NextResponse.json({ error: authErr.message }, { status: 500 });
  }

  await admin
    .from("profiles")
    .update({
      temp_password_enc: tempPasswordEnc,
      must_change_password: true,
    })
    .eq("id", id);

  return NextResponse.json({ temp_password: newTempPassword });
}
