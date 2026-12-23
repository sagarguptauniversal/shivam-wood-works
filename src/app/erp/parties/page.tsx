"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Check, MessageCircle, Phone, Plus, ReceiptText, Search, Wallet } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Party, PartyType, PaymentMode } from "@/lib/types";
import { buildWhatsAppUrl, cn, formatINR } from "@/lib/utils";

export default function PartiesPage() {
  const configured = isSupabaseConfigured();
  const [parties, setParties] = useState<Party[]>([]);
  const [filter, setFilter] = useState<"all" | PartyType>("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [payingParty, setPayingParty] = useState<Party | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState<PaymentMode>("cash");
  const [payNote, setPayNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Add Party form
  const [name, setName] = useState("");
  const [type, setType] = useState<PartyType>("customer");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [openingBalance, setOpeningBalance] = useState("0");

  async function refresh() {
    if (!configured) {
      setParties(demoStore.getState().parties);
      return;
    }
    const res = await fetch("/api/erp/parties");
    if (res.ok) {
      const data = await res.json();
      setParties(data.parties ?? []);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  async function handleAddParty(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      type,
      name: name.trim(),
      phone: phone.trim() || null,
      address: address.trim() || null,
      notes: null,
      current_balance: Number(openingBalance) || 0,
    };

    if (!configured) {
      demoStore.saveParty(payload);
      await refresh();
      setShowAdd(false);
      setName("");
      setPhone("");
      setAddress("");
      setOpeningBalance("0");
      notify("Party added.");
      return;
    }

    const res = await fetch("/api/erp/parties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refresh();
      setShowAdd(false);
      setName("");
      setPhone("");
      setAddress("");
      setOpeningBalance("0");
      notify("Party saved.");
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingParty) return;
    const amount = Number(payAmount) || 0;
    if (amount <= 0) return;
    const direction = payingParty.type === "customer" ? "in" : "out";

    if (!configured) {
      demoStore.recordPayment({
        party_id: payingParty.id,
        direction,
        mode: payMode,
        amount,
        note: payNote || undefined,
      });
      await refresh();
      setPayingParty(null);
      setPayAmount("");
      setPayNote("");
      notify(`Payment ${direction === "in" ? "received" : "recorded"} — balance updated.`);
      return;
    }

    const res = await fetch("/api/erp/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        party_id: payingParty.id,
        direction,
        mode: payMode,
        amount,
        note: payNote || undefined,
      }),
    });
    if (res.ok) {
      await refresh();
      setPayingParty(null);
      setPayAmount("");
      setPayNote("");
      notify("Payment saved & balance updated.");
    }
  }

  const totalToReceive = parties
    .filter((p) => p.type === "customer" && p.current_balance > 0)
    .reduce((sum, p) => sum + Number(p.current_balance), 0);
  const totalToPay = parties
    .filter((p) => p.type === "supplier" && p.current_balance > 0)
    .reduce((sum, p) => sum + Number(p.current_balance), 0);

  const visible = parties
    .filter((p) => (filter === "all" ? true : p.type === filter))
    .filter((p) =>
      search.trim()
        ? p.name.toLowerCase().includes(search.toLowerCase()) ||
          (p.phone ?? "").includes(search.trim())
        : true
    );

  return (
    <ErpShell
      title="Parties & Udhaar"
      subtitle="Running balances, payments & WhatsApp reminders"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            To Collect (Udhaar)
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-900">
            {formatINR(totalToReceive)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
            To Pay (Suppliers)
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-stone-900">
            {formatINR(totalToPay)}
          </p>
        </div>
      </div>

      {/* Filters & Add */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          {(["all", "customer", "supplier"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition",
                filter === t ? "bg-wood-700 text-cream" : "text-stone-600"
              )}
            >
              {t === "all" ? "All" : `${t}s`}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-wood-700 px-4 py-2 text-xs font-bold text-cream shadow-sm hover:bg-wood-800"
        >
          <Plus className="h-4 w-4" />
          Add Party
        </button>
      </div>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search party name or phone..."
          className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-10 pr-3 text-xs font-medium outline-none focus:border-wood-600"
        />
      </div>

      {/* Add Party Form */}
      {showAdd && (
        <form
          onSubmit={handleAddParty}
          className="mt-4 grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card sm:grid-cols-2"
        >
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Party Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shop / Factory / Customer name"
              className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as PartyType)}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
              >
                <option value="customer">Customer</option>
                <option value="supplier">Supplier</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Opening Bal (₹)</label>
              <input
                type="number"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
            </div>
          </div>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="WhatsApp / Mobile Number"
            className="h-11 rounded-xl border border-stone-300 px-3 text-sm"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Area / Address (optional)"
            className="h-11 rounded-xl border border-stone-300 px-3 text-sm"
          />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-wood-700 px-5 py-2 text-xs font-bold text-cream"
            >
              Save Party
            </button>
          </div>
        </form>
      )}

      {/* Payment Modal */}
      {payingParty && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-stone-900">
              {payingParty.type === "customer" ? "Receive Payment" : "Pay Supplier"}
            </h3>
            <p className="text-xs text-stone-500">
              {payingParty.name} · Current Due:{" "}
              <strong>{formatINR(Number(payingParty.current_balance))}</strong>
            </p>

            <input
              type="number"
              min="1"
              step="any"
              required
              autoFocus
              placeholder="Amount (₹)"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="mt-4 h-12 w-full rounded-xl border border-stone-300 px-3 text-lg font-extrabold tabular-nums outline-none focus:border-wood-600"
            />

            <div className="mt-3 grid grid-cols-3 gap-2">
              {(["cash", "upi", "bank"] as PaymentMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPayMode(mode)}
                  className={cn(
                    "h-10 rounded-xl border text-xs font-bold uppercase",
                    payMode === mode
                      ? "border-wood-700 bg-wood-700 text-cream"
                      : "border-stone-200 text-stone-600"
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>

            <input
              placeholder="Note (optional)"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="mt-3 h-10 w-full rounded-xl border border-stone-300 px-3 text-xs"
            />

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPayingParty(null)}
                className="h-11 flex-1 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-1 rounded-xl bg-emerald-600 text-xs font-bold text-white"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Parties Cards */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {visible.map((party) => {
          const bal = Number(party.current_balance);
          const reminderUrl =
            party.phone && party.type === "customer" && bal > 0
              ? buildWhatsAppUrl(
                  party.phone,
                  `Namaste ${party.name},\nThis is a gentle reminder from Shivam Wood Works, Bhiwandi.\nYour pending balance is ${formatINR(bal)}.\nKindly share payment at your convenience. Thank you!\nContact: 9762227392`
                )
              : null;

          return (
            <div
              key={party.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase",
                      party.type === "customer"
                        ? "bg-wood-100 text-wood-800"
                        : "bg-stone-100 text-stone-600"
                    )}
                  >
                    {party.type}
                  </span>
                  <Link
                    href={`/erp/parties/${party.id}`}
                    className="mt-1.5 block truncate text-sm font-bold text-stone-900 hover:text-wood-700 hover:underline"
                  >
                    {party.name}
                  </Link>
                  {party.phone && (
                    <a
                      href={`tel:+91${party.phone.replace(/\D/g, "").slice(-10)}`}
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-stone-500 hover:underline"
                    >
                      <Phone className="h-3 w-3" />
                      {party.phone}
                    </a>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase text-stone-400">
                    {party.type === "customer" ? "Receivable" : "Payable"}
                  </p>
                  <p
                    className={cn(
                      "text-lg font-extrabold tabular-nums",
                      bal > 0
                        ? party.type === "customer"
                          ? "text-rose-700"
                          : "text-amber-700"
                        : "text-emerald-700"
                    )}
                  >
                    {formatINR(Math.abs(bal))}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setPayingParty(party);
                    setPayAmount(bal > 0 ? String(bal) : "");
                  }}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  {party.type === "customer" ? "Payment In" : "Payment Out"}
                </button>
                <Link
                  href={`/erp/parties/${party.id}`}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-wood-200 bg-wood-50 px-3 text-xs font-bold text-wood-800"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Khata
                </Link>
                {party.type === "customer" && (
                  <Link
                    href={`/erp/bill?party=${party.id}`}
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700"
                  >
                    <ReceiptText className="h-3.5 w-3.5" />
                    Bill
                  </Link>
                )}
                {reminderUrl && (
                  <a
                    href={reminderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800"
                    aria-label="Send WhatsApp payment reminder"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Remind
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ErpShell>
  );
}
