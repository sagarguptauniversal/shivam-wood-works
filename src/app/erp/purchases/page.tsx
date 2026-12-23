"use client";

import { useEffect, useState } from "react";
import { Check, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ErpProduct, Party, PaymentMode, PurchaseItem, PurchaseRecord } from "@/lib/types";
import { cn, formatDateIN, formatINR, getTodayIST } from "@/lib/utils";

export default function PurchasesPage() {
  const configured = isSupabaseConfigured();
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [suppliers, setSuppliers] = useState<Party[]>([]);
  const [products, setProducts] = useState<ErpProduct[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [partyId, setPartyId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierBillNo, setSupplierBillNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(getTodayIST());
  const [transportCharge, setTransportCharge] = useState("0");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("cash");
  const [addToStock, setAddToStock] = useState(false);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseItem[]>([
    { product_id: null, item_name: "Hardwood Timber / Planks", qty: 1, unit: "lot", rate: 0, line_total: 0 },
  ]);

  async function refresh() {
    if (!configured) return;
    const [purRes, partyRes, prodRes] = await Promise.all([
      fetch("/api/erp/purchases"),
      fetch("/api/erp/parties"),
      fetch("/api/erp/products"),
    ]);
    if (purRes.ok) {
      const d = await purRes.json();
      setPurchases(d.purchases ?? []);
    }
    if (partyRes.ok) {
      const d = await partyRes.json();
      setSuppliers((d.parties ?? []).filter((p: Party) => p.type === "supplier"));
    }
    if (prodRes.ok) {
      const d = await prodRes.json();
      setProducts(d.products ?? []);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subtotal = items.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const total = subtotal + (Number(transportCharge) || 0);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const sel = suppliers.find((s) => s.id === partyId);
    const name = sel?.name || supplierName.trim() || "Supplier";
    if (items.length === 0) return;

    if (!configured) {
      setPurchases((prev) => [
        {
          id: `pur-${Date.now()}`,
          purchase_number: `PUR-${2001 + prev.length}`,
          supplier_bill_no: supplierBillNo || null,
          party_id: partyId || null,
          supplier_name: name,
          purchase_date: purchaseDate,
          subtotal,
          transport_charge: Number(transportCharge) || 0,
          total_amount: total,
          paid_amount: Number(paidAmount) || 0,
          payment_status:
            Number(paidAmount) >= total ? "paid" : Number(paidAmount) > 0 ? "partial" : "unpaid",
          add_to_stock: addToStock,
          notes: notes || null,
          items: items.map((i) => ({ ...i, line_total: i.qty * i.rate })),
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setShowAdd(false);
      setToast("Purchase bill saved (preview mode).");
      setTimeout(() => setToast(null), 2500);
      return;
    }

    const res = await fetch("/api/erp/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        party_id: partyId || null,
        supplier_name: name,
        supplier_bill_no: supplierBillNo || null,
        purchase_date: purchaseDate,
        transport_charge: Number(transportCharge) || 0,
        paid_amount: Number(paidAmount) || 0,
        payment_mode: paymentMode,
        add_to_stock: addToStock,
        notes,
        items: items.map(({ product_id, item_name, qty, unit, rate }) => ({
          product_id,
          item_name,
          qty,
          unit,
          rate,
        })),
      }),
    });

    if (res.ok) {
      await refresh();
      setShowAdd(false);
      setToast("Purchase bill recorded & supplier balance updated.");
      setTimeout(() => setToast(null), 2500);
    }
  }

  return (
    <ErpShell
      title="Purchase Bills"
      subtitle="Supplier bills for timber, polish, blades & goods"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-stone-500">
          Total Purchases: <strong>{purchases.length}</strong>
        </p>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-wood-700 px-4 text-xs font-bold text-cream"
        >
          <Plus className="h-4 w-4" />
          Add Purchase Bill
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSave}
          className="mt-4 space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Supplier</label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="">Walk-in / Other Supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {!partyId && (
                <input
                  required
                  placeholder="Supplier name"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="mt-2 h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Date</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Bill No (Optional)</label>
                <input
                  value={supplierBillNo}
                  onChange={(e) => setSupplierBillNo(e.target.value)}
                  placeholder="SUP-123"
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-stone-700">Items Purchased</p>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { product_id: null, item_name: "", qty: 1, unit: "pcs", rate: 0, line_total: 0 },
                  ])
                }
                className="text-xs font-bold text-wood-700"
              >
                + Add Line
              </button>
            </div>
            {products.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {products.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          product_id: p.id,
                          item_name: p.name,
                          qty: 10,
                          unit: p.unit,
                          rate: Number(p.purchase_rate ?? p.default_rate),
                          line_total: 0,
                        },
                      ])
                    }
                    className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    + {p.name.split("(")[0].trim()}
                  </button>
                ))}
              </div>
            )}

            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  required
                  placeholder="Item (e.g. Timber / Polish)"
                  value={item.item_name}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((r, i) => (i === idx ? { ...r, item_name: e.target.value } : r))
                    )
                  }
                  className="col-span-5 h-10 rounded-xl border border-stone-200 px-2.5 text-xs"
                />
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={item.qty}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) || 0 } : r))
                    )
                  }
                  className="col-span-3 h-10 rounded-xl border border-stone-200 px-2 text-xs font-bold tabular-nums"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Rate"
                  value={item.rate}
                  onChange={(e) =>
                    setItems((p) =>
                      p.map((r, i) => (i === idx ? { ...r, rate: Number(e.target.value) || 0 } : r))
                    )
                  }
                  className="col-span-3 h-10 rounded-xl border border-stone-200 px-2 text-xs font-bold tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
                  className="col-span-1 flex items-center justify-center text-stone-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <input
              type="number"
              min="0"
              placeholder="Tempo / Freight ₹"
              value={transportCharge}
              onChange={(e) => setTransportCharge(e.target.value)}
              className="h-10 rounded-xl border border-stone-300 px-2.5 text-xs tabular-nums"
            />
            <input
              type="number"
              min="0"
              placeholder="Paid Now ₹"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className="h-10 rounded-xl border border-stone-300 px-2.5 text-xs font-bold tabular-nums"
            />
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className="h-10 rounded-xl border border-stone-300 bg-white px-2.5 text-xs font-bold uppercase"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank">Bank</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700">
            <input
              type="checkbox"
              checked={addToStock}
              onChange={(e) => setAddToStock(e.target.checked)}
              className="h-4 w-4 rounded accent-wood-700"
            />
            Also add linked products to Finished Stock automatically
          </label>

          <input
            placeholder="Optional notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
          />

          <div className="flex items-center justify-between border-t border-stone-100 pt-3">
            <span className="text-sm font-extrabold text-stone-900">
              Total: {formatINR(total)}
            </span>
            <button
              type="submit"
              className="h-10 rounded-xl bg-wood-700 px-5 text-xs font-bold text-cream"
            >
              Save Purchase Bill
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 space-y-3">
        {purchases.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500 shadow-card">
            <ShoppingBag className="mx-auto mb-2 h-6 w-6 text-stone-300" />
            No purchase bills logged yet. Track timber, polish, Vili blades &amp; supplier credit here.
          </div>
        ) : (
          purchases.map((pur) => (
            <div key={pur.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold text-wood-800">{pur.purchase_number}</span>
                  {pur.supplier_bill_no && (
                    <span className="ml-2 text-[11px] text-stone-400">Ref: {pur.supplier_bill_no}</span>
                  )}
                  <h3 className="mt-1 text-sm font-bold text-stone-900">{pur.supplier_name}</h3>
                  <p className="text-[11px] text-stone-500">
                    {formatDateIN(pur.purchase_date)} · {pur.items.length} item(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold tabular-nums text-stone-900">
                    {formatINR(pur.total_amount)}
                  </p>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      pur.payment_status === "paid"
                        ? "bg-emerald-50 text-emerald-700"
                        : pur.payment_status === "partial"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700"
                    )}
                  >
                    {pur.payment_status}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </ErpShell>
  );
}
