import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { PublicBusinessSettings } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/utils";

export function PublicFooter({ settings }: { settings: PublicBusinessSettings }) {
  const waUrl = buildWhatsAppUrl(
    settings.whatsapp_phone,
    "Hello Shivam Wood Works, I would like to request product details."
  );

  return (
    <footer className="relative overflow-hidden bg-wood-950 text-wood-100">
      {/* Subtle top brass divider line */}
      <div className="h-1 w-full bg-gradient-to-r from-wood-900 via-brass-400 to-wood-900" />

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Link href="/" className="inline-flex items-center gap-3.5">
              <BrandLogo size={54} badge />
              <div>
                <p className="text-lg font-extrabold tracking-tight text-white">
                  {settings.company_name}
                </p>
                <p className="text-xs font-medium text-brass-300">
                  Woodworking Excellence Since {settings.established_year}
                </p>
              </div>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-wood-200/80">
              Family-owned manufacturer of traditional Indian wooden household items and precision industrial wooden components in Bhiwandi, Maharashtra.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-brass-300">
              Workshop &amp; Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-wood-100/90">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass-400" />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-brass-400" />
                <span>
                  <a href={`tel:+91${settings.primary_phone}`} className="transition hover:text-white hover:underline">
                    +91 {settings.primary_phone}
                  </a>
                  {" / "}
                  <a href={`tel:+91${settings.secondary_phone}`} className="transition hover:text-white hover:underline">
                    {settings.secondary_phone}
                  </a>
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-white hover:underline"
                >
                  WhatsApp Inquiry ({settings.primary_phone})
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-brass-300">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-wood-200/85">
              <li>
                <Link href="/#products" className="transition hover:text-white">
                  Product Catalogue
                </Link>
              </li>
              <li>
                <Link href="/#process" className="transition hover:text-white">
                  Our Craftsmanship
                </Link>
              </li>
              <li>
                <Link href="/#about" className="transition hover:text-white">
                  About {settings.company_name}
                </Link>
              </li>
              <li>
                <Link href="/#contact" className="transition hover:text-white">
                  Bulk &amp; Dealer Inquiries
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-wood-300/75 sm:flex-row">
          <p>© {new Date().getFullYear()} {settings.company_name}. All rights reserved.</p>
          <p>Retail, Wholesale &amp; Industrial Supply · Pricing shared on inquiry</p>
        </div>
      </div>
    </footer>
  );
}
