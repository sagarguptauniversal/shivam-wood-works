"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Globe,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { ErpShell } from "@/components/erp/ErpShell";
import { demoStore } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { ErpProduct, ProductCategory, StockMovement } from "@/lib/types";
import { cn, formatDateIN, formatINR } from "@/lib/utils";

export default function InventoryPage() {
  const configured = isSupabaseConfigured();
  const [products, setProducts] = useState<ErpProduct[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [tab, setTab] = useState<"stock" | "log">("stock");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | ProductCategory | "low">("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState<ErpProduct | null>(null);
  const [adjustQty, setAdjustQty] = useState("");
  const [adjustMode, setAdjustMode] = useState<"in" | "out">("in");
  const [adjustNote, setAdjustNote] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Add / Edit Product form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ProductCategory>("household");
  const [unit, setUnit] = useState("pcs");
  const [stockQty, setStockQty] = useState("0");
  const [lowAlert, setLowAlert] = useState("10");
  const [purchaseRate, setPurchaseRate] = useState("0");
  const [defaultRate, setDefaultRate] = useState("0");
  const [stockOverride, setStockOverride] = useState<"auto" | "made_to_order">("auto");
  const [isPublished, setIsPublished] = useState(true);

  async function refresh() {
    if (!configured) {
      const s = demoStore.getState();
      setProducts(s.products);
      setMovements(s.movements);
      return;
    }
    const [prodRes, movRes] = await Promise.all([
      fetch("/api/erp/products"),
      fetch("/api/erp/stock"),
    ]);
    if (prodRes.ok) {
      const pd = await prodRes.json();
      setProducts(pd.products ?? []);
    }
    if (movRes.ok) {
      const md = await movRes.json();
      setMovements(md.movements ?? []);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showMsg(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setCategory("household");
    setUnit("pcs");
    setStockQty("0");
    setLowAlert("10");
    setPurchaseRate("0");
    setDefaultRate("0");
    setStockOverride("auto");
    setIsPublished(true);
    setShowForm(false);
  }

  function openEdit(product: ErpProduct) {
    setEditingId(product.id);
    setName(product.name);
    setCategory(product.category);
    setUnit(product.unit);
    setStockQty(String(product.stock_qty));
    setLowAlert(String(product.low_stock_alert));
    setPurchaseRate(String(product.purchase_rate ?? 0));
    setDefaultRate(String(product.default_rate));
    setStockOverride(product.public_stock_override);
    setIsPublished(product.is_published);
    setShowForm(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      sku: null,
      name: name.trim(),
      category,
      short_description: "",
      description: "",
      variant_label: null,
      specs: {},
      images: [],
      unit: unit.trim() || "pcs",
      stock_qty: Number(stockQty) || 0,
      low_stock_alert: Number(lowAlert) || 0,
      purchase_rate: Number(purchaseRate) || 0,
      default_rate: Number(defaultRate) || 0,
      is_published: isPublished,
      public_stock_override: stockOverride,
      sort_order: products.length + 1,
    };

    if (!configured) {
      demoStore.saveProduct(payload);
      await refresh();
      resetForm();
      showMsg(editingId ? "Product updated." : "Product added.");
      return;
    }

    const res = await fetch("/api/erp/products", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refresh();
      resetForm();
      showMsg(editingId ? "Product updated & website synced." : "Product added & website synced.");
    } else {
      showMsg("Could not save product.");
    }
  }

  async function handleDeleteProduct(id: string) {
    if (!configured) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      showMsg("Product removed (preview).");
      return;
    }
    const res = await fetch(`/api/erp/products?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await refresh();
      showMsg("Product deleted & website synced.");
    }
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    const raw = Math.abs(Number(adjustQty) || 0);
    if (raw <= 0) return;
    const changeQty = adjustMode === "in" ? raw : -raw;
    const reason = adjustMode === "in" ? "purchase" : "adjustment";

    if (!configured) {
      demoStore.adjustStock(adjusting.id, changeQty, reason, adjustNote || undefined);
      await refresh();
      setAdjusting(null);
      setAdjustQty("");
      setAdjustNote("");
      showMsg(`Stock ${adjustMode === "in" ? "added" : "reduced"} instantly.`);
      return;
    }

    const res = await fetch("/api/erp/stock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: adjusting.id,
        change_qty: changeQty,
        reason,
        note: adjustNote || undefined,
      }),
    });

    if (res.ok) {
      await refresh();
      setAdjusting(null);
      setAdjustQty("");
      setAdjustNote("");
      showMsg("Stock updated & public website tags synced.");
    }
  }

  const lowCount = products.filter(
    (p) => p.public_stock_override !== "made_to_order" && Number(p.stock_qty) <= Number(p.low_stock_alert)
  ).length;
  const stockValue = products.reduce(
    (sum, p) =>
      sum + Math.max(0, Number(p.stock_qty)) * Number((p.purchase_rate ?? 0) > 0 ? p.purchase_rate : p.default_rate),
    0
  );

  const visibleProducts = products
    .filter((p) => {
      if (catFilter === "low") {
        return p.public_stock_override !== "made_to_order" && Number(p.stock_qty) <= Number(p.low_stock_alert);
      }
      if (catFilter === "all") return true;
      return p.category === catFilter;
    })
    .filter((p) =>
      search.trim() ? p.name.toLowerCase().includes(search.toLowerCase()) : true
    );

  return (
    <ErpShell
      title="Products & Inventory"
      subtitle="Stock value, purchase vs selling rate & Stock In/Out"
      showSetupBanner={!configured}
    >
      {toast && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          {toast}
        </div>
      )}

      {/* Vyapar-style Stock Valuation Strip */}
      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-bold uppercase text-stone-400">Stock Value</p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-wood-900 sm:text-lg">
            {formatINR(stockValue)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-card">
          <p className="text-[10px] font-bold uppercase text-stone-400">Total Items</p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-stone-900 sm:text-lg">
            {products.length}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 shadow-card">
          <p className="text-[10px] font-bold uppercase text-amber-800">Low Stock</p>
          <p className="mt-1 text-base font-extrabold tabular-nums text-amber-900 sm:text-lg">
            {lowCount}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-bold transition",
              tab === "stock" ? "bg-wood-700 text-cream" : "text-stone-600"
            )}
          >
            Products
          </button>
          <button
            type="button"
            onClick={() => setTab("log")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-bold transition",
              tab === "log" ? "bg-wood-700 text-cream" : "text-stone-600"
            )}
          >
            History ({movements.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm && !editingId) resetForm();
            else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-wood-700 px-4 py-2 text-xs font-bold text-cream shadow-sm hover:bg-wood-800"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {tab === "stock" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-xs font-medium outline-none focus:border-wood-600"
            />
          </div>
          {(["all", "household", "industrial", "low"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setCatFilter(f)}
              className={cn(
                "rounded-xl border px-3 py-2 text-xs font-bold capitalize",
                catFilter === f
                  ? "border-wood-700 bg-wood-700 text-cream"
                  : "border-stone-200 bg-white text-stone-600"
              )}
            >
              {f === "low" ? "Low Stock" : f}
            </button>
          ))}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSaveProduct}
          className="mt-4 grid gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-card sm:grid-cols-2"
        >
          <p className="text-xs font-bold text-wood-800 sm:col-span-2">
            {editingId ? "Edit Product" : "Add New Product"}
          </p>
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Product Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='e.g. Teak Belan 12"'
              className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold"
              >
                <option value="household">Household</option>
                <option value="industrial">Industrial</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Unit</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pcs / doz / set"
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Stock Qty</label>
              <input
                type="number"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Low Alert</label>
              <input
                type="number"
                value={lowAlert}
                onChange={(e) => setLowAlert(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Cost Rate (₹)</label>
              <input
                type="number"
                min="0"
                value={purchaseRate}
                onChange={(e) => setPurchaseRate(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700">Sale Rate (₹)</label>
              <input
                type="number"
                min="0"
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="h-11 w-full rounded-xl border border-stone-300 px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-700">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded accent-wood-700"
                />
                Show on public website
              </label>
              <select
                value={stockOverride}
                onChange={(e) => setStockOverride(e.target.value as "auto" | "made_to_order")}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="auto">Website: Auto In/Out Stock</option>
                <option value="made_to_order">Website: Made to Order</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-wood-700 px-5 py-2 text-xs font-bold text-cream"
              >
                {editingId ? "Update Product" : "Save Product"}
              </button>
            </div>
          </div>
        </form>
      )}

      {adjusting && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <form
            onSubmit={handleAdjustStock}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-stone-900">{adjusting.name}</h3>
            <p className="text-xs text-stone-500">
              Current Stock: <strong>{adjusting.stock_qty} {adjusting.unit}</strong>
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustMode("in")}
                className={cn(
                  "flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold",
                  adjustMode === "in" ? "border-emerald-300 bg-emerald-600 text-white" : "border-stone-200 text-stone-600"
                )}
              >
                <ArrowDownCircle className="h-4 w-4" />
                Stock In (+)
              </button>
              <button
                type="button"
                onClick={() => setAdjustMode("out")}
                className={cn(
                  "flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold",
                  adjustMode === "out" ? "border-rose-300 bg-rose-600 text-white" : "border-stone-200 text-stone-600"
                )}
              >
                <ArrowUpCircle className="h-4 w-4" />
                Stock Out (−)
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              <input
                type="number"
                min="1"
                step="any"
                required
                placeholder={`Quantity (${adjusting.unit})`}
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="h-12 w-full rounded-xl border border-stone-300 px-3 text-base font-bold tabular-nums"
              />
              <input
                placeholder="Note (e.g. Ready batch / Damaged)"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                className="h-10 w-full rounded-xl border border-stone-300 px-3 text-xs"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setAdjusting(null)}
                className="h-11 flex-1 rounded-xl border border-stone-200 text-xs font-bold text-stone-600"
              >
                Cancel
              </button>
              <button type="submit" className="h-11 flex-1 rounded-xl bg-wood-700 text-xs font-bold text-cream">
                Update Stock
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === "stock" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {visibleProducts.map((product) => {
            const isMadeToOrder = product.public_stock_override === "made_to_order";
            const isLow =
              !isMadeToOrder && Number(product.stock_qty) <= Number(product.low_stock_alert);
            const isOut = !isMadeToOrder && Number(product.stock_qty) <= 0;
            const cost = Number(product.purchase_rate ?? 0);
            const margin = cost > 0 ? Number(product.default_rate) - cost : null;

            return (
              <div
                key={product.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-bold uppercase text-stone-600">
                        {product.category}
                      </span>
                      {product.is_published && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                          <Globe className="h-3 w-3" />
                          Live
                        </span>
                      )}
                      {isOut ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Out of Stock
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Low
                        </span>
                      ) : isMadeToOrder ? (
                        <span className="rounded-full bg-wood-50 px-2 py-0.5 text-[10px] font-bold text-wood-800">
                          Made to Order
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1.5 truncate text-sm font-bold text-stone-900">{product.name}</h3>
                    <p className="text-[11px] text-stone-500">
                      Sale: <strong>{formatINR(Number(product.default_rate))}</strong>/{product.unit}
                      {cost > 0 ? ` · Cost: ${formatINR(cost)}` : ""}
                      {margin !== null ? (
                        <span className="ml-1 font-semibold text-emerald-700">
                          (+{formatINR(margin)})
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="text-right">
                    <p
                      className={cn(
                        "text-xl font-extrabold tabular-nums",
                        isOut ? "text-rose-600" : isLow ? "text-amber-600" : "text-stone-900"
                      )}
                    >
                      {product.stock_qty}
                    </p>
                    <p className="text-[10px] font-semibold uppercase text-stone-400">
                      {product.unit}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex gap-1.5 border-t border-stone-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjusting(product);
                      setAdjustMode("in");
                    }}
                    className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800"
                  >
                    <ArrowDownCircle className="h-3.5 w-3.5" />
                    In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjusting(product);
                      setAdjustMode("out");
                    }}
                    className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-700"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5" />
                    Out
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(product)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600"
                    aria-label="Edit product"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(product.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600"
                    aria-label="Delete product"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card">
          {movements.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-500">
              <Package className="mx-auto mb-2 h-6 w-6 text-stone-300" />
              No stock movements recorded yet.
            </div>
          ) : (
            movements.map((mov) => (
              <div key={mov.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-stone-900">{mov.product_name}</p>
                  <p className="text-[11px] text-stone-500">
                    {mov.reason.toUpperCase()} {mov.note ? `· ${mov.note}` : ""} ·{" "}
                    {formatDateIN(mov.created_at)}
                  </p>
                </div>
                <span
                  className={cn(
                    "text-sm font-extrabold tabular-nums",
                    mov.change_qty > 0 ? "text-emerald-700" : "text-rose-700"
                  )}
                >
                  {mov.change_qty > 0 ? `+${mov.change_qty}` : mov.change_qty}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </ErpShell>
  );
}
