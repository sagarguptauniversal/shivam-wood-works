import { NextResponse } from "next/server";
import { z } from "zod";
import { decryptTempPassword, encryptTempPassword, generateTempPassword } from "@/lib/crypto";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { employeeCodeToEmail } from "@/lib/utils";

const createEmployeeSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  pay_type: z.enum(["monthly", "daily"]).default("monthly"),
  base_rate: z.coerce.number().min(0).max(1000000),
  ot_rate: z.coerce.number().min(0).max(50000).default(0),
  joined_at: z.string().optional(),
});

async function requireOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "owner" || !profile.is_active) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { user };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const check = await requireOwner();
  if ("error" in check) return check.error;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select(
      "id, role, employee_code, full_name, phone, pay_type, base_rate, ot_rate, temp_password_enc, must_change_password, is_active, joined_at, created_at"
    )
    .eq("role", "worker")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Only decrypt temporary password when it has NOT been changed by the worker yet
  const employees = (data ?? []).map((row) => {
    const tempPassword = row.temp_password_enc ? decryptTempPassword(row.temp_password_enc) : null;
    return {
      id: row.id,
      employee_code: row.employee_code,
      full_name: row.full_name,
      phone: row.phone,
      pay_type: row.pay_type,
      base_rate: Number(row.base_rate),
      ot_rate: Number(row.ot_rate),
      must_change_password: row.must_change_password,
      is_active: row.is_active,
      joined_at: row.joined_at,
      temp_password: tempPassword,
    };
  });

  return NextResponse.json({ employees });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const check = await requireOwner();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = createEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid employee details", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // Compute next unique Employee ID (e.g. SWW-001)
  const { data: existingCodes } = await admin
    .from("profiles")
    .select("employee_code")
    .not("employee_code", "is", null);

  let maxNum = 0;
  for (const row of existingCodes ?? []) {
    const match = String(row.employee_code).match(/SWW-(\d+)/i);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  const employeeCode = `SWW-${String(maxNum + 1).padStart(3, "0")}`;
  const authEmail = employeeCodeToEmail(employeeCode);
  const tempPassword = generateTempPassword(8);
  const tempPasswordEnc = encryptTempPassword(tempPassword);

  const { data: createdUser, error: authError } = await admin.auth.admin.createUser({
    email: authEmail,
    password: tempPassword,
    email_confirm: true,
    user_metadata: {
      employee_code: employeeCode,
      full_name: parsed.data.full_name,
      role: "worker",
    },
  });

  if (authError || !createdUser.user) {
    return NextResponse.json(
      { error: authError?.message ?? "Failed to create auth account" },
      { status: 500 }
    );
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .insert({
      id: createdUser.user.id,
      role: "worker",
      employee_code: employeeCode,
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      pay_type: parsed.data.pay_type,
      base_rate: parsed.data.base_rate,
      ot_rate: parsed.data.ot_rate,
      temp_password_enc: tempPasswordEnc,
      must_change_password: true,
      is_active: true,
      joined_at: parsed.data.joined_at || undefined,
    })
    .select(
      "id, employee_code, full_name, phone, pay_type, base_rate, ot_rate, must_change_password, is_active, joined_at"
    )
    .single();

  if (profileError) {
    // Roll back auth user so no orphan remains
    await admin.auth.admin.deleteUser(createdUser.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      employee: {
        ...profile,
        temp_password: tempPassword,
      },
    },
    { status: 201 }
  );
}
