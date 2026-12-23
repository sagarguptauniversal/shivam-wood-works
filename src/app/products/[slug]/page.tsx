import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, MessageCircle, Phone } from "lucide-react";
import { ProductBadges } from "@/components/public/ProductBadges";
import { ProductVisual } from "@/components/public/ProductVisual";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { getPublicCatalog, getPublicProductBySlug, getPublicSettings } from "@/lib/catalog";
import { buildWhatsAppUrl } from "@/lib/utils";

export async function generateStaticParams() {
  const products = await getPublicCatalog();
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.name,
    description: product.short_description,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [settings, products, product] = await Promise.all([
    getPublicSettings(),
    getPublicCatalog(),
    getPublicProductBySlug(slug),
  ]);

  if (!product) notFound();

  const related = products.filter((p) => p.slug !== product.slug).slice(0, 3);
  const specEntries = settings.show_specs ? Object.entries(product.specs ?? {}) : [];
  const waUrl = buildWhatsAppUrl(
    settings.whatsapp_phone,
    `Hello Shivam Wood Works, I would like to inquire about "${product.name}"${product.sku ? ` (${product.sku})` : ""}. Please share availability and pricing details.`
  );

  return (
    <div className="min-h-screen bg-cream">
      <PublicHeader settings={settings} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          href="/#products"
          className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-white px-3.5 py-2 text-xs font-bold text-wood-800 shadow-card transition hover:border-brass-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Catalogue
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:items-start">
          {/* Product Visual */}
          <div className="relative overflow-hidden rounded-[2rem] border border-sand bg-white shadow-soft">
            <ProductVisual product={product} className="aspect-[4/3] w-full" priority />
            <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
              <ProductBadges
                availability={product.availability}
                isTrending={product.is_trending}
              />
            </div>
          </div>

          {/* Details Panel (Strictly NO Prices) */}
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-wood-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brass-300">
                  {product.category === "industrial" ? "Industrial" : "Household"}
                </span>
                {product.sku && (
                  <span className="rounded-full border border-sand bg-white px-2.5 py-0.5 text-[11px] font-semibold text-stone-500">
                    Code: {product.sku}
                  </span>
                )}
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-wood-950 sm:text-4xl">
                {product.name}
              </h1>

              {product.variant_label && (
                <p className="text-sm font-bold text-brass-600">
                  Available Variants: {product.variant_label}
                </p>
              )}
            </div>

            <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
              {product.description}
            </p>

            {/* Inquiry Card — zero prices displayed publicly */}
            <div className="rounded-3xl border border-sand bg-white p-6 shadow-soft">
              <p className="text-base font-extrabold text-wood-950">
                Request Pricing &amp; Bulk Availability
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Pricing depends on order volume, wood grade, and custom size requirements. Connect with our workshop directly for a fast quote.
              </p>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Inquire on WhatsApp
                </a>
                <a
                  href={`tel:+91${settings.primary_phone}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-sand bg-wood-50 px-5 py-2.5 text-sm font-bold text-wood-900 transition hover:bg-wood-100 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4 text-wood-700" />
                  Call Workshop
                </a>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] font-semibold text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Direct manufacturer
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Retail &amp; wholesale
                </span>
              </div>
            </div>

            {/* Specifications Table */}
            {specEntries.length > 0 && (
              <div className="overflow-hidden rounded-3xl border border-sand bg-white shadow-card">
                <div className="border-b border-sand bg-wood-50 px-5 py-3.5">
                  <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-wood-800">
                    Specifications &amp; Metadata
                  </h2>
                </div>
                <dl className="divide-y divide-stone-100">
                  {specEntries.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-3 gap-3 px-5 py-3.5 text-sm">
                      <dt className="font-semibold text-stone-500">{key}</dt>
                      <dd className="col-span-2 font-bold text-wood-950">{value}</dd>
                    </div>
                  ))}
                  <div className="grid grid-cols-3 gap-3 px-5 py-3.5 text-sm">
                    <dt className="font-semibold text-stone-500">Supply Unit</dt>
                    <dd className="col-span-2 font-bold uppercase text-wood-950">
                      {product.unit}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-16 border-t border-sand pt-12">
            <h2 className="text-2xl font-extrabold tracking-tight text-wood-950">
              More from {settings.company_name}
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-sand bg-white shadow-card transition hover:-translate-y-0.5 hover:border-brass-300 hover:shadow-soft"
                >
                  <div className="relative">
                    <ProductVisual product={item} className="aspect-[16/10] w-full" />
                    <div className="absolute left-3 top-3">
                      <ProductBadges
                        availability={item.availability}
                        isTrending={item.is_trending}
                      />
                    </div>
                  </div>
                  <div className="p-5">
                    <h3 className="text-base font-extrabold text-wood-950 group-hover:text-wood-700">
                      {item.name}
                    </h3>
                    <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-wood-700">
                      View details
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}
