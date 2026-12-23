"use client";

import { useEffect, useState } from "react";
import { Check, IndianRupee, Plus, Trash2 } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ExpenseRecord, PaymentMode } from "@/lib/types";
import { cn, formatDateIN, formatINR, getTodayIST } from "@/lib/utils";

const CATEGORIES = [
  "Tempo / Transport",
  "Timber / Wood",
  "Polish / Hardware",
  "Electricity",
  "Machine Repair",
  "Tea / Misc",
  "Other",
];

export default function ExpensesPage() {
  const configured = isSupabaseConfigured();
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [expenseDate, setExpenseDate] = useState(getTodayIST());
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  async function refresh() {
    if (!configured) return;
    const res = await fetch("/api/erp/expenses");
    if (res.ok) {
      const d = await res.json();
      setExpenses(d.expenses ?? []);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount) || 0;
    if (num <= 0) return;

    if (!configured) {
      setExpenses((prev) => [
        {
          id: `exp-${Date.now()}`,
          category,
          amount: num,
          mode,
          expense_date: expenseDate,
          note: note || null,
          receipt_url: null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setAmount("");
      setNote("");
      setToast("Expense added (preview mode).");
      setTimeout(() => setToast(null), 2200);
      return;
    }

    const res = await fetch("/api/erp/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, amount: num, mode, expense_date: expenseDate, note }),
    });
    if (res.ok) {
      await refresh();
      setAmount("");
      setNote("");
      setToast("Expense saved.");
      setTimeout(() => setToast(null), 2200);
    }
  }

  async function handleDelete(id: string) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    if (!configured) return;
    await fetch(`/api/erp/expenses?id=${id}`, { method: "DELETE" });
  }

  const currentMonth = getTodayIST().slice(0, 7);
  const monthTotal = expenses
    .filter((e) => e.expense_date.startsWith(currentMonth))
    .reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <ErpShell
      title="Workshop Expenses"
      subtitle="Quick daily cash/UPI/bank expense tracking"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      <div className="mb-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
          This Month&apos;s Expenses
        </p>
        <p className="mt-1 text-2xl font-extrabold tabular-nums text-stone-900">
          {formatINR(monthTotal)}
        </p>
      </div>

      {/* Fast Add Form */}
      <form
        onSubmit={handleAdd}
        className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
      >
        <p className="text-xs font-bold text-stone-700">Quick Add Expense</p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-bold transition",
                category === cat
                  ? "border-wood-700 bg-wood-700 text-cream"
                  : "border-stone-200 bg-stone-50 text-stone-600"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <input
            type="number"
            min="1"
            step="any"
            required
            placeholder="Amount (₹)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-11 rounded-xl border border-stone-300 px-3 text-base font-bold tabular-nums outline-none focus:border-wood-600"
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as PaymentMode)}
            className="h-11 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold uppercase"
          >
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank">Bank</option>
          </select>
          <input
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="col-span-2 h-11 rounded-xl border border-stone-300 px-3 text-xs sm:col-span-1"
          />
        </div>

        <input
          placeholder="Optional note (e.g. Tempo to Kalyan road)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
        />

        <button
          type="submit"
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-wood-700 text-xs font-bold text-cream hover:bg-wood-800"
        >
          <Plus className="h-4 w-4" />
          Save Expense
        </button>
      </form>

      {/* Recent Expenses */}
      <div className="mt-5 divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
        {expenses.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            <IndianRupee className="mx-auto mb-2 h-6 w-6 text-stone-300" />
            No expenses logged yet.
          </div>
        ) : (
          expenses.map((exp) => (
            <div key={exp.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-xs font-bold text-stone-900">{exp.category}</p>
                <p className="text-[11px] text-stone-500">
                  {formatDateIN(exp.expense_date)} · {exp.mode.toUpperCase()}
                  {exp.note ? ` · ${exp.note}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-extrabold tabular-nums text-rose-700">
                  {formatINR(exp.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(exp.id)}
                  className="text-stone-400 hover:text-rose-600"
                  aria-label="Delete expense"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </ErpShell>
  );
}
