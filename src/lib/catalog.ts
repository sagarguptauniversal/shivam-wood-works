import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabase/env";
import { FALLBACK_PUBLIC_PRODUCTS, FALLBACK_PUBLIC_SETTINGS } from "./fallback-catalog";
import type { PublicBusinessSettings, PublicProduct } from "./types";

export const PUBLIC_CATALOG_TAG = "public-catalog";

function createPublicRpcClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

/**
 * Edge-cached price-free public settings.
 * Refreshed on-demand via revalidateTag('public-catalog') whenever owner saves ERP changes.
 */
export const getPublicSettings = unstable_cache(
  async (): Promise<PublicBusinessSettings> => {
    if (!isSupabaseConfigured()) return FALLBACK_PUBLIC_SETTINGS;

    try {
      const supabase = createPublicRpcClient();
      const { data, error } = await supabase.rpc("get_public_settings");
      if (error || !data || data.length === 0) return FALLBACK_PUBLIC_SETTINGS;
      return data[0] as PublicBusinessSettings;
    } catch {
      return FALLBACK_PUBLIC_SETTINGS;
    }
  },
  ["public-settings"],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: 300 }
);

/**
 * Edge-cached price-free product catalogue.
 * Physically excludes selling rates and exact stock counts at the PostgreSQL RPC level.
 */
export const getPublicCatalog = unstable_cache(
  async (): Promise<PublicProduct[]> => {
    if (!isSupabaseConfigured()) return FALLBACK_PUBLIC_PRODUCTS;

    try {
      const supabase = createPublicRpcClient();
      const { data, error } = await supabase.rpc("get_public_catalog");
      if (error || !data) return FALLBACK_PUBLIC_PRODUCTS;
      return data as PublicProduct[];
    } catch {
      return FALLBACK_PUBLIC_PRODUCTS;
    }
  },
  ["public-catalog-list"],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: 300 }
);

export async function getPublicProductBySlug(slug: string): Promise<PublicProduct | null> {
  const products = await getPublicCatalog();
  return products.find((p) => p.slug === slug) ?? null;
}
