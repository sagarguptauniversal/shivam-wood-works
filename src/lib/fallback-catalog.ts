import type { PublicBusinessSettings, PublicProduct } from "./types";

export const FALLBACK_PUBLIC_SETTINGS: PublicBusinessSettings = {
  company_name: "Shivam Wood Works",
  tagline: "Quality Traditional & Industrial Wooden Products Since 2000",
  established_year: 2000,
  address: "Apna Nagar, Shelar, Bhiwandi, Maharashtra, India",
  primary_phone: "9762227392",
  secondary_phone: "7798133350",
  whatsapp_phone: "919762227392",
  show_stock_status: true,
  show_trending: true,
  show_specs: true,
  last_synced_at: "2026-12-21T00:00:00.000Z",
};

/**
 * Initial price-free catalogue mirroring supabase/seed.sql.
 * Used only when Supabase env variables are not configured yet.
 */
export const FALLBACK_PUBLIC_PRODUCTS: PublicProduct[] = [
  {
    id: "fallback-belan",
    slug: "wooden-belan",
    sku: "SWW-HH-001",
    name: "Wooden Belan (Rolling Pin)",
    category: "household",
    short_description:
      "Smoothly turned traditional hardwood rolling pin built for effortless everyday roti making.",
    description:
      "Crafted at our Bhiwandi workshop from seasoned hardwood, our Belans feature balanced weight, ergonomic tapered handles, and a splinter-free smooth finish designed for long-lasting kitchen use. Supplied to households, retailers, and wholesale dealers.",
    variant_label: "Standard, Heavy & Thin Sizes",
    specs: {
      Material: "Seasoned Hardwood",
      Finish: "Smooth Natural / Polished",
      Sizes: "10 in, 12 in, 14 in",
      Usage: "Chapati, Roti, Paratha",
      "Supply Type": "Retail & Wholesale",
    },
    images: [],
    unit: "pcs",
    availability: "in_stock",
    is_trending: true,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-polpat",
    slug: "wooden-polpat",
    sku: "SWW-HH-002",
    name: "Wooden Polpat (Chakla / Rolling Board)",
    category: "household",
    short_description:
      "Sturdy round wooden rolling board with stable base legs for daily Indian cooking.",
    description:
      "Precision-finished Polpats made from dense seasoned wood that resists warping and cracking. Designed for steady grip on kitchen countertops and paired cleanly with our wooden Belan.",
    variant_label: '8", 9", 10" & 11" Diameters',
    specs: {
      Material: "Seasoned Hardwood / Teak Options",
      Shape: "Round with Support Legs",
      Diameter: "8 in to 11 in",
      Finish: "Smooth Hand-Sanded",
      "Supply Type": "Retail & Wholesale",
    },
    images: [],
    unit: "pcs",
    availability: "in_stock",
    is_trending: true,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-chaurang",
    slug: "chaurang-chowki",
    sku: "SWW-HH-003",
    name: "Chaurang / Chowki (Wooden Platform)",
    category: "household",
    short_description:
      "Traditional low wooden stool and puja platform with sturdy legs and neat edgework.",
    description:
      "A staple in Indian homes for rituals, festive occasions, and traditional seating. Manufactured with strong joinery and level standing balance for years of dependable household use.",
    variant_label: "Multiple Sizes & Finishes",
    specs: {
      Material: "Solid Hardwood",
      Style: "Plain & Traditional",
      Sizes: "12×12 in, 15×15 in, 18×18 in & Custom",
      Finish: "Natural / Varnished",
      Usage: "Puja, Festive & Household",
    },
    images: [],
    unit: "pcs",
    availability: "in_stock",
    is_trending: false,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-patla",
    slug: "patla-lalpat",
    sku: "SWW-HH-004",
    name: "Patla / Lalpat (Wooden Seating)",
    category: "household",
    short_description:
      "Compact, durable low wooden seating patla built for everyday household and dining use.",
    description:
      "Made from thick, sturdy timber planks with well-finished smooth edges and strong lower supports. Ideal for traditional floor seating, kitchens, and community gatherings.",
    variant_label: "Standard Household Sizes",
    specs: {
      Material: "Thick Solid Hardwood",
      Design: "Low Flat Platform",
      Finish: "Sanded Smooth / Polish Option",
      Usage: "Dining & Floor Seating",
      "Supply Type": "Retail & Bulk",
    },
    images: [],
    unit: "pcs",
    availability: "in_stock",
    is_trending: false,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-vili",
    slug: "wooden-vili",
    sku: "SWW-HH-005",
    name: "Vili (Traditional Vegetable Cutter)",
    category: "household",
    short_description:
      "Classic wooden-base Indian vegetable cutter with a firm flat base for safe kitchen prep.",
    description:
      "Built on a strong seasoned wooden base for reliable stability during everyday cutting. Trusted by households and traditional kitchens across Maharashtra.",
    variant_label: "Standard & Folding Models",
    specs: {
      "Base Material": "Seasoned Hardwood",
      Finish: "Natural Smooth",
      Application: "Vegetable & Coconut Prep",
      "Supply Type": "Retail & Wholesale",
    },
    images: [],
    unit: "pcs",
    availability: "in_stock",
    is_trending: false,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-knife-handles",
    slug: "wooden-knife-handles",
    sku: "SWW-IN-001",
    name: "Wooden Knife Handles",
    category: "industrial",
    short_description:
      "Precision-shaped wooden handles manufactured in bulk for knife and tool makers.",
    description:
      "Consistent sizing, smooth sanding, and dependable hardwood strength tailored to industrial buyer specifications. Available in custom dimensions, slot profiles, and bulk production runs.",
    variant_label: "Custom Buyer Specifications",
    specs: {
      Category: "Industrial Component",
      Material: "Dense Hardwood",
      Finish: "Sanded / Raw / Custom",
      "Order Type": "Bulk & Custom Specs",
      "Lead Time": "Made to Order",
    },
    images: [],
    unit: "pcs",
    availability: "made_to_order",
    is_trending: false,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
  {
    id: "fallback-bobbins",
    slug: "power-loom-bobbins",
    sku: "SWW-IN-002",
    name: "Power Loom Bobbins",
    category: "industrial",
    short_description:
      "Durable turned wooden bobbins built for continuous Bhiwandi textile and power loom runs.",
    description:
      "Engineered for smooth rotation, balanced weight, and high wear resistance in textile power looms. Supplied directly to weaving units, factories, and industrial dealers across Bhiwandi and beyond.",
    variant_label: "Standard & Custom Loom Sizes",
    specs: {
      Category: "Textile Component",
      Material: "High-Density Seasoned Wood",
      Finish: "Precision Turned Smooth",
      Usage: "Power Loom & Textile Units",
      "Order Type": "Bulk / Made to Order",
    },
    images: [],
    unit: "pcs",
    availability: "made_to_order",
    is_trending: true,
    updated_at: "2026-12-21T00:00:00.000Z",
  },
];
