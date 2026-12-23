import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { PUBLIC_CATALOG_TAG } from "@/lib/catalog";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const createBillSchema = z.object({
  party_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().trim().min(1).max(120),
  bill_date: z.string().optional(),
  doc_type: z.enum(["sale", "estimate", "challan", "return"]).default("sale"),
  tempo_charge: z.coerce.number().min(0).default(0),
  discount_amount: z.coerce.number().min(0).default(0),
  round_off: z.coerce.number().default(0),
  paid_amount: z.coerce.number().min(0).default(0),
  payment_mode: z.enum(["cash", "upi", "bank"]).default("cash"),
  notes: z.string().trim().max(400).optional(),
  source_doc_id: z.string().uuid().nullable().optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().nullable().optional(),
        product_name: z.string().trim().min(1).max(120),
        qty: z.coerce.number().positive(),
        unit: z.string().trim().default("pcs"),
        rate: z.coerce.number().min(0),
        discount_pct: z.coerce.number().min(0).max(100).default(0),
      })
    )
    .min(1),
});

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { searchParams } = new URL(request.url);
  const docType = searchParams.get("doc_type");

  let query = check.supabase
    .from("bills")
    .select(
      "*, parties(phone, address), bill_items(id, product_id, product_name, qty, unit, rate, discount_pct, line_total)"
    )
    .order("created_at", { ascending: false })
    .limit(80);

  if (docType && ["sale", "estimate", "challan", "return"].includes(docType)) {
    query = query.eq("doc_type", docType);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const bills = (data ?? []).map((row) => {
    const party = row.parties as unknown as { phone?: string | null; address?: string | null } | null;
    const rawItems = (row.bill_items as unknown as Array<Record<string, unknown>>) ?? [];
    return {
      ...row,
      doc_type: row.doc_type ?? "sale",
      subtotal: Number(row.subtotal),
      tempo_charge: Number(row.tempo_charge),
      gst_amount: Number(row.gst_amount),
      discount_amount: Number(row.discount_amount),
      round_off: Number(row.round_off ?? 0),
      prev_balance: Number(row.prev_balance ?? 0),
      total_amount: Number(row.total_amount),
      paid_amount: Number(row.paid_amount),
      customer_phone: party?.phone ?? null,
      customer_address: party?.address ?? null,
      items: rawItems.map((it) => ({
        id: String(it.id),
        product_id: (it.product_id as string) ?? null,
        product_name: String(it.product_name),
        qty: Number(it.qty),
        unit: String(it.unit),
        rate: Number(it.rate),
        discount_pct: Number(it.discount_pct ?? 0),
        line_total: Number(it.line_total),
      })),
    };
  });

  return NextResponse.json({ bills });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const body = await request.json().catch(() => null);
  const parsed = createBillSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bill details", details: parsed.error.flatten() }, { status: 400 });
  }

  // Try v2 atomic RPC (supports doc_type, discount_pct, round_off & prev_balance)
  let { data: billId, error } = await check.supabase.rpc("create_bill_atomic_v2", {
    p_party_id: parsed.data.party_id ?? null,
    p_customer_name: parsed.data.customer_name,
    p_bill_date: parsed.data.bill_date ?? null,
    p_doc_type: parsed.data.doc_type,
    p_tempo_charge: parsed.data.tempo_charge,
    p_discount_amount: parsed.data.discount_amount,
    p_round_off: parsed.data.round_off,
    p_paid_amount: parsed.data.paid_amount,
    p_payment_mode: parsed.data.payment_mode,
    p_notes: parsed.data.notes ?? null,
    p_items: parsed.data.items,
    p_source_doc_id: parsed.data.source_doc_id ?? null,
  });

  // Graceful fallback to v1 RPC if migration 0004 hasn't been run yet
  if (error && error.message.includes("create_bill_atomic_v2")) {
    const fallback = await check.supabase.rpc("create_bill_atomic", {
      p_party_id: parsed.data.party_id ?? null,
      p_customer_name: parsed.data.customer_name,
      p_bill_date: parsed.data.bill_date ?? null,
      p_tempo_charge: parsed.data.tempo_charge,
      p_discount_amount: parsed.data.discount_amount,
      p_paid_amount: parsed.data.paid_amount,
      p_payment_mode: parsed.data.payment_mode,
      p_notes: parsed.data.notes ?? null,
      p_items: parsed.data.items,
    });
    billId = fallback.data;
    error = fallback.error;
  }

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (parsed.data.doc_type === "sale" || parsed.data.doc_type === "return") {
    revalidateTag(PUBLIC_CATALOG_TAG);
  }

  const { data: billRow } = await check.supabase
    .from("bills")
    .select(
      "*, parties(phone, address), bill_items(id, product_id, product_name, qty, unit, rate, discount_pct, line_total)"
    )
    .eq("id", billId)
    .single();

  return NextResponse.json({ bill: billRow, revalidated: true }, { status: 201 });
}
