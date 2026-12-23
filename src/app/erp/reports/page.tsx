"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { MONTH_LABELS, downloadCsv, type BusinessReportData } from "@/lib/reports";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatINR } from "@/lib/utils";

function buildPreviewReport(year: number): BusinessReportData {
  const s = demoStore.getState();
  const activeBills = s.bills.filter((b) => b.status === "active");
  const totalSales = activeBills.reduce((sum, b) => sum + b.total_amount, 0);
  const monthly = MONTH_LABELS.map((label, idx) => ({
    month: label,
    monthKey: `${year}-${String(idx + 1).padStart(2, "0")}`,
    sales: 0,
    expenses: 0,
    billsCount: 0,
  }));
  for (const b of activeBills) {
    const idx = Number(b.bill_date.slice(5, 7)) - 1;
    if (idx >= 0 && idx < 12) {
      monthly[idx].sales += b.total_amount;
      monthly[idx].billsCount += 1;
    }
  }

  const custMap = new Map<string, { name: string; revenue: number; billsCount: number; pendingDue: number }>();
  for (const b of activeBills) {
    const party = s.parties.find((p) => p.id === b.party_id);
    const key = b.party_id || b.customer_name;
    const prev = custMap.get(key) ?? {
      name: b.customer_name,
      revenue: 0,
      billsCount: 0,
      pendingDue: party ? Math.max(0, party.current_balance) : 0,
    };
    prev.revenue += b.total_amount;
    prev.billsCount += 1;
    custMap.set(key, prev);
  }

  const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const b of activeBills) {
    for (const it of b.items) {
      const prev = prodMap.get(it.product_name) ?? { name: it.product_name, qty: 0, revenue: 0 };
      prev.qty += it.qty;
      prev.revenue += it.line_total;
      prodMap.set(it.product_name, prev);
    }
  }

  return {
    year,
    totalSales,
    totalBills: activeBills.length,
    totalTempo: activeBills.reduce((sum, b) => sum + b.tempo_charge, 0),
    totalExpenses: 0,
    totalSalariesPaid: 0,
    estimatedProfit: totalSales,
    totalReceivables: s.parties
      .filter((p) => p.type === "customer" && p.current_balance > 0)
      .reduce((sum, p) => sum + p.current_balance, 0),
    collections: { cash: 0, upi: 0, bank: 0 },
    monthly,
    topCustomers: Array.from(custMap.values()).sort((a, b) => b.revenue - a.revenue),
    topProducts: Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue),
  };
}

export default function ReportsPage() {
  const configured = isSupabaseConfigured();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [report, setReport] = useState<BusinessReportData | null>(null);
  const [loading, setLoading] = useState(true);

  // AI Insights & Ask Your Business
  const [insightText, setInsightText] = useState<string | null>(null);
  const [insightProvider, setInsightProvider] = useState<string>("fallback");
  const [insightBusy, setInsightBusy] = useState(false);

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [answerProvider, setAnswerProvider] = useState<string>("");
  const [askBusy, setAskBusy] = useState(false);

  // WhatsApp Message Drafter
  const [draftName, setDraftName] = useState("");
  const [draftDue, setDraftDue] = useState("");
  const [draftTone, setDraftTone] = useState<"gentle" | "firm" | "order_ready">("gentle");
  const [draftResult, setDraftResult] = useState("");
  const [draftBusy, setDraftBusy] = useState(false);

  async function loadReport(selectedYear: number) {
    setLoading(true);
    if (!configured) {
      setReport(buildPreviewReport(selectedYear));
      setLoading(false);
      return;
    }
    const res = await fetch(`/api/erp/reports?year=${selectedYear}`);
    if (res.ok) {
      const d = await res.json();
      setReport(d.report ?? null);
    }
    setLoading(false);
  }

  async function loadInsights(forceRefresh = false) {
    setInsightBusy(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "insights", forceRefresh }),
      });
      if (res.ok) {
        const d = await res.json();
        setInsightText(d.text ?? "");
        setInsightProvider(d.provider ?? "fallback");
      }
    } finally {
      setInsightBusy(false);
    }
  }

  useEffect(() => {
    loadReport(year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  useEffect(() => {
    loadInsights(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAskBusy(true);
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "ask", question }),
    });
    if (res.ok) {
      const d = await res.json();
      setAnswer(d.text ?? "");
      setAnswerProvider(d.provider ?? "fallback");
    }
    setAskBusy(false);
  }

  async function handleDraftMessage(e: React.FormEvent) {
    e.preventDefault();
    setDraftBusy(true);
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "whatsapp_draft",
        customerName: draftName || "Valued Customer",
        amountDue: Number(draftDue) || 0,
        tone: draftTone,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setDraftResult(d.text ?? "");
    }
    setDraftBusy(false);
  }

  function handleExportSalesCsv() {
    if (!report) return;
    downloadCsv(
      `ShivamWoodWorks_Sales_${report.year}.csv`,
      ["Month", "Bills", "Sales (Rs)", "Expenses (Rs)"],
      report.monthly.map((m) => [m.month, m.billsCount, m.sales, m.expenses])
    );
  }

  function handleExportCustomersCsv() {
    if (!report) return;
    downloadCsv(
      `ShivamWoodWorks_TopCustomers_${report.year}.csv`,
      ["Customer", "Bills", "Total Business (Rs)", "Pending Udhaar (Rs)"],
      report.topCustomers.map((c) => [c.name, c.billsCount, c.revenue, c.pendingDue])
    );
  }

  const maxMonthlyVal = Math.max(
    1,
    ...(report?.monthly.map((m) => Math.max(m.sales, m.expenses)) ?? [1])
  );

  return (
    <ErpShell
      title="Reports & AI Insights"
      subtitle="Monthly/yearly sales, top buyers & Gemini ↔ Groq assistant"
      showSetupBanner={!configured}
    >
      {/* Year Picker + Export Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-wood-700" />
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold"
          >
            {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportSalesCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" />
            Sales CSV
          </button>
          <button
            type="button"
            onClick={handleExportCustomersCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" />
            Customers CSV
          </button>
        </div>
      </div>

      {/* AI Monthly Insights Card (Cached daily in DB) */}
      <section className="mt-4 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-wood-50 p-5 shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">AI Business Insights</h2>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Engine: {insightProvider === "fallback" ? "SQL Summary" : insightProvider.toUpperCase()} · Cached daily
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadInsights(true)}
            disabled={insightBusy}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 text-[11px] font-bold text-amber-900"
          >
            <RefreshCw className={cn("h-3 w-3", insightBusy && "animate-spin")} />
            Refresh
          </button>
        </div>
        <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-stone-700">
          {insightBusy ? "Analyzing latest business numbers..." : insightText ?? "Loading summary..."}
        </p>
      </section>

      {loading || !report ? (
        <div className="mt-5 h-48 animate-pulse rounded-2xl bg-white" />
      ) : (
        <>
          {/* Yearly KPI Cards */}
          <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Total Sales", value: formatINR(report.totalSales), note: `${report.totalBills} bills`, color: "text-wood-900" },
              { label: "Expenses", value: formatINR(report.totalExpenses), note: `Salaries paid ${formatINR(report.totalSalariesPaid)}`, color: "text-rose-700" },
              { label: "Est. Profit", value: formatINR(report.estimatedProfit), note: "Sales − Exp − Salary", color: report.estimatedProfit >= 0 ? "text-emerald-700" : "text-rose-700" },
              { label: "Pending Udhaar", value: formatINR(report.totalReceivables), note: `Tempo billed ${formatINR(report.totalTempo)}`, color: "text-amber-700" },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
                <p className="text-xs font-semibold text-stone-500">{kpi.label}</p>
                <p className={cn("mt-1.5 text-xl font-extrabold tabular-nums sm:text-2xl", kpi.color)}>
                  {kpi.value}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-400">{kpi.note}</p>
              </div>
            ))}
          </section>

          {/* Zero-dependency Responsive SVG Bar Chart */}
          <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-wood-700" />
                <h2 className="text-sm font-bold text-stone-900">
                  Monthly Sales vs Expenses ({report.year})
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-wood-700" /> Sales
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Expenses
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5" style={{ height: 180 }}>
              {report.monthly.map((m) => {
                const salesH = Math.max(m.sales > 0 ? 6 : 2, Math.round((m.sales / maxMonthlyVal) * 140));
                const expH = Math.max(m.expenses > 0 ? 6 : 0, Math.round((m.expenses / maxMonthlyVal) * 140));
                return (
                  <div
                    key={m.monthKey}
                    className="flex flex-col items-center gap-1"
                    title={`${m.month}: Sales ${formatINR(m.sales)} | Expenses ${formatINR(m.expenses)}`}
                  >
                    <div className="flex w-full items-end justify-center gap-0.5" style={{ height: 146 }}>
                      <div
                        className="w-2.5 rounded-t-md bg-wood-700 transition-all sm:w-4"
                        style={{ height: salesH }}
                      />
                      {expH > 0 && (
                        <div
                          className="w-2 rounded-t-md bg-rose-400 transition-all sm:w-3"
                          style={{ height: expH }}
                        />
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-stone-500">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Customers & Best-Selling Products */}
          <section className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-bold text-stone-900">Top Customers</h2>
              </div>
              <div className="mt-3 divide-y divide-stone-100">
                {report.topCustomers.length === 0 ? (
                  <p className="py-4 text-xs text-stone-500">No sales recorded for {report.year}.</p>
                ) : (
                  report.topCustomers.map((c, idx) => (
                    <div key={c.name} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-stone-900">
                          {idx + 1}. {c.name}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {c.billsCount} bill(s)
                          {c.pendingDue > 0 ? ` · Due ${formatINR(c.pendingDue)}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-wood-800">
                        {formatINR(c.revenue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
              <h2 className="text-sm font-bold text-stone-900">Best-Selling Products</h2>
              <div className="mt-3 divide-y divide-stone-100">
                {report.topProducts.length === 0 ? (
                  <p className="py-4 text-xs text-stone-500">No product sales yet for {report.year}.</p>
                ) : (
                  report.topProducts.map((p, idx) => (
                    <div key={p.name} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-stone-900">
                          {idx + 1}. {p.name}
                        </p>
                        <p className="text-[11px] text-stone-500">{p.qty} units sold</p>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-700">
                        {formatINR(p.revenue)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Collections Split */}
          <section className="mt-4 grid grid-cols-3 gap-3">
            {[
              { label: "Cash Collected", value: report.collections.cash },
              { label: "UPI Collected", value: report.collections.upi },
              { label: "Bank Collected", value: report.collections.bank },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-stone-200 bg-white p-3.5 text-center shadow-card">
                <p className="text-[10px] font-bold uppercase text-stone-400">{item.label}</p>
                <p className="mt-1 text-base font-extrabold tabular-nums text-stone-900">
                  {formatINR(item.value)}
                </p>
              </div>
            ))}
          </section>
        </>
      )}

      {/* Ask Your Business (AI) */}
      <section className="mt-5 grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={handleAsk}
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-wood-700" />
            <h2 className="text-sm font-bold text-stone-900">Ask Your Business</h2>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            e.g. &ldquo;Who owes me the most?&rdquo; or &ldquo;Which products are low in stock?&rdquo;
          </p>
          <div className="mt-3 flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question..."
              className="h-11 flex-1 rounded-xl border border-stone-300 px-3 text-xs outline-none focus:border-wood-600"
            />
            <button
              type="submit"
              disabled={askBusy}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-wood-700 text-cream"
              aria-label="Ask AI"
            >
              {askBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          {answer && (
            <div className="mt-3 rounded-xl bg-stone-50 p-3 text-xs leading-relaxed text-stone-800">
              <p className="whitespace-pre-line">{answer}</p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase text-stone-400">
                Source: {answerProvider}
              </p>
            </div>
          )}
        </form>

        {/* Smart WhatsApp Message Drafter */}
        <form
          onSubmit={handleDraftMessage}
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-stone-900">WhatsApp Message Drafter</h2>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <input
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Customer name"
              className="h-10 rounded-xl border border-stone-300 px-3 text-xs"
            />
            <input
              type="number"
              min="0"
              value={draftDue}
              onChange={(e) => setDraftDue(e.target.value)}
              placeholder="Due ₹ (optional)"
              className="h-10 rounded-xl border border-stone-300 px-3 text-xs tabular-nums"
            />
          </div>
          <div className="mt-2 flex gap-1.5">
            {(
              [
                { id: "gentle", label: "Gentle Reminder" },
                { id: "firm", label: "Firm Overdue" },
                { id: "order_ready", label: "Order Ready" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraftTone(opt.id)}
                className={cn(
                  "flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold",
                  draftTone === opt.id
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-600"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={draftBusy}
            className="mt-3 h-10 w-full rounded-xl bg-emerald-600 text-xs font-bold text-white"
          >
            {draftBusy ? "Drafting..." : "Generate Message"}
          </button>
          {draftResult && (
            <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-950">
              <p className="whitespace-pre-line">{draftResult}</p>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(draftResult)}
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-800 shadow-sm"
              >
                <Copy className="h-3 w-3" />
                Copy Text
              </button>
            </div>
          )}
        </form>
      </section>
    </ErpShell>
  );
}
