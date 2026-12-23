import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Renders the official Shivam Wood Works (SWW) emblem consistently across the app.
 * Uses the transparent WebP derived directly from the uploaded business logo.
 */
export function BrandLogo({
  size = 40,
  badge = false,
  className,
  priority = false,
}: {
  size?: number;
  badge?: boolean;
  className?: string;
  priority?: boolean;
}) {
  const img = (
    <Image
      src="/logo.webp"
      alt="Shivam Wood Works logo"
      width={size}
      height={size}
      priority={priority}
      className={cn("h-auto w-auto object-contain select-none", badge ? "max-h-[80%] max-w-[80%]" : "", className)}
      style={!badge ? { width: size, height: "auto" } : undefined}
    />
  );

  if (!badge) return img;

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl bg-[#FEF9F5] shadow-sm ring-1 ring-[#BE9B58]/35",
        className
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logo.webp"
        alt="Shivam Wood Works logo"
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        priority={priority}
        className="h-[78%] w-[78%] object-contain select-none"
      />
    </div>
  );
}
