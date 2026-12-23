import {
  Award,
  CheckCircle2,
  Hammer,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { CatalogSection } from "@/components/public/CatalogSection";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicHeader } from "@/components/public/PublicHeader";
import { getPublicCatalog, getPublicSettings } from "@/lib/catalog";
import { buildWhatsAppUrl } from "@/lib/utils";

export default async function HomePage() {
  const [settings, products] = await Promise.all([
    getPublicSettings(),
    getPublicCatalog(),
  ]);

  const yearsActive = Math.max(1, new Date().getFullYear() - settings.established_year);
  const waUrl = buildWhatsAppUrl(
    settings.whatsapp_phone,
    "Hello Shivam Wood Works, I would like to inquire about wholesale/retail wooden products."
  );

  const processSteps = [
    {
      num: "01",
      title: "Seasoned Timber",
      desc: "Carefully selected hardwood for warp resistance, durability, and reliable everyday performance.",
      icon: Sparkles,
    },
    {
      num: "02",
      title: "Precision Turning",
      desc: "Balanced shaping for both traditional kitchen tools and accurate industrial loom components.",
      icon: Hammer,
    },
    {
      num: "03",
      title: "Smooth Finishing",
      desc: "Hand-sanded splinter-free surfaces with natural or polished finish options for every buyer.",
      icon: ShieldCheck,
    },
    {
      num: "04",
      title: "Reliable Dispatch",
      desc: "Consistent bulk packing and fast local supply across Bhiwandi, Thane, Mumbai & Maharashtra.",
      icon: Truck,
    },
  ];

  return (
    <div className="min-h-screen bg-cream">
      <PublicHeader settings={settings} />

      <main>
        {/* Editorial Split Hero */}
        <section className="relative overflow-hidden border-b border-sand bg-gradient-to-br from-cream via-wood-50 to-[#F3E7D7]">
          {/* Subtle decorative brass triangle accent echoing the SWW logo */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 text-brass-400/15"
            viewBox="0 0 200 200"
          >
            <polygon points="20,20 180,20 100,165" fill="currentColor" />
          </svg>

          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-12 lg:items-center lg:py-24">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-brass-300/80 bg-white/90 px-4 py-1.5 text-xs font-bold text-wood-800 shadow-sm">
                <Award className="h-3.5 w-3.5 text-brass-500" />
                Trusted Manufacturer Since {settings.established_year} · Bhiwandi
              </span>

              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-wood-950 sm:text-5xl lg:text-[54px]">
                Timeless Woodcraft.{" "}
                <span className="bg-gradient-to-r from-wood-700 via-wood-500 to-brass-600 bg-clip-text text-transparent">
                  Built for Homes &amp; Industry.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
                From everyday traditional essentials — Belan, Polpat, Chaurang, Patla &amp; Vili — to precision-made Wooden Knife Handles and Power Loom Bobbins, manufactured directly at our Bhiwandi workshop.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#products"
                  className="inline-flex min-h-[50px] items-center justify-center rounded-2xl bg-wood-900 px-7 py-3 text-sm font-bold text-cream shadow-soft transition hover:bg-wood-800 active:scale-[0.98]"
                >
                  Explore Live Catalogue
                </a>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Request Quote on WhatsApp
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-wood-700">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Direct Workshop Supply
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Retail, Wholesale &amp; B2B
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Custom Bulk Sizes
                </span>
              </div>
            </div>

            {/* Right Brand Emblem Showcase Card */}
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-[2rem] border border-brass-400/30 bg-gradient-to-br from-wood-950 via-wood-900 to-[#4A2E1A] p-7 text-cream shadow-elevated sm:p-9">
                <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brass-400/15 blur-2xl" />
                <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-wood-500/20 blur-2xl" />

                <div className="relative flex flex-col items-center text-center">
                  <BrandLogo size={136} badge priority className="rounded-[2rem] shadow-lg ring-2 ring-brass-400/45" />
                  <p className="mt-6 text-xl font-extrabold tracking-tight text-white">
                    {settings.company_name}
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.22em] text-brass-300">
                    Established {settings.established_year}
                  </p>

                  <div className="mt-7 grid w-full grid-cols-2 gap-3">
                    {[
                      { value: `${yearsActive}+ Yrs`, label: "Manufacturing Legacy" },
                      { value: `${products.length}+`, label: "Core Product Lines" },
                      { value: "B2C + B2B", label: "Retail & Industrial" },
                      { value: "Bhiwandi", label: "Maharashtra, India" },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-sm"
                      >
                        <p className="text-lg font-extrabold tracking-tight text-brass-200">
                          {stat.value}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-wood-200/80">
                          {stat.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live ERP-Synced Price-Free Product Catalogue */}
        <CatalogSection products={products} whatsappPhone={settings.whatsapp_phone} />

        {/* Craftsmanship Process */}
        <section id="process" className="border-y border-sand bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass-600">
                Why Choose Us
              </p>
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-wood-950 sm:text-3xl">
                Built with Care, Delivered with Consistency
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {processSteps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="rounded-3xl border border-sand bg-cream p-6 transition hover:border-brass-300 hover:shadow-soft"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-wood-900 text-brass-300">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-2xl font-extrabold text-wood-200">{step.num}</span>
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-wood-950">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{step.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* About & Heritage */}
        <section id="about" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-[2rem] border border-sand bg-gradient-to-br from-wood-100 via-cream to-wood-50 p-8 shadow-soft sm:p-10">
                <BrandLogo size={108} badge className="rounded-3xl" />
                <blockquote className="mt-6 text-lg font-bold leading-snug text-wood-950">
                  &ldquo;Over two decades of honest craftsmanship, durable wood, and lasting relationships with households, dealers, and factories.&rdquo;
                </blockquote>
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-wood-600">
                  Ajay Gupta · Founder, {settings.company_name}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass-600">
                Our Story
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-wood-950 sm:text-4xl">
                Family-Owned Woodworking Heritage in Bhiwandi
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base">
                Founded in {settings.established_year} at Apna Nagar, Shelar, Bhiwandi, {settings.company_name} bridges traditional Indian kitchen craftsmanship with dependable industrial woodworking production.
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  "In-stock household essentials for quick pickup",
                  "Made-to-order industrial runs to exact specs",
                  "Serving retailers, wholesalers & factories",
                  "Consistent finish & direct workshop pricing",
                ].map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 rounded-2xl border border-sand bg-white p-3.5 text-sm font-semibold text-wood-900 shadow-card"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Contact & Bulk Inquiry Banner */}
        <section id="contact" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="relative overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-wood-950 via-wood-900 to-[#4E2F1A] p-8 text-cream shadow-elevated sm:p-12">
            <div className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-brass-400/10 to-transparent" />
            <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brass-300">
                  Retail, Wholesale &amp; Industrial Orders
                </p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Need Custom Sizes or Dealer Rates?
                </h2>
                <p className="mt-3 flex items-start gap-2 text-sm text-wood-200/90">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass-400" />
                  <span>{settings.address}</span>
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-600 active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
                <a
                  href={`tel:+91${settings.primary_phone}`}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-brass-400/40 bg-white/10 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/20 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4 text-brass-300" />
                  {settings.primary_phone}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Subtle Floating WhatsApp CTA on Mobile */}
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Inquire on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-elevated transition hover:bg-emerald-700 active:scale-95 sm:hidden"
      >
        <MessageCircle className="h-6 w-6" />
      </a>

      <PublicFooter settings={settings} />
    </div>
  );
}
