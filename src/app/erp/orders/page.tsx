"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, ClipboardList, MessageCircle, Plus, ReceiptText, Trash2 } from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ErpProduct, OrderItem, OrderRecord, OrderStatus, Party } from "@/lib/types";
import { buildWhatsAppUrl, cn, formatDateIN, formatINR } from "@/lib/utils";

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  ready: "bg-blue-50 text-blue-800 border-blue-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  billed: "bg-stone-100 text-stone-700 border-stone-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function OrdersPage() {
  const configured = isSupabaseConfigured();
  const router = useRouter();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<Party[]>([]);
  const [products, setProducts] = useState<ErpProduct[]>([]);
  const [filter, setFilter] = useState<"active" | "billed" | "all">("active");
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [partyId, setPartyId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [advancePaid, setAdvancePaid] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);

  async function refresh() {
    if (!configured) return;
    const [ordRes, partyRes, prodRes] = await Promise.all([
      fetch("/api/erp/orders"),
      fetch("/api/erp/parties"),
      fetch("/api/erp/products"),
    ]);
    if (ordRes.ok) {
      const d = await ordRes.json();
      setOrders(d.orders ?? []);
    }
    if (partyRes.ok) {
      const d = await partyRes.json();
      setCustomers((d.parties ?? []).filter((p: Party) => p.type === "customer"));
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

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  function addItem(p: ErpProduct) {
    setItems((prev) => [
      ...prev,
      { product_id: p.id, product_name: p.name, qty: 100, unit: p.unit, rate: Number(p.default_rate) },
    ]);
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    const selected = customers.find((c) => c.id === partyId);
    const name = selected?.name || customerName.trim() || "Walk-in Buyer";

    if (!configured) {
      const est = items.reduce((s, i) => s + i.qty * i.rate, 0);
      setOrders((prev) => [
        {
          id: `ord-${Date.now()}`,
          party_id: partyId || null,
          customer_name: name,
          status: "pending",
          due_date: dueDate || null,
          advance_paid: Number(advancePaid) || 0,
          estimated_total: est,
          linked_bill_id: null,
          notes: notes || null,
          items,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setShowAdd(false);
      setItems([]);
      setCustomerName("");
      setAdvancePaid("0");
      setNotes("");
      notify("Order added (preview mode).");
      return;
    }

    const res = await fetch("/api/erp/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        party_id: partyId || null,
        customer_name: name,
        due_date: dueDate || null,
        advance_paid: Number(advancePaid) || 0,
        notes,
        items,
      }),
    });

    if (res.ok) {
      await refresh();
      setShowAdd(false);
      setItems([]);
      setCustomerName("");
      setAdvancePaid("0");
      setNotes("");
      notify("Order saved.");
    }
  }

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    // Optimistic instant update
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    if (!configured) return;

    await fetch("/api/erp/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: orderId, status }),
    });
  }

  async function handleConvertToBill(order: OrderRecord) {
    if (!configured) {
      handleStatusChange(order.id, "billed");
      notify("Order converted to bill (preview mode).");
      return;
    }

    const res = await fetch(`/api/erp/orders/${order.id}/convert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tempo_charge: 0, payment_mode: "cash" }),
    });
    if (res.ok) {
      await refresh();
      notify("Converted to Bill! Advance carried over & stock updated.");
      router.push("/erp/bill");
    }
  }

  const visible = orders.filter((o) => {
    if (filter === "active") return o.status === "pending" || o.status === "ready" || o.status === "delivered";
    if (filter === "billed") return o.status === "billed";
    return true;
  });

  return (
    <ErpShell
      title="Order Book"
      subtitle="Made-to-order industrial & bulk orders"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          {(["active", "billed", "all"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-bold capitalize transition",
                filter === t ? "bg-wood-700 text-cream" : "text-stone-600"
              )}
            >
              {t}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-wood-700 px-4 py-2 text-xs font-bold text-cream shadow-sm hover:bg-wood-800"
        >
          <Plus className="h-4 w-4" />
          New Order
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateOrder}
          className="mt-4 space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Customer</label>
              <select
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                <option value="">Custom / New Buyer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {!partyId && (
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Buyer / factory name"
                  className="mt-2 h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700">Advance (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(e.target.value)}
                  className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-stone-700">Tap Products to Add</p>
            <div className="flex flex-wrap gap-1.5">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addItem(p)}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold hover:bg-wood-50"
                >
                  <Plus className="h-3 w-3" />
                  {p.name.split("(")[0].trim()}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { product_id: null, product_name: "Custom Wooden Item", qty: 100, unit: "pcs", rate: 0 },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-xl border border-wood-200 bg-wood-50 px-3 py-1.5 text-xs font-bold text-wood-800"
              >
                <Plus className="h-3 w-3" />
                Custom Item
              </button>
            </div>

            {items.length > 0 && (
              <div className="mt-3 divide-y divide-stone-100 rounded-xl border border-stone-200 px-3">
                {items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2 py-2.5">
                    <input
                      value={item.product_name}
                      onChange={(e) =>
                        setItems((p) =>
                          p.map((row, i) => (i === idx ? { ...row, product_name: e.target.value } : row))
                        )
                      }
                      className="col-span-5 h-9 rounded-lg border border-stone-200 px-2 text-xs font-semibold"
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) =>
                        setItems((p) =>
                          p.map((row, i) => (i === idx ? { ...row, qty: Number(e.target.value) || 0 } : row))
                        )
                      }
                      className="col-span-3 h-9 rounded-lg border border-stone-200 px-2 text-xs font-bold tabular-nums"
                    />
                    <input
                      type="number"
                      min="0"
                      value={item.rate}
                      onChange={(e) =>
                        setItems((p) =>
                          p.map((row, i) => (i === idx ? { ...row, rate: Number(e.target.value) || 0 } : row))
                        )
                      }
                      placeholder="Rate"
                      className="col-span-3 h-9 rounded-lg border border-stone-200 px-2 text-xs font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}
                      className="col-span-1 flex justify-end text-stone-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <input
            placeholder="Notes / specs (size, wood, polish, delivery note)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-10 w-full rounded-xl border border-stone-200 px-3 text-xs"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={items.length === 0}
              className="rounded-xl bg-wood-700 px-5 py-2 text-xs font-bold text-cream disabled:opacity-50"
            >
              Save Order
            </button>
          </div>
        </form>
      )}

      {/* Orders List */}
      <div className="mt-4 space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500 shadow-card">
            <ClipboardList className="mx-auto mb-2 h-6 w-6 text-stone-300" />
            No orders here yet. Add your pending Knife Handle, Power Loom Bobbin, or bulk dealer orders above.
          </div>
        ) : (
          visible.map((order) => {
            const waUrl = order.customer_phone
              ? buildWhatsAppUrl(
                  order.customer_phone,
                  `Namaste ${order.customer_name},\nUpdate from Shivam Wood Works: your order is currently *${order.status.toUpperCase()}*.${order.due_date ? ` Due date: ${formatDateIN(order.due_date)}.` : ""}`
                )
              : null;

            return (
              <div
                key={order.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase",
                          STATUS_STYLES[order.status]
                        )}
                      >
                        {order.status}
                      </span>
                      {order.due_date && (
                        <span className="text-[11px] font-semibold text-stone-500">
                          Due {formatDateIN(order.due_date)}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-stone-900">
                      {order.customer_name}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {order.items.map((i) => `${i.qty} ${i.unit} ${i.product_name.split("(")[0].trim()}`).join(" · ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold tabular-nums text-stone-900">
                      {formatINR(order.estimated_total)}
                    </p>
                    {order.advance_paid > 0 && (
                      <p className="text-[11px] font-semibold text-emerald-700">
                        Advance: {formatINR(order.advance_paid)}
                      </p>
                    )}
                  </div>
                </div>

                {order.notes && (
                  <p className="mt-2 rounded-lg bg-stone-50 px-3 py-1.5 text-[11px] text-stone-600">
                    {order.notes}
                  </p>
                )}

                {order.status !== "billed" && order.status !== "cancelled" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                    {(["pending", "ready", "delivered"] as OrderStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(order.id, st)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-[11px] font-bold capitalize",
                          order.status === st
                            ? "border-wood-700 bg-wood-700 text-cream"
                            : "border-stone-200 bg-stone-50 text-stone-600"
                        )}
                      >
                        {st}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleConvertToBill(order)}
                      className="ml-auto inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Convert to Bill
                    </button>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </ErpShell>
  );
}
