import { Flame } from "lucide-react";
import type { AvailabilityStatus } from "@/lib/types";

export function ProductBadges({
  availability,
  isTrending,
}: {
  availability: AvailabilityStatus;
  isTrending: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {availability === "in_stock" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          In Stock
        </span>
      )}
      {availability === "out_of_stock" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Out of Stock
        </span>
      )}
      {availability === "made_to_order" && (
        <span className="inline-flex items-center gap-1 rounded-full border border-wood-200 bg-wood-50 px-2.5 py-0.5 text-[11px] font-semibold text-wood-800">
          <span className="h-1.5 w-1.5 rounded-full bg-wood-500" />
          Made to Order
        </span>
      )}
      {isTrending && (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
          <Flame className="h-3 w-3 text-amber-600" />
          Trending
        </span>
      )}
    </div>
  );
}
