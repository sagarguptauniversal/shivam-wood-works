import { NextResponse } from "next/server";
import { z } from "zod";
import { generateWithAiFallback } from "@/lib/ai-router";
import { requireOwnerSession } from "@/lib/supabase/auth-guard";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatINR, getTodayIST } from "@/lib/utils";

const aiRequestSchema = z.object({
  mode: z.enum(["insights", "ask", "whatsapp_draft"]),
  question: z.string().trim().max(300).optional(),
  forceRefresh: z.boolean().optional(),
  tone: z.enum(["gentle", "firm", "order_ready"]).optional(),
  customerName: z.string().trim().max(100).optional(),
  amountDue: z.coerce.number().min(0).optional(),
});

/**
 * Privacy-first, SQL-first AI Assistant Endpoint.
 * - Computes exact business numbers in PostgreSQL first (zero math hallucinations!).
 * - NEVER sends phone numbers, passwords, or bank numbers to free-tier AI APIs.
 * - Caches daily insights inside ai_cache to preserve Gemini/Groq free quotas.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = aiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AI request" }, { status: 400 });
  }

  // WhatsApp draft works cleanly even in preview mode
  if (parsed.data.mode === "whatsapp_draft") {
    const name = parsed.data.customerName || "Valued Customer";
    const due = parsed.data.amountDue ?? 0;
    const tone = parsed.data.tone ?? "gentle";

    const fallbackText =
      tone === "order_ready"
        ? `Namaste ${name}, your order from Shivam Wood Works (Bhiwandi) is ready for pickup/dispatch. Kindly let us know your preferred time. Thank you!`
        : tone === "firm"
          ? `Namaste ${name}, your pending balance with Shivam Wood Works is ${formatINR(due)}. Please arrange payment at the earliest so we can continue smooth dispatch. Thank you!`
          : `Namaste ${name}, a gentle reminder from Shivam Wood Works that your balance of ${formatINR(due)} is pending. Kindly share payment at your convenience. Thank you!`;

    const result = await generateWithAiFallback({
      systemPrompt:
        "You write short, polite, natural WhatsApp business messages in English for an Indian woodworking manufacturer named Shivam Wood Works in Bhiwandi. Keep under 3 sentences. No placeholders or emojis spam.",
      userPrompt: `Write a ${tone.replace("_", " ")} WhatsApp message for customer "${name}". Pending balance: Rs. ${due}. Do not include any phone number.`,
      maxTokens: 120,
      fallbackText,
    });

    return NextResponse.json(result);
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      provider: "fallback",
      text: "Connect live Supabase + GEMINI_API_KEY / GROQ_API_KEY in .env.local to analyze your real sales, udhaar, and workshop trends.",
    });
  }

  const check = await requireOwnerSession();
  if ("error" in check) return check.error;

  const { data: settings } = await check.supabase
    .from("business_settings")
    .select("ai_enabled")
    .eq("id", 1)
    .single();

  if (settings && !settings.ai_enabled) {
    return NextResponse.json({
      provider: "fallback",
      text: "AI Assistant is turned off in Business Settings.",
    });
  }

  const today = getTodayIST();
  const cacheKey = `insights:${today}`;

  // Serve cached daily insights to protect free-tier quotas
  if (parsed.data.mode === "insights" && !parsed.data.forceRefresh) {
    const { data: cached } = await check.supabase
      .from("ai_cache")
      .select("payload, provider, expires_at")
      .eq("cache_key", cacheKey)
      .maybeSingle();

    if (cached && new Date(cached.expires_at).getTime() > Date.now()) {
      const payload = cached.payload as { text?: string };
      if (payload?.text) {
        return NextResponse.json({ text: payload.text, provider: cached.provider, cached: true });
      }
    }
  }

  // Step 1: Compute EXACT compact summary in PostgreSQL (no raw personal phone numbers sent!)
  const monthStart = `${today.slice(0, 7)}-01`;
  const [billsRes, expRes, partiesRes, prodRes, advRes] = await Promise.all([
    check.supabase
      .from("bills")
      .select("customer_name, total_amount, bill_date")
      .eq("status", "active")
      .gte("bill_date", monthStart),
    check.supabase
      .from("expenses")
      .select("category, amount")
      .gte("expense_date", monthStart),
    check.supabase
      .from("parties")
      .select("name, current_balance")
      .eq("type", "customer")
      .gt("current_balance", 0)
      .order("current_balance", { ascending: false })
      .limit(5),
    check.supabase
      .from("products")
      .select("name, stock_qty, low_stock_alert, public_stock_override"),
    check.supabase
      .from("salary_advances")
      .select("amount, profiles!salary_advances_worker_id_fkey(full_name)")
      .gte("advance_date", monthStart),
  ]);

  const monthSales = (billsRes.data ?? []).reduce((s, b) => s + Number(b.total_amount), 0);
  const monthBills = billsRes.data?.length ?? 0;
  const monthExpenses = (expRes.data ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const topDues = (partiesRes.data ?? []).map((p) => `${p.name}: Rs. ${Math.round(Number(p.current_balance))}`);
  const lowStock = (prodRes.data ?? [])
    .filter((p) => p.public_stock_override !== "made_to_order" && Number(p.stock_qty) <= Number(p.low_stock_alert))
    .map((p) => `${p.name} (${p.stock_qty} left)`);

  const advByWorker = new Map<string, number>();
  for (const a of advRes.data ?? []) {
    const prof = a.profiles as unknown as { full_name?: string } | null;
    const wName = prof?.full_name ?? "Worker";
    advByWorker.set(wName, (advByWorker.get(wName) ?? 0) + Number(a.amount));
  }
  const workerAdvances = Array.from(advByWorker.entries()).map(([n, amt]) => `${n}: Rs. ${Math.round(amt)}`);

  const compactContext = JSON.stringify({
    month: today.slice(0, 7),
    monthSalesRs: Math.round(monthSales),
    monthBillsCount: monthBills,
    monthExpensesRs: Math.round(monthExpenses),
    topPendingUdhaar: topDues,
    lowStockProducts: lowStock,
    workerAdvancesThisMonth: workerAdvances,
  });

  const fallbackText =
    `This month: ${formatINR(monthSales)} across ${monthBills} bill(s), expenses ${formatINR(monthExpenses)}. ` +
    (topDues.length > 0 ? `Top due: ${topDues[0]}. ` : "No pending udhaar. ") +
    (lowStock.length > 0 ? `Low stock: ${lowStock.slice(0, 2).join(", ")}.` : "Stock levels look healthy.");

  const systemPrompt =
    "You are a concise, practical business assistant for Ajay Gupta, owner of Shivam Wood Works (Bhiwandi). " +
    "ONLY use the exact numbers provided in the JSON context. Never invent or calculate new totals that are unsupported. " +
    "Write short, clear plain English (3–4 concise bullet lines or sentences max).";

  const userPrompt =
    parsed.data.mode === "insights"
      ? `Summarize this month's business health and give 1 practical action item:\n${compactContext}`
      : `Owner question: "${parsed.data.question ?? ""}"\nAnswer strictly from this data:\n${compactContext}`;

  const result = await generateWithAiFallback({
    systemPrompt,
    userPrompt,
    maxTokens: 240,
    fallbackText,
  });

  // Cache daily insights for 24 hours
  if (parsed.data.mode === "insights") {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await check.supabase.from("ai_cache").upsert({
      cache_key: cacheKey,
      provider: result.provider,
      payload: { text: result.text },
      expires_at: expiresAt,
    });
  }

  return NextResponse.json(result);
}
