"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  FileDown,
  Loader2,
  MessageCircle,
  Plus,
  Share2,
  Trash2,
  Truck,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import type { InvoicePdfOptions } from "@/lib/pdf-invoice";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { BillItem, BillRecord, ErpProduct, Party, PaymentMode } from "@/lib/types";
import { amountToWordsINR, buildWhatsAppUrl, cn, formatDateIN, formatINR, getTodayIST } from "@/lib/utils";

type DraftLine = {
  product_id: string | null;
  product_name: string;
  qty: string;
  unit: string;
  rate: string;
  discount_pct: string;
  isLastRate: boolean;
};

function QuickBillContent() {
  const configured = isSupabaseConfigured();
  const searchParams = useSearchParams();
  const preselectedParty = searchParams.get("party") ?? "";

  const [tab, setTab] = useState<"new" | "history">("new");
  const [products, setProducts] = useState<ErpProduct[]>([]);
  const [customers, setCustomers] = useState<Party[]>([]);
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [lastRates, setLastRates] = useState<Record<string, number>>({});
  const [pdfOptions, setPdfOptions] = useState<InvoicePdfOptions>({
    upiId: "9762227392@upi",
    showPrevBalance: true,
    size: "a4",
  });

  // Draft state (strictly Sale Bills — Estimate, Challan & Return removed)
  const [partyId, setPartyId] = useState(preselectedParty);
  const [walkInName, setWalkInName] = useState("");
  const [billDate, setBillDate] = useState(getTodayIST());
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [tempoCharge, setTempoCharge] = useState("");
  const [discount, setDiscount] = useState("");
  const [autoRoundOff, setAutoRoundOff] = useState(true);
  const [payOption, setPayOption] = useState<"credit" | "full" | "partial">("credit");
  const [paidInput, setPaidInput] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const [savedBill, setSavedBill] = useState<BillRecord | null>(null);

  async function refreshAll() {
    if (!configured) {
      const s = demoStore.getState();
      setProducts(s.products);
      setCustomers(s.parties.filter((p) => p.type === "customer"));
      setBills(s.bills.filter((b) => (b.doc_type ?? "sale") === "sale"));
      return;
    }

    const [prodRes, partyRes, billRes, setRes] = await Promise.all([
      fetch("/api/erp/products"),
      fetch("/api/erp/parties"),
      fetch("/api/erp/bills?doc_type=sale"),
      fetch("/api/settings"),
    ]);
    if (prodRes.ok) setProducts((await prodRes.json()).products ?? []);
    if (partyRes.ok) {
      const d = await partyRes.json();
      setCustomers((d.parties ?? []).filter((p: Party) => p.type === "customer"));
    }
    if (billRes.ok) setBills((await billRes.json()).bills ?? []);
    if (setRes.ok) {
      const { settings } = await setRes.json();
      if (settings) {
        setPdfOptions({
          companyName: settings.company_name,
          address: settings.address,
          primaryPhone: settings.primary_phone,
          secondaryPhone: settings.secondary_phone,
          upiId: settings.upi_id,
          bankName: settings.bank_name,
          bankAccountNo: settings.bank_account_no,
          bankIfsc: settings.bank_ifsc,
          bankBranch: settings.bank_branch,
          invoiceTerms: settings.invoice_terms,
          showPrevBalance: settings.show_prev_balance_on_bill ?? true,
          size: settings.invoice_size === "a5" ? "a5" : "a4",
        });
      }
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!partyId) {
      setLastRates({});
      return;
    }
    if (!configured) {
      setLastRates(demoStore.getCustomerLastRates(partyId));
      return;
    }
    fetch(`/api/erp/parties/${partyId}/last-rates`)
      .then((r) => (r.ok ? r.json() : { rates: {} }))
      .then((d) => setLastRates(d.rates ?? {}))
      .catch(() => setLastRates({}));
  }, [partyId, configured]);

  function addProductLine(product: ErpProduct) {
    const remembered = lastRates[product.id];
    const rate = remembered !== undefined ? remembered : Number(product.default_rate);
    setLines((prev) => [
      ...prev,
      {
        product_id: product.id,
        product_name: product.name,
        qty: "1",
        unit: product.unit,
        rate: String(rate),
        discount_pct: "0",
        isLastRate: remembered !== undefined,
      },
    ]);
  }

  function addCustomLine() {
    setLines((prev) => [
      ...prev,
      {
        product_id: null,
        product_name: "Custom Wooden Item",
        qty: "1",
        unit: "pcs",
        rate: "0",
        discount_pct: "0",
        isLastRate: false,
      },
    ]);
  }

  function updateLine(idx: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((line, i) => (i === idx ? { ...line, ...patch } : line)));
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  }

  const lineAmount = (l: DraftLine) => {
    const q = Number(l.qty) || 0;
    const r = Number(l.rate) || 0;
    const d = Math.min(100, Math.max(0, Number(l.discount_pct) || 0));
    return Math.round(q * r * (1 - d / 100) * 100) / 100;
  };

  const subtotal = lines.reduce((sum, l) => sum + lineAmount(l), 0);
  const tempo = Number(tempoCharge) || 0;
  const disc = Number(discount) || 0;
  const rawTotal = Math.max(0, subtotal + tempo - disc);
  const total = autoRoundOff ? Math.round(rawTotal) : rawTotal;
  const roundOff = Math.round((total - rawTotal) * 100) / 100;

  const paidAmount =
    payOption === "full"
      ? total
      : payOption === "partial"
        ? Math.min(total, Number(paidInput) || 0)
        : 0;
  const balanceDue = Math.max(0, total - paidAmount);
  const selectedCustomer = customers.find((c) => c.id === partyId);
  const prevBalance = Number(selectedCustomer?.current_balance ?? 0);

  async function handleSaveBill(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) return;

    const customerName = selectedCustomer?.name || walkInName.trim() || "Walk-in Customer";
    const items: BillItem[] = lines.map((l) => ({
      product_id: l.product_id,
      product_name: l.product_name,
      qty: Number(l.qty) || 0,
      unit: l.unit,
      rate: Number(l.rate) || 0,
      discount_pct: Number(l.discount_pct) || 0,
      line_total: lineAmount(l),
    }));

    setSaving(true);
    if (!configured) {
      const created = demoStore.createBill({
        party_id: partyId || null,
        customer_name: customerName,
        bill_date: billDate,
        tempo_charge: tempo,
        discount_amount: disc,
        paid_amount: paidAmount,
        payment_mode: paymentMode,
        notes,
        items,
      });
      await refreshAll();
      setSavedBill({ ...created, doc_type: "sale", round_off: roundOff, prev_balance: prevBalance });
      setLines([]);
      setTempoCharge("");
      setDiscount("");
      setPaidInput("");
      setNotes("");
      setSaving(false);
      return;
    }

    const res = await fetch("/api/erp/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        party_id: partyId || null,
        customer_name: customerName,
        bill_date: billDate,
        doc_type: "sale",
        tempo_charge: tempo,
        discount_amount: disc,
        round_off: roundOff,
        paid_amount: paidAmount,
        payment_mode: paymentMode,
        notes,
        items: items.map(({ product_id, product_name, qty, unit, rate, discount_pct }) => ({
          product_id,
          product_name,
          qty,
          unit,
          rate,
          discount_pct: discount_pct ?? 0,
        })),
      }),
    });

    const data = await res.json();
    setSaving(false);
    if (res.ok && data.bill) {
      await refreshAll();
      const party = data.bill.parties as { phone?: string | null; address?: string | null } | null;
      setSavedBill({
        ...data.bill,
        doc_type: "sale",
        subtotal: Number(data.bill.subtotal),
        tempo_charge: Number(data.bill.tempo_charge),
        gst_amount: Number(data.bill.gst_amount),
        discount_amount: Number(data.bill.discount_amount),
        round_off: Number(data.bill.round_off ?? 0),
        prev_balance: Number(data.bill.prev_balance ?? prevBalance),
        total_amount: Number(data.bill.total_amount),
        paid_amount: Number(data.bill.paid_amount),
        customer_phone: party?.phone ?? null,
        customer_address: party?.address ?? null,
        items: (data.bill.bill_items ?? []).map((it: Record<string, unknown>) => ({
          id: String(it.id),
          product_id: (it.product_id as string) ?? null,
          product_name: String(it.product_name),
          qty: Number(it.qty),
          unit: String(it.unit),
          rate: Number(it.rate),
          discount_pct: Number(it.discount_pct ?? 0),
          line_total: Number(it.line_total),
        })),
      });
      setLines([]);
      setTempoCharge("");
      setDiscount("");
      setPaidInput("");
      setNotes("");
    }
  }

  async function handlePdfAction(bill: BillRecord, mode: "preview" | "download" | "share") {
    setPdfBusyId(`${bill.id}:${mode}`);
    const { downloadInvoicePdf, previewInvoicePdf, shareOrDownloadInvoicePdf } = await import(
      "@/lib/pdf-invoice"
    );
    if (mode === "preview") await previewInvoicePdf(bill, pdfOptions);
    else if (mode === "download") await downloadInvoicePdf(bill, pdfOptions);
    else await shareOrDownloadInvoicePdf(bill, pdfOptions);
    setPdfBusyId(null);
  }

  async function handleCancelBill(billId: string) {
    if (!configured) {
      demoStore.cancelBill(billId);
      await refreshAll();
      return;
    }
    const res = await fetch(`/api/erp/bills/${billId}/cancel`, { method: "POST" });
    if (res.ok) await refreshAll();
  }

  return (
    <ErpShell
      title="Quick Bill"
      subtitle="Last-rate memory, Tempo Bhada & UPI QR PDF"
      showSetupBanner={!configured}
    >
      <div className="mb-4 inline-flex rounded-xl border border-stone-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab("new")}
          className={cn(
            "rounded-lg px-4 py-1.5 text-xs font-bold transition",
            tab === "new" ? "bg-wood-700 text-cream" : "text-stone-600"
          )}
        >
          New Bill
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={cn(
            "rounded-lg px-4 py-1.5 text-xs font-bold transition",
            tab === "history" ? "bg-wood-700 text-cream" : "text-stone-600"
          )}
        >
          Recent Bills ({bills.length})
        </button>
      </div>

      {savedBill && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
            <div className="flex-1">
              <p className="text-sm font-extrabold text-emerald-950">
                Bill {savedBill.bill_number} Saved!
              </p>
              <p className="text-xs text-emerald-800">
                {savedBill.customer_name} · Total <strong>{formatINR(savedBill.total_amount)}</strong>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handlePdfAction(savedBill, "preview")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-800"
                >
                  {pdfBusyId === `${savedBill.id}:preview` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  Preview PDF
                </button>
                <button
                  type="button"
                  onClick={() => handlePdfAction(savedBill, "download")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-wood-700 px-3.5 text-xs font-bold text-cream"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => handlePdfAction(savedBill, "share")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={() => setSavedBill(null)}
                  className="h-10 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-900"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "new" ? (
        <form onSubmit={handleSaveBill} className="space-y-4">
          {/* Customer & Date */}
          <section className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-card sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Customer</label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm font-medium"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {Number(c.current_balance) > 0 ? `(Prev Due ${formatINR(Number(c.current_balance))})` : ""}
                  </option>
                ))}
              </select>
              {!partyId && (
                <input
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Customer name"
                  className="mt-2 h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
                />
              )}
              {partyId && prevBalance > 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-rose-700">
                  Previous balance: {formatINR(prevBalance)} (shown on PDF)
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Bill Date</label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-medium"
              />
            </div>
          </section>

          {/* Items Picker */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-stone-700">Tap Products to Add</p>
              <button
                type="button"
                onClick={addCustomLine}
                className="rounded-lg border border-wood-200 bg-wood-50 px-2.5 py-1 text-[11px] font-bold text-wood-800"
              >
                + Custom Item
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {products.map((p) => {
                const hasLast = lastRates[p.id] !== undefined;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductLine(p)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold",
                      hasLast
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-stone-200 bg-stone-50 text-stone-800"
                    )}
                  >
                    <Plus className="h-3 w-3" />
                    <span>{p.name.split("(")[0].trim()}</span>
                    <span className="text-[10px] font-bold opacity-75">
                      ₹{hasLast ? lastRates[p.id] : p.default_rate}
                    </span>
                  </button>
                );
              })}
            </div>

            {lines.length > 0 && (
              <div className="mt-4 divide-y divide-stone-100 border-t border-stone-200 pt-2">
                {lines.map((line, idx) => (
                  <div key={`${line.product_id ?? "custom"}-${idx}`} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-1 items-center gap-2">
                        {line.product_id ? (
                          <p className="text-xs font-bold text-stone-900">{line.product_name}</p>
                        ) : (
                          <input
                            value={line.product_name}
                            onChange={(e) => updateLine(idx, { product_name: e.target.value })}
                            className="h-8 flex-1 rounded-lg border border-stone-200 px-2 text-xs font-bold"
                          />
                        )}
                        {line.isLastRate && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Last rate
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        className="text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-stone-500">Qty</label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.qty}
                          onChange={(e) => updateLine(idx, { qty: e.target.value })}
                          className="h-9 w-full rounded-xl border border-stone-300 px-2 text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-stone-500">Rate ₹</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.rate}
                          onChange={(e) => updateLine(idx, { rate: e.target.value, isLastRate: false })}
                          className="h-9 w-full rounded-xl border border-stone-300 px-2 text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-stone-500">Disc %</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="any"
                          value={line.discount_pct}
                          onChange={(e) => updateLine(idx, { discount_pct: e.target.value })}
                          className="h-9 w-full rounded-xl border border-stone-300 px-2 text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div className="flex flex-col justify-end text-right">
                        <span className="text-[10px] font-semibold text-stone-400">Amt</span>
                        <span className="pb-1.5 text-xs font-extrabold tabular-nums text-stone-900">
                          {formatINR(lineAmount(line))}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tempo, Discount, Round Off & Payment */}
          <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-stone-700">
                  <Truck className="h-3.5 w-3.5 text-wood-700" />
                  Tempo / Bhada (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={tempoCharge}
                  onChange={(e) => setTempoCharge(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Bill Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm font-bold tabular-nums"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-stone-700">Payment</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "credit" as const, label: "Credit (Udhaar)" },
                  { id: "full" as const, label: "Paid Full" },
                  { id: "partial" as const, label: "Partial" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPayOption(opt.id)}
                    className={cn(
                      "h-10 rounded-xl border text-xs font-bold",
                      payOption === opt.id
                        ? "border-wood-700 bg-wood-700 text-cream"
                        : "border-stone-200 bg-stone-50 text-stone-600"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {payOption !== "credit" && (
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {payOption === "partial" && (
                    <input
                      type="number"
                      min="0"
                      max={total}
                      placeholder="Amount ₹"
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      className="h-10 rounded-xl border border-stone-300 px-3 text-sm font-bold tabular-nums"
                    />
                  )}
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                    className={cn(
                      "h-10 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold uppercase",
                      payOption === "full" && "col-span-2"
                    )}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                  </select>
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600">
              <input
                type="checkbox"
                checked={autoRoundOff}
                onChange={(e) => setAutoRoundOff(e.target.checked)}
                className="h-4 w-4 rounded accent-wood-700"
              />
              Auto round off to nearest ₹1
            </label>

            <input
              placeholder="Note (e.g. Tempo number / delivery instructions)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
            />

            <div className="space-y-1.5 rounded-xl bg-stone-50 p-3.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(subtotal)}</span>
              </div>
              {tempo > 0 && (
                <div className="flex justify-between text-stone-600">
                  <span>Tempo / Bhada</span>
                  <span className="font-semibold tabular-nums">{formatINR(tempo)}</span>
                </div>
              )}
              {disc > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-semibold tabular-nums">−{formatINR(disc)}</span>
                </div>
              )}
              {roundOff !== 0 && (
                <div className="flex justify-between text-xs text-stone-500">
                  <span>Round Off</span>
                  <span className="tabular-nums">{roundOff > 0 ? `+${roundOff}` : roundOff}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-stone-900">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(total)}</span>
              </div>
              {total > 0 && (
                <p className="text-[11px] font-medium italic text-stone-500">
                  {amountToWordsINR(total)}
                </p>
              )}
              <div className="flex justify-between text-xs font-bold text-rose-700">
                <span>Current Due</span>
                <span className="tabular-nums">{formatINR(balanceDue)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || lines.length === 0}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-wood-700 text-sm font-bold text-cream shadow-sm hover:bg-wood-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Bill ({formatINR(total)})
            </button>
          </section>
        </form>
      ) : (
        <div className="space-y-3">
          {bills.map((bill) => (
            <div
              key={bill.id}
              className={cn(
                "rounded-2xl border border-stone-200 bg-white p-4 shadow-card",
                bill.status === "cancelled" && "opacity-60"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-wood-800">{bill.bill_number}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        bill.status === "cancelled"
                          ? "bg-stone-200 text-stone-700"
                          : bill.payment_status === "paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : bill.payment_status === "partial"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                      )}
                    >
                      {bill.status === "cancelled" ? "Cancelled" : bill.payment_status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-stone-900">{bill.customer_name}</p>
                  <p className="text-[11px] text-stone-500">
                    {formatDateIN(bill.bill_date)} · {bill.items.length} item(s)
                    {bill.tempo_charge > 0 ? ` · Tempo ${formatINR(bill.tempo_charge)}` : ""}
                  </p>
                </div>
                <p className="text-lg font-extrabold tabular-nums text-stone-900">
                  {formatINR(bill.total_amount)}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={() => handlePdfAction(bill, "preview")}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => handlePdfAction(bill, "download")}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-wood-700 px-3 text-xs font-bold text-cream"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => handlePdfAction(bill, "share")}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
                {bill.customer_phone && (
                  <a
                    href={buildWhatsAppUrl(
                      bill.customer_phone,
                      `Namaste ${bill.customer_name},\nBill *${bill.bill_number}* from Shivam Wood Works\nTotal: ${formatINR(bill.total_amount)}\nDue: ${formatINR(Math.max(0, bill.total_amount - bill.paid_amount))}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-white px-2.5 text-xs font-bold text-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                )}
                {bill.status === "active" && (
                  <button
                    type="button"
                    onClick={() => handleCancelBill(bill.id)}
                    className="inline-flex h-9 items-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </ErpShell>
  );
}

export default function QuickBillPage() {
  return (
    <Suspense
      fallback={
        <ErpShell title="Quick Bill" subtitle="Loading...">
          <div className="h-40 animate-pulse rounded-2xl bg-white" />
        </ErpShell>
      }
    >
      <QuickBillContent />
    </Suspense>
  );
}
