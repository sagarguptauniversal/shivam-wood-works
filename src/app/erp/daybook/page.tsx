"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, BookOpen, Download } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { downloadCsv } from "@/lib/reports";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DaybookEntry } from "@/lib/types";
import { cn, formatDateIN, formatINR, getTodayIST } from "@/lib/utils";

function shiftDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export default function DaybookPage() {
  const configured = isSupabaseConfigured();
  const today = getTodayIST();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [entries, setEntries] = useState<DaybookEntry[]>([]);
  const [summary, setSummary] = useState({
    cashIn: 0,
    cashOut: 0,
    upiIn: 0,
    upiOut: 0,
    bankIn: 0,
    bankOut: 0,
    totalSales: 0,
    totalPurchases: 0,
  });

  async function loadDaybook(f: string, t: string) {
    if (!configured) {
      const s = demoStore.getState();
      const filteredBills = s.bills.filter(
        (b) => b.status === "active" && b.bill_date >= f && b.bill_date <= t
      );
      const list: DaybookEntry[] = filteredBills.map((b) => ({
        id: `b-${b.id}`,
        date: b.bill_date,
        kind: "sale",
        title: `Bill ${b.bill_number}`,
        subtitle: b.customer_name,
        mode: "INVOICE",
        moneyIn: b.total_amount,
        moneyOut: 0,
      }));
      setEntries(list);
      setSummary({
        cashIn: 0,
        cashOut: 0,
        upiIn: 0,
        upiOut: 0,
        bankIn: 0,
        bankOut: 0,
        totalSales: filteredBills.reduce((acc, b) => acc + b.total_amount, 0),
        totalPurchases: 0,
      });
      return;
    }

    const res = await fetch(`/api/erp/daybook?from=${f}&to=${t}`);
    if (res.ok) {
      const d = await res.json();
      setEntries(d.entries ?? []);
      if (d.summary) setSummary(d.summary);
    }
  }

  useEffect(() => {
    loadDaybook(from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to]);

  function applyPreset(preset: "today" | "yesterday" | "week" | "month") {
    if (preset === "today") {
      setFrom(today);
      setTo(today);
    } else if (preset === "yesterday") {
      const y = shiftDate(today, -1);
      setFrom(y);
      setTo(y);
    } else if (preset === "week") {
      setFrom(shiftDate(today, -6));
      setTo(today);
    } else {
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    }
  }

  function handleExportCsv() {
    downloadCsv(
      `ShivamWoodWorks_Daybook_${from}_to_${to}.csv`,
      ["Date", "Type", "Entry", "Party / Note", "Mode", "Money In (Rs)", "Money Out (Rs)"],
      entries.map((e) => [e.date, e.kind, e.title, e.subtitle, e.mode, e.moneyIn, e.moneyOut])
    );
  }

  return (
    <ErpShell
      title="Daybook & Cashbook"
      subtitle="All sales, payments, purchases, expenses & staff advances"
      showSetupBanner={!configured}
    >
      {/* Quick Presets + Date Pickers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "today" as const, label: "Today" },
            { id: "yesterday" as const, label: "Yesterday" },
            { id: "week" as const, label: "7 Days" },
            { id: "month" as const, label: "This Month" },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-wood-50"
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold text-stone-800"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:max-w-md">
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold"
        />
      </div>

      {/* Cash / UPI / Bank Summary */}
      <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase text-stone-400">Cash Net</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-stone-900">
            {formatINR(summary.cashIn - summary.cashOut)}
          </p>
          <p className="text-[10px] text-stone-500">
            In {formatINR(summary.cashIn)} · Out {formatINR(summary.cashOut)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase text-stone-400">UPI Net</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-stone-900">
            {formatINR(summary.upiIn - summary.upiOut)}
          </p>
          <p className="text-[10px] text-stone-500">
            In {formatINR(summary.upiIn)} · Out {formatINR(summary.upiOut)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase text-stone-400">Bank Net</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-stone-900">
            {formatINR(summary.bankIn - summary.bankOut)}
          </p>
          <p className="text-[10px] text-stone-500">
            In {formatINR(summary.bankIn)} · Out {formatINR(summary.bankOut)}
          </p>
        </div>
        <div className="rounded-2xl border border-wood-200 bg-wood-50 p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase text-wood-700">Total Sales</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-wood-950">
            {formatINR(summary.totalSales)}
          </p>
          <p className="text-[10px] text-wood-700">
            Purchases: {formatINR(summary.totalPurchases)}
          </p>
        </div>
      </section>

      {/* Unified Timeline */}
      <div className="mt-5 divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            <BookOpen className="mx-auto mb-2 h-6 w-6 text-stone-300" />
            No entries recorded between {formatDateIN(from)} and {formatDateIN(to)}.
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    entry.moneyIn > 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  )}
                >
                  {entry.moneyIn > 0 ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-stone-900">{entry.title}</p>
                  <p className="truncate text-[11px] text-stone-500">
                    {entry.subtitle} · {formatDateIN(entry.date)} · {entry.mode}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "shrink-0 text-sm font-extrabold tabular-nums",
                  entry.moneyIn > 0 ? "text-emerald-700" : "text-rose-700"
                )}
              >
                {entry.moneyIn > 0 ? `+${formatINR(entry.moneyIn)}` : `−${formatINR(entry.moneyOut)}`}
              </span>
            </div>
          ))
        )}
      </div>
    </ErpShell>
  );
}
