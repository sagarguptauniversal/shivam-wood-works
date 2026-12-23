import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { PublicBusinessSettings } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/utils";

export function PublicHeader({ settings }: { settings: PublicBusinessSettings }) {
  const waUrl = buildWhatsAppUrl(
    settings.whatsapp_phone,
    "Hello Shivam Wood Works, I would like to inquire about your wooden products."
  );

  return (
    <header className="sticky top-0 z-40 border-b border-sand/90 bg-cream/90 backdrop-blur-lg">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-3 shrink-0">
          <BrandLogo size={42} badge priority className="transition-transform group-hover:scale-[1.03]" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold tracking-tight text-wood-900 sm:text-[17px]">
              {settings.company_name}
            </p>
            <p className="text-[11px] font-semibold tracking-wide text-wood-500">
              Est. {settings.established_year} · Bhiwandi
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-semibold text-wood-800/80 md:flex">
          <Link href="/#products" className="transition-colors hover:text-wood-950">
            Catalogue
          </Link>
          <Link href="/#process" className="transition-colors hover:text-wood-950">
            Craftsmanship
          </Link>
          <Link href="/#about" className="transition-colors hover:text-wood-950">
            About
          </Link>
          <Link href="/#contact" className="transition-colors hover:text-wood-950">
            Contact
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={`tel:+91${settings.primary_phone.replace(/\D/g, "").slice(-10)}`}
            className="hidden items-center gap-1.5 rounded-xl border border-sand bg-white px-3.5 py-2.5 text-xs font-bold text-wood-900 shadow-sm transition hover:border-brass-400 hover:bg-wood-50 sm:inline-flex"
          >
            <Phone className="h-3.5 w-3.5 text-wood-600" />
            Call Us
          </a>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </header>
  );
}
