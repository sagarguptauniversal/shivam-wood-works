import Image from "next/image";
import { Cog, Hammer, Home, Layers, UtensilsCrossed, Wrench } from "lucide-react";
import type { PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

function getProductIcon(slug: string, category: PublicProduct["category"]) {
  if (slug.includes("belan") || slug.includes("polpat") || slug.includes("vili")) {
    return UtensilsCrossed;
  }
  if (slug.includes("chaurang") || slug.includes("patla")) {
    return Layers;
  }
  if (slug.includes("bobbin")) {
    return Cog;
  }
  if (slug.includes("knife")) {
    return Wrench;
  }
  return category === "industrial" ? Hammer : Home;
}

export function ProductVisual({
  product,
  className,
  priority = false,
}: {
  product: PublicProduct;
  className?: string;
  priority?: boolean;
}) {
  const imageUrl = product.images?.[0];

  if (imageUrl) {
    return (
      <div className={cn("relative overflow-hidden bg-wood-100", className)}>
        <Image
          src={imageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          priority={priority}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-wood-950/20 via-transparent to-transparent" />
      </div>
    );
  }

  const Icon = getProductIcon(product.slug, product.category);
  const isIndustrial = product.category === "industrial";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden",
        isIndustrial
          ? "bg-gradient-to-br from-wood-950 via-wood-900 to-wood-800 text-brass-200"
          : "bg-gradient-to-br from-[#F7EEE2] via-[#EFE0CB] to-[#E6CEAD] text-wood-900",
        className
      )}
    >
      {/* Subtle architectural wood-grain & geometric rings */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.13]"
        viewBox="0 0 320 200"
        preserveAspectRatio="none"
      >
        <path d="M-20 40 Q 100 0 340 48" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M-20 82 Q 140 38 340 90" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M-20 124 Q 160 88 340 132" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M-20 164 Q 140 138 340 176" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <polygon
          points="268,26 300,26 284,54"
          fill={isIndustrial ? "#BE9B58" : "#8E5E39"}
          opacity="0.45"
        />
      </svg>

      {/* Subtle watermark of the official brand logo */}
      <Image
        src="/logo.webp"
        alt=""
        width={120}
        height={120}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -bottom-5 -right-4 h-28 w-28 object-contain",
          isIndustrial ? "opacity-[0.07] brightness-200" : "opacity-[0.08]"
        )}
      />

      <div className="relative flex flex-col items-center gap-2.5 px-4 text-center">
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-105",
            isIndustrial
              ? "bg-white/10 text-brass-300 ring-1 ring-brass-400/35"
              : "bg-cream/90 text-wood-800 ring-1 ring-wood-300/60"
          )}
        >
          <Icon className="h-7 w-7" strokeWidth={1.75} />
        </div>
        <span
          className={cn(
            "text-[10px] font-bold uppercase tracking-[0.2em]",
            isIndustrial ? "text-brass-300/90" : "text-wood-700/85"
          )}
        >
          {isIndustrial ? "Industrial Precision" : "Traditional Craft"}
        </span>
      </div>
    </div>
  );
}
