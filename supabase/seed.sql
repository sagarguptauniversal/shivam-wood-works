-- ============================================================================
-- Shivam Wood Works — Initial Product Catalogue Seed
-- Safe to run once after 0001_init.sql
-- ============================================================================

insert into public.products (
  slug, sku, name, category, short_description, description, variant_label, specs, unit, stock_qty, low_stock_alert, default_rate, is_published, public_stock_override, sort_order
) values
(
  'wooden-belan',
  'SWW-HH-001',
  'Wooden Belan (Rolling Pin)',
  'household',
  'Smoothly turned traditional hardwood rolling pin built for effortless everyday roti making.',
  'Crafted at our Bhiwandi workshop from seasoned hardwood, our Belans feature balanced weight, ergonomic tapered handles, and a splinter-free smooth finish designed for long-lasting kitchen use. Supplied to households, retailers, and wholesale dealers.',
  'Standard, Heavy & Thin Sizes',
  '{"Material": "Seasoned Hardwood", "Finish": "Smooth Natural / Polished", "Sizes": "10 in, 12 in, 14 in", "Usage": "Chapati, Roti, Paratha", "Supply Type": "Retail & Wholesale"}'::jsonb,
  'pcs', 120, 25, 0, true, 'auto', 1
),
(
  'wooden-polpat',
  'SWW-HH-002',
  'Wooden Polpat (Chakla / Rolling Board)',
  'household',
  'Sturdy round wooden rolling board with stable base legs for daily Indian cooking.',
  'Precision-finished Polpats made from dense seasoned wood that resists warping and cracking. Designed for steady grip on kitchen countertops and paired cleanly with our wooden Belan.',
  '8", 9", 10" & 11" Diameters',
  '{"Material": "Seasoned Hardwood / Teak Options", "Shape": "Round with Support Legs", "Diameter": "8 in to 11 in", "Finish": "Smooth Hand-Sanded", "Supply Type": "Retail & Wholesale"}'::jsonb,
  'pcs', 65, 15, 0, true, 'auto', 2
),
(
  'chaurang-chowki',
  'SWW-HH-003',
  'Chaurang / Chowki (Wooden Platform)',
  'household',
  'Traditional low wooden stool and puja platform with sturdy legs and neat edgework.',
  'A staple in Indian homes for rituals, festive occasions, and traditional seating. Manufactured with strong joinery and level standing balance for years of dependable household use.',
  'Multiple Sizes & Finishes',
  '{"Material": "Solid Hardwood", "Style": "Plain & Traditional", "Sizes": "12×12 in, 15×15 in, 18×18 in & Custom", "Finish": "Natural / Varnished", "Usage": "Puja, Festive & Household"}'::jsonb,
  'pcs', 34, 8, 0, true, 'auto', 3
),
(
  'patla-lalpat',
  'SWW-HH-004',
  'Patla / Lalpat (Wooden Seating)',
  'household',
  'Compact, durable low wooden seating patla built for everyday household and dining use.',
  'Made from thick, sturdy timber planks with well-finished smooth edges and strong lower supports. Ideal for traditional floor seating, kitchens, and community gatherings.',
  'Standard Household Sizes',
  '{"Material": "Thick Solid Hardwood", "Design": "Low Flat Platform", "Finish": "Sanded Smooth / Polish Option", "Usage": "Dining & Floor Seating", "Supply Type": "Retail & Bulk"}'::jsonb,
  'pcs', 40, 10, 0, true, 'auto', 4
),
(
  'wooden-vili',
  'SWW-HH-005',
  'Vili (Traditional Vegetable Cutter)',
  'household',
  'Classic wooden-base Indian vegetable cutter with a firm flat base for safe kitchen prep.',
  'Built on a strong seasoned wooden base for reliable stability during everyday cutting. Trusted by households and traditional kitchens across Maharashtra.',
  'Standard & Folding Models',
  '{"Base Material": "Seasoned Hardwood", "Finish": "Natural Smooth", "Application": "Vegetable & Coconut Prep", "Supply Type": "Retail & Wholesale"}'::jsonb,
  'pcs', 18, 10, 0, true, 'auto', 5
),
(
  'wooden-knife-handles',
  'SWW-IN-001',
  'Wooden Knife Handles',
  'industrial',
  'Precision-shaped wooden handles manufactured in bulk for knife and tool makers.',
  'Consistent sizing, smooth sanding, and dependable hardwood strength tailored to industrial buyer specifications. Available in custom dimensions, slot profiles, and bulk production runs.',
  'Custom Buyer Specifications',
  '{"Category": "Industrial Component", "Material": "Dense Hardwood", "Finish": "Sanded / Raw / Custom", "Order Type": "Bulk & Custom Specs", "Lead Time": "Made to Order"}'::jsonb,
  'pcs', 0, 100, 0, true, 'made_to_order', 6
),
(
  'power-loom-bobbins',
  'SWW-IN-002',
  'Power Loom Bobbins',
  'industrial',
  'Durable turned wooden bobbins built for continuous Bhiwandi textile and power loom runs.',
  'Engineered for smooth rotation, balanced weight, and high wear resistance in textile power looms. Supplied directly to weaving units, factories, and industrial dealers across Bhiwandi and beyond.',
  'Standard & Custom Loom Sizes',
  '{"Category": "Textile Component", "Material": "High-Density Seasoned Wood", "Finish": "Precision Turned Smooth", "Usage": "Power Loom & Textile Units", "Order Type": "Bulk / Made to Order"}'::jsonb,
  'pcs', 0, 200, 0, true, 'made_to_order', 7
)
on conflict (slug) do nothing;
