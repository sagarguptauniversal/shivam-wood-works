"use client";

import Link from "next/link";
import { ArrowRight, Factory, Home, MessageCircle, Search } from "lucide-react";
import { useState } from "react";
import type { PublicProduct } from "@/lib/types";
import { buildWhatsAppUrl, cn } from "@/lib/utils";
import { ProductBadges } from "./ProductBadges";
import { ProductVisual } from "./ProductVisual";

type Filter = "all" | "household" | "industrial";

export function CatalogSection({
  products,
  whatsappPhone,
}: {
  products: PublicProduct[];
  whatsappPhone: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const householdCount = products.filter((p) => p.category === "household").length;
  const industrialCount = products.filter((p) => p.category === "industrial").length;

  const visibleProducts = products
    .filter((p) => (filter === "all" ? true : p.category === filter))
    .filter((p) =>
      search.trim()
        ? p.name.toLowerCase().includes(search.toLowerCase()) ||
          p.short_description.toLowerCase().includes(search.toLowerCase()) ||
          (p.variant_label ?? "").toLowerCase().includes(search.toLowerCase())
        : true
    );

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: products.length },
    { id: "household", label: "Household", count: householdCount },
    { id: "industrial", label: "Industrial", count: industrialCount },
  ];

  return (
    <section id="products" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      {/* Category Feature Cards */}
      <div className="mb-14 grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setFilter("household")}
          className={cn(
            "group flex items-start justify-between gap-4 rounded-3xl border p-6 text-left transition-all active:scale-[0.99]",
            filter === "household"
              ? "border-wood-700 bg-wood-50 shadow-soft"
              : "border-sand bg-white shadow-card hover:border-brass-400"
          )}
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-wood-100 text-wood-800">
              <Home className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold tracking-tight text-wood-950">
              Traditional Household Range
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              Belan, Polpat, Chaurang / Chowki, Patla &amp; Vili crafted for daily Indian homes.
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-wood-700">
              {householdCount} Products <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("industrial")}
          className={cn(
            "group flex items-start justify-between gap-4 rounded-3xl border p-6 text-left transition-all active:scale-[0.99]",
            filter === "industrial"
              ? "border-brass-400 bg-wood-950 text-cream shadow-elevated"
              : "border-wood-900 bg-wood-900 text-cream shadow-card hover:border-brass-400"
          )}
        >
          <div>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-brass-300 ring-1 ring-brass-400/30">
              <Factory className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold tracking-tight text-white">
              Industrial &amp; Loom Components
            </h3>
            <p className="mt-1 text-sm text-wood-200/85">
              Custom Wooden Knife Handles &amp; durable Power Loom Bobbins for bulk buyers.
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brass-300">
              {industrialCount} Products <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </button>
      </div>

      {/* Catalogue Header + Filter + Instant Search */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass-600">
            Live Product Catalogue
          </p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-wood-950 sm:text-4xl">
            Crafted for Homes &amp; Industry
          </h2>
          <p className="mt-2 max-w-xl text-sm text-stone-600">
            Live availability updated automatically from our workshop. Tap any product for specifications and direct WhatsApp rates.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="h-11 w-full rounded-2xl border border-sand bg-white pl-10 pr-4 text-xs font-medium text-wood-950 shadow-card outline-none transition focus:border-brass-400 sm:w-52"
            />
          </div>

          <div className="inline-flex rounded-2xl border border-sand bg-white p-1 shadow-card self-start">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-xs font-bold transition-all active:scale-[0.98]",
                  filter === tab.id
                    ? "bg-wood-900 text-cream shadow-sm"
                    : "text-stone-600 hover:bg-wood-50 hover:text-wood-950"
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    "ml-1.5 text-[11px]",
                    filter === tab.id ? "text-brass-300" : "text-stone-400"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-sand bg-white p-10 text-center text-sm text-stone-500">
          No products match &ldquo;{search}&rdquo;.{" "}
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilter("all");
            }}
            className="font-bold text-wood-800 underline"
          >
            Show all products
          </button>
        </div>
      ) : (
        <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product, index) => {
            const waUrl = buildWhatsAppUrl(
              whatsappPhone,
              `Hello Shivam Wood Works, I would like to inquire about "${product.name}".`
            );

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-sand bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-brass-300 hover:shadow-soft"
              >
                <Link href={`/products/${product.slug}`} className="relative block">
                  <ProductVisual
                    product={product}
                    className="aspect-[16/10] w-full"
                    priority={index < 3}
                  />
                  {/* Floating live ERP status & trending badges */}
                  <div className="absolute left-3.5 top-3.5 right-3.5 flex flex-wrap gap-1.5">
                    <ProductBadges
                      availability={product.availability}
                      isTrending={product.is_trending}
                    />
                  </div>
                </Link>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-wood-500">
                    <span>{product.category === "industrial" ? "Industrial" : "Household"}</span>
                    {product.sku && <span className="font-medium text-stone-400">{product.sku}</span>}
                  </div>

                  <Link href={`/products/${product.slug}`}>
                    <h3 className="mt-2 text-lg font-extrabold tracking-tight text-wood-950 transition-colors group-hover:text-wood-700">
                      {product.name}
                    </h3>
                  </Link>

                  {product.variant_label && (
                    <p className="mt-1 text-xs font-semibold text-brass-600">
                      {product.variant_label}
                    </p>
                  )}

                  <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-stone-600">
                    {product.short_description}
                  </p>

                  <div className="mt-5 flex items-center gap-2 border-t border-stone-100 pt-4">
                    <Link
                      href={`/products/${product.slug}`}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-wood-900 px-3 text-xs font-bold text-cream transition hover:bg-wood-800 active:scale-[0.98]"
                    >
                      View Details
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Inquire about ${product.name} on WhatsApp`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white active:scale-[0.96]"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
