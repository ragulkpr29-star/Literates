-- ==============================================================================
-- LITERATES – Art Emporium | Seed Data (Store Settings, 5 Categories, 25 Products)
-- Migration: 20261224000003_seed_catalogue.sql
--
-- Note:
--   * All prices are in INTEGER PAISE (e.g., 49900 = ₹499.00).
--   * Phone, email, postal code, and social URLs are intentionally left blank
--     until confirmed by the store owner in Admin > Store Settings.
--   * Testimonials are explicitly marked is_sample = TRUE for development.
-- ==============================================================================

INSERT INTO public.store_settings (
  id,
  business_name,
  business_subtitle,
  business_tagline,
  announcement_text,
  address,
  contact_email,
  contact_phone,
  flat_shipping_amount,
  free_shipping_threshold,
  min_order_amount,
  delivery_states,
  delivery_enabled,
  shipping_policy_summary,
  social_links
) VALUES (
  1,
  'LITERATES',
  'Art Emporium',
  'Customized Gifts & Personalized Creations',
  'Make Every Moment Memorable – Customized Gifts Delivered Across Tamil Nadu!',
  'R.S. Road, Vijayamangalam, Erode, Tamil Nadu, India',
  '',
  '',
  9900,
  149900,
  19900,
  ARRAY['Tamil Nadu'],
  TRUE,
  'We deliver customized gifts across Tamil Nadu. Dispatch timelines depend on product personalization and order confirmation.',
  '{"instagram":"","facebook":"","whatsapp":""}'::jsonb
) ON CONFLICT (id) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 5 Categories
-- ------------------------------------------------------------------------------
INSERT INTO public.categories (name, slug, description, image_url, display_order, is_active) VALUES
  ('Customized Photo Frames', 'photo-frames', 'Handcrafted wooden, classic, collage, and LED photo frames personalized with your favourite memories.', '/images/cat-photo-frames.jpg', 1, TRUE),
  ('Acrylic Gifts', 'acrylic-gifts', 'Crisp optical-grade acrylic name plates, frames, keychains, and desk stands tailored to your story.', '/images/cat-acrylic-gifts.jpg', 2, TRUE),
  ('Personalized Home Decor', 'home-decor', 'Custom wall clocks, warm LED name lamps, wall hangings, and tabletop keepsakes.', '/images/cat-home-decor.jpg', 3, TRUE),
  ('Personalized Accessories', 'accessories', 'Everyday essentials including photo mugs, cushions, fridge magnets, and key holders.', '/images/cat-accessories.jpg', 4, TRUE),
  ('Special Occasion Gifts', 'special-occasions', 'Curated hampers, scrapbooks, couple sets, and keepsake boxes for birthdays and anniversaries.', '/images/cat-special-occasions.jpg', 5, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 25 Initial Products
-- ------------------------------------------------------------------------------
WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.products (
  name, slug, description, category_id, base_price, discounted_price,
  material, images, customization_schema, is_featured, is_active, stock_quantity
)
VALUES
  -- Category A: Customized Photo Frames (6)
  (
    'Classic Single Photo Frame',
    'classic-single-photo-frame',
    'Timeless matte-finish single photo frame with shatter-resistant clear front and sturdy rear easel. Ideal for desk displays or gallery walls.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    49900, 39900,
    'Engineered Wood & Matte Acrylic Front',
    '["/images/products/classic-single-photo-frame.jpg", "/images/cat-photo-frames.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Your Photograph"},"name":{"enabled":true,"required":false,"label":"Name / Caption (Optional)","maxLength":40},"message":{"enabled":true,"required":false,"label":"Short Message (Optional)","maxLength":120},"design":{"enabled":true,"required":false,"label":"Frame Border Finish","options":["Classic Black","Warm Walnut","Ivory Matte"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 40
  ),
  (
    'Premium Wooden Photo Frame',
    'premium-wooden-photo-frame',
    'Rich grain wooden frame with chamfered bevel border and warm satin finish crafted to turn cherished portraits into heirloom wall decor.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    69900, 59900,
    'Solid Natural-Grain Wood',
    '["/images/products/premium-wooden-photo-frame.jpg", "/images/cat-photo-frames.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Your Photograph"},"name":{"enabled":true,"required":false,"label":"Engraved Name / Date","maxLength":50},"message":{"enabled":true,"required":false,"label":"Custom Message","maxLength":140},"design":{"enabled":true,"required":false,"label":"Wood Stain","options":["Teak Finish","Walnut Brown","Charcoal Oak"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 30
  ),
  (
    'Couple Photo Frame',
    'couple-photo-frame',
    'Romantic personalized frame crafted for anniversaries, engagements, and weddings with custom couple names and date typography.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    79900, 64900,
    'Matte Wood & Archival Photo Print',
    '["/images/products/couple-photo-frame.jpg", "/images/cat-photo-frames.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Couple Photograph"},"name":{"enabled":true,"required":true,"label":"Couple Names (e.g. Karthik & Ananya)","maxLength":60},"message":{"enabled":true,"required":false,"label":"Date or Quote","maxLength":120},"design":{"enabled":true,"required":false,"label":"Layout Style","options":["Minimal Editorial","Floral Blush","Dark Plum Accent"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 25
  ),
  (
    'Family Collage Photo Frame',
    'family-collage-photo-frame',
    'Multi-layout collage frame designed to celebrate family gatherings, milestones, and everyday warmth under a single cohesive mount.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    109900, 89900,
    'Hardwood Composite & UV Archival Print',
    '["/images/products/family-collage-photo-frame.jpg", "/images/cat-photo-frames.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Primary Photograph (share extra photos in notes/email after order)"},"name":{"enabled":true,"required":false,"label":"Family Title","maxLength":50},"message":{"enabled":true,"required":false,"label":"Subtitle / Year","maxLength":100},"design":{"enabled":true,"required":false,"label":"Grid Style","options":["4-Photo Classic","6-Photo Mosaic","Heart Collage"]},"notes":{"enabled":true,"required":false,"label":"Layout & Photo Placement Notes","maxLength":300}}'::jsonb,
    FALSE, TRUE, 20
  ),
  (
    'Birthday Photo Frame',
    'birthday-photo-frame',
    'Vibrant celebration frame pairing a high-resolution portrait with custom birthday lettering, age badge, and warm wish note.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    64900, 54900,
    'Engineered Wood & Satin Print',
    '["/images/products/birthday-photo-frame.jpg", "/images/cat-photo-frames.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Birthday Photograph"},"name":{"enabled":true,"required":true,"label":"Recipient Name","maxLength":40},"message":{"enabled":true,"required":true,"label":"Birthday Wish","maxLength":160},"design":{"enabled":true,"required":false,"label":"Theme","options":["Soft Blush & Gold","Minimal Ivory","Midnight Charcoal"]},"notes":{"enabled":true,"required":false,"label":"Age or Special Request","maxLength":250}}'::jsonb,
    FALSE, TRUE, 35
  ),
  (
    'LED Photo Frame',
    'led-photo-frame',
    'Backlit frame with soft warm-white LED illumination that gently highlights your photograph as ambient evening decor.',
    (SELECT id FROM cat WHERE slug = 'photo-frames'),
    129900, 109900,
    'Wooden Housing, Diffused Acrylic & USB LED',
    '["/images/products/led-photo-frame.jpg", "/images/cat-home-decor.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Name / Title","maxLength":40},"message":{"enabled":true,"required":false,"label":"Glow Caption","maxLength":100},"design":{"enabled":true,"required":false,"label":"Light Tone","options":["Warm White","Soft Amber"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 20
  ),

  -- Category B: Acrylic Gifts (4)
  (
    'Acrylic Name Plate',
    'acrylic-name-plate',
    'Weather-resistant glossy acrylic house or office name plate with crisp metallic lettering and concealed mounting studs.',
    (SELECT id FROM cat WHERE slug = 'acrylic-gifts'),
    119900, 99900,
    'Cast Acrylic & Laser-Cut Lettering',
    '["/images/products/acrylic-name-plate.jpg", "/images/cat-acrylic-gifts.jpg"]'::jsonb,
    '{"photo":{"enabled":false,"required":false},"name":{"enabled":true,"required":true,"label":"Name / House Name","maxLength":60},"message":{"enabled":true,"required":false,"label":"Subtitle / Flat No. (Optional)","maxLength":80},"design":{"enabled":true,"required":true,"label":"Font & Finish Design","options":["Serif Gold on Charcoal","Modern White on Plum","Clear Frost with Black Text"]},"notes":{"enabled":true,"required":false,"label":"Mounting / Alignment Notes","maxLength":250}}'::jsonb,
    TRUE, TRUE, 25
  ),
  (
    'Personalized Acrylic Photo Frame',
    'personalized-acrylic-photo-frame',
    'Crystal-clear freestanding acrylic block displaying your UV-printed photo with vivid edge clarity and depth.',
    (SELECT id FROM cat WHERE slug = 'acrylic-gifts'),
    89900, 74900,
    'Optical-Grade Cast Acrylic',
    '["/images/products/personalized-acrylic-photo-frame.jpg", "/images/cat-acrylic-gifts.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Name / Title","maxLength":40},"message":{"enabled":true,"required":false,"label":"Short Caption","maxLength":100},"design":{"enabled":true,"required":false,"label":"Orientation","options":["Portrait","Landscape","Square"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 30
  ),
  (
    'Acrylic Photo Keychain',
    'acrylic-photo-keychain',
    'Pocket-sized double-sided acrylic photo keychain with polished edges and durable brushed metal keyring.',
    (SELECT id FROM cat WHERE slug = 'acrylic-gifts'),
    24900, 19900,
    'Clear Cast Acrylic & Metal Ring',
    '["/images/products/acrylic-photo-keychain.jpg", "/images/cat-acrylic-gifts.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Reverse Side Text / Name","maxLength":30},"message":{"enabled":false,"required":false},"design":{"enabled":true,"required":true,"label":"Shape Selection","options":["Rectangle","Heart","Circle","Spotify-Style Plaque"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":200}}'::jsonb,
    FALSE, TRUE, 80
  ),
  (
    'Customized Acrylic Desk Stand',
    'customized-acrylic-desk-stand',
    'Sleek personalized desk plaque featuring your photo, name, or motivational quote on a slotted wooden or black acrylic base.',
    (SELECT id FROM cat WHERE slug = 'acrylic-gifts'),
    59900, 49900,
    'Clear Acrylic & Slotted Wood Base',
    '["/images/products/customized-acrylic-desk-stand.jpg", "/images/cat-acrylic-gifts.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Photograph (Optional)"},"name":{"enabled":true,"required":true,"label":"Name / Designation","maxLength":50},"message":{"enabled":true,"required":false,"label":"Quote or Message","maxLength":120},"design":{"enabled":true,"required":false,"label":"Stand Base","options":["Natural Wood","Matte Black Acrylic"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 35
  ),

  -- Category C: Personalized Home Decor (4)
  (
    'Customized Wall Clock',
    'customized-wall-clock',
    'Silent-sweep round wall clock printed with your custom photograph, family portrait, or bespoke message dial.',
    (SELECT id FROM cat WHERE slug = 'home-decor'),
    99900, 84900,
    'Acrylic Dial & Silent Quartz Movement',
    '["/images/products/customized-wall-clock.jpg", "/images/cat-home-decor.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Photograph (Optional for text design)"},"name":{"enabled":true,"required":false,"label":"Title / Family Name","maxLength":40},"message":{"enabled":true,"required":false,"label":"Personalized Message","maxLength":100},"design":{"enabled":true,"required":false,"label":"Dial Style","options":["Minimal Numerals","Roman Gold","Full-Bleed Photo"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 25
  ),
  (
    'Personalized LED Name Lamp',
    'personalized-led-name-lamp',
    'Warm-glow laser-engraved acrylic illusion lamp showcasing a custom name or silhouette seated in a solid wood LED base.',
    (SELECT id FROM cat WHERE slug = 'home-decor'),
    109900, 89900,
    'Laser-Engraved Acrylic & Wood LED Base',
    '["/images/products/personalized-led-name-lamp.jpg", "/images/cat-home-decor.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Photo / Silhouette (Optional)"},"name":{"enabled":true,"required":true,"label":"Name to Engrave","maxLength":30},"message":{"enabled":true,"required":false,"label":"Subtitle / Date","maxLength":60},"design":{"enabled":true,"required":false,"label":"Style","options":["Couple Script","Minimal Monogram","Floral Wreath"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 25
  ),
  (
    'Customized Wall Hanging',
    'customized-wall-hanging',
    'Hand-finished layered wooden wall hanging accented with custom quotes, names, and braided cord for living rooms or entryways.',
    (SELECT id FROM cat WHERE slug = 'home-decor'),
    74900, 62900,
    'Layered MDF Wood & Cotton Cord',
    '["/images/products/customized-wall-hanging.jpg", "/images/cat-home-decor.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Photo (Optional)"},"name":{"enabled":true,"required":true,"label":"Family / Space Name","maxLength":40},"message":{"enabled":true,"required":false,"label":"Welcome Quote / Verse","maxLength":120},"design":{"enabled":true,"required":false,"label":"Palette","options":["Walnut & Gold","Ivory & Blush","Charcoal & Cream"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 25
  ),
  (
    'Personalized Table Decor',
    'personalized-table-decor',
    'Sculpted tabletop keepsake piece combining warm wood accents with engraved initials, dates, or a cherished mini portrait.',
    (SELECT id FROM cat WHERE slug = 'home-decor'),
    59900, 49900,
    'Natural Wood & UV Printed Insert',
    '["/images/products/personalized-table-decor.jpg", "/images/cat-home-decor.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Photograph (Optional)"},"name":{"enabled":true,"required":true,"label":"Name / Initials","maxLength":35},"message":{"enabled":true,"required":false,"label":"Date or Quote","maxLength":90},"design":{"enabled":true,"required":false,"label":"Finish","options":["Warm Gold Trim","Matte Black Trim"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 30
  ),

  -- Category D: Personalized Accessories (4)
  (
    'Customized Photo Mug',
    'customized-photo-mug',
    'High-gloss ceramic coffee mug featuring crisp wrap-around photo printing paired with your custom greeting or name.',
    (SELECT id FROM cat WHERE slug = 'accessories'),
    34900, 27900,
    'High-Gloss Ceramic (325 ml)',
    '["/images/products/customized-photo-mug.jpg", "/images/cat-accessories.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Name on Mug","maxLength":35},"message":{"enabled":true,"required":false,"label":"Custom Message","maxLength":100},"design":{"enabled":true,"required":false,"label":"Mug Style","options":["Classic White","Inside Blush Pink","Black Magic Color-Reveal"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":200}}'::jsonb,
    TRUE, TRUE, 60
  ),
  (
    'Personalized Photo Cushion',
    'personalized-photo-cushion',
    'Soft satin-weave square cushion with vibrant edge-to-edge photo printing and concealed zipper closure.',
    (SELECT id FROM cat WHERE slug = 'accessories'),
    59900, 49900,
    'Soft Satin-Weave Cover & Polyfill Insert',
    '["/images/products/personalized-photo-cushion.jpg", "/images/cat-accessories.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Name / Caption","maxLength":40},"message":{"enabled":true,"required":false,"label":"Message","maxLength":100},"design":{"enabled":true,"required":false,"label":"Border Colour","options":["Ivory","Soft Blush","Deep Plum"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":200}}'::jsonb,
    FALSE, TRUE, 30
  ),
  (
    'Customized Photo Magnet',
    'customized-photo-magnet',
    'Set of crisp laminated fridge magnets turning everyday snapshots into bright keepsakes for kitchens and magnetic boards.',
    (SELECT id FROM cat WHERE slug = 'accessories'),
    29900, 24900,
    'Laminated Print & Flexible Magnet Sheet',
    '["/images/products/customized-photo-magnet.jpg", "/images/cat-accessories.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Photograph"},"name":{"enabled":true,"required":false,"label":"Caption / Date","maxLength":30},"message":{"enabled":false,"required":false},"design":{"enabled":true,"required":false,"label":"Shape","options":["Square","Polaroid Style","Heart"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":200}}'::jsonb,
    FALSE, TRUE, 70
  ),
  (
    'Personalized Key Holder',
    'personalized-key-holder',
    'Wall-mounted wooden key organizer engraved with your family name and fitted with durable brass-toned hooks.',
    (SELECT id FROM cat WHERE slug = 'accessories'),
    64900, 52900,
    'Wood Panel & 5 Metal Hooks',
    '["/images/products/personalized-key-holder.jpg", "/images/cat-accessories.jpg"]'::jsonb,
    '{"photo":{"enabled":false,"required":false},"name":{"enabled":true,"required":true,"label":"Family / Home Name","maxLength":40},"message":{"enabled":true,"required":false,"label":"Tagline (e.g. Home Sweet Home)","maxLength":70},"design":{"enabled":true,"required":false,"label":"Finish","options":["Walnut & Gold","Charcoal & Gold","Natural Oak"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":200}}'::jsonb,
    FALSE, TRUE, 30
  ),

  -- Category E: Special Occasion Gifts (7)
  (
    'Birthday Gift Frame',
    'birthday-gift-frame',
    'Curated gift-ready birthday frame complete with personalized wish typography, ribbon-tied kraft sleeve, and keepsake print.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    79900, 67900,
    'Wood Frame & Gift-Wrapped Presentation',
    '["/images/products/birthday-gift-frame.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Birthday Photograph"},"name":{"enabled":true,"required":true,"label":"Recipient Name","maxLength":40},"message":{"enabled":true,"required":true,"label":"Birthday Note","maxLength":160},"design":{"enabled":true,"required":false,"label":"Card Accent","options":["Blush Rose","Gold Foil Style","Classic Ivory"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 25
  ),
  (
    'Anniversary Gift',
    'anniversary-gift',
    'Thoughtful anniversary keepsake pairing a personalized couple plaque with a custom milestone message and gift packaging.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    129900, 109900,
    'Acrylic Plaque, Wood Base & Keepsake Box',
    '["/images/products/anniversary-gift.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Couple Photograph"},"name":{"enabled":true,"required":true,"label":"Couple Names","maxLength":60},"message":{"enabled":true,"required":true,"label":"Anniversary Year / Message","maxLength":160},"design":{"enabled":true,"required":false,"label":"Theme","options":["Plum & Gold","Ivory & Blush","Minimal Black"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 20
  ),
  (
    'Couple Gift Set',
    'couple-gift-set',
    'Coordinated gift box featuring a custom photo frame, matching acrylic keychains, and a personalized message card.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    149900, 124900,
    'Mixed Wood, Acrylic & Rigid Gift Box',
    '["/images/products/couple-gift-set.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Couple Photograph"},"name":{"enabled":true,"required":true,"label":"Couple Names","maxLength":60},"message":{"enabled":true,"required":true,"label":"Message Card Text","maxLength":200},"design":{"enabled":true,"required":false,"label":"Box Ribbon Colour","options":["Magenta Blush","Muted Gold","Deep Plum"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    TRUE, TRUE, 18
  ),
  (
    'Personalized Scrapbook',
    'personalized-scrapbook',
    'Artisan bound memory book with matte cardstock pages, custom monogrammed cover, and space for notes and polaroid prints.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    99900, 84900,
    'Hardcover Linen Finish & Acid-Free Cardstock',
    '["/images/products/personalized-scrapbook.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":false,"label":"Upload Cover Photo (Optional)"},"name":{"enabled":true,"required":true,"label":"Cover Title / Name","maxLength":50},"message":{"enabled":true,"required":false,"label":"Dedication Note","maxLength":180},"design":{"enabled":true,"required":false,"label":"Cover Colour","options":["Soft Blush","Deep Plum","Warm Ivory"]},"notes":{"enabled":true,"required":false,"label":"Theme / Page Notes","maxLength":300}}'::jsonb,
    FALSE, TRUE, 20
  ),
  (
    'Customized Gift Hamper',
    'customized-gift-hamper',
    'Tailored celebration hamper combining a personalized mug, photo frame, mini magnet, and custom wish card in a presentation box.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    169900, 139900,
    'Assorted Keepsakes & Rigid Keepsake Box',
    '["/images/products/customized-gift-hamper.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Lead Photograph"},"name":{"enabled":true,"required":true,"label":"Recipient Name","maxLength":45},"message":{"enabled":true,"required":true,"label":"Occasion & Wish Card","maxLength":200},"design":{"enabled":true,"required":false,"label":"Occasion Style","options":["Birthday","Anniversary","Thank You / Festive"]},"notes":{"enabled":true,"required":false,"label":"Custom Preferences","maxLength":300}}'::jsonb,
    FALSE, TRUE, 15
  ),
  (
    'Friendship Gift Set',
    'friendship-gift-set',
    'Heartfelt trio designed for best friends: a custom photo mug, keyring, and printed desk quote card wrapped ready to gift.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    89900, 74900,
    'Ceramic, Acrylic & Gift Box',
    '["/images/products/friendship-gift-set.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Best Friends Photograph"},"name":{"enabled":true,"required":true,"label":"Friend Name(s)","maxLength":50},"message":{"enabled":true,"required":false,"label":"Inside Joke or Note","maxLength":160},"design":{"enabled":true,"required":false,"label":"Card Style","options":["Warm Pastel","Classic Minimal"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":250}}'::jsonb,
    FALSE, TRUE, 25
  ),
  (
    'Special Memory Gift Box',
    'special-memory-gift-box',
    'Signature rigid keepsake box containing a framed portrait, printed mini-album cards, and a handwritten-style message insert.',
    (SELECT id FROM cat WHERE slug = 'special-occasions'),
    159900, 134900,
    'Rigid Keepsake Box, Wood Frame & Cardstock',
    '["/images/products/special-memory-gift-box.jpg", "/images/cat-special-occasions.jpg"]'::jsonb,
    '{"photo":{"enabled":true,"required":true,"label":"Upload Featured Photograph"},"name":{"enabled":true,"required":true,"label":"Recipient / Title","maxLength":50},"message":{"enabled":true,"required":true,"label":"Memory Letter / Note","maxLength":240},"design":{"enabled":true,"required":false,"label":"Box Theme","options":["Charcoal & Gold","Blush & Ivory"]},"notes":{"enabled":true,"required":false,"label":"Additional Instructions","maxLength":300}}'::jsonb,
    FALSE, TRUE, 15
  )
ON CONFLICT (slug) DO NOTHING;

-- ------------------------------------------------------------------------------
-- Product Variants (size-specific pricing in integer paise)
-- Photo frames get 6×8, 8×10, 10×12, and 12×18 inches
-- ------------------------------------------------------------------------------
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT
  p.id,
  v.variant_name,
  v.size,
  p.material,
  p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END,
  15,
  v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('6 × 8 inches',  '6 × 8 in',  0,     1),
  ('8 × 10 inches', '8 × 10 in', 20000, 2),
  ('10 × 12 inches','10 × 12 in',40000, 3),
  ('12 × 18 inches','12 × 18 in',70000, 4)
) AS v(variant_name, size, delta, ord)
WHERE p.slug IN (
  'classic-single-photo-frame',
  'premium-wooden-photo-frame',
  'couple-photo-frame',
  'family-collage-photo-frame',
  'birthday-photo-frame',
  'led-photo-frame',
  'birthday-gift-frame'
)
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- Acrylic Name Plate sizes
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 15, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('12 × 6 inches',  '12 × 6 in',  0,     1),
  ('16 × 8 inches',  '16 × 8 in',  35000, 2),
  ('18 × 10 inches', '18 × 10 in', 60000, 3)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'acrylic-name-plate'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- Personalized Acrylic Photo Frame sizes
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 15, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('6 × 8 inches',  '6 × 8 in',  0,     1),
  ('8 × 10 inches', '8 × 10 in', 25000, 2),
  ('10 × 12 inches','10 × 12 in',50000, 3)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'personalized-acrylic-photo-frame'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- Wall Clock sizes
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 15, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('10 inch diameter', '10 in', 0,     1),
  ('12 inch diameter', '12 in', 20000, 2),
  ('14 inch diameter', '14 in', 40000, 3)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'customized-wall-clock'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- Cushion sizes
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 15, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('12 × 12 inches', '12 × 12 in', 0,     1),
  ('16 × 16 inches', '16 × 16 in', 20000, 2)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'personalized-photo-cushion'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- Keychain & Magnet pack sizes
INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 40, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('Single Piece', 'Standard', 0,     1),
  ('Set of 2',     '2 pcs',    18000, 2)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'acrylic-photo-keychain'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

INSERT INTO public.product_variants (product_id, variant_name, size, material, price, discounted_price, stock_quantity, display_order)
SELECT p.id, v.variant_name, v.size, p.material, p.base_price + v.delta,
  CASE WHEN p.discounted_price IS NOT NULL THEN p.discounted_price + v.delta ELSE NULL END, 40, v.ord
FROM public.products p
CROSS JOIN (VALUES
  ('Set of 2', '3 × 3 in', 0,     1),
  ('Set of 4', '3 × 3 in', 18000, 2),
  ('Set of 6', '3 × 3 in', 32000, 3)
) AS v(variant_name, size, delta, ord)
WHERE p.slug = 'customized-photo-magnet'
AND NOT EXISTS (SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id);

-- ------------------------------------------------------------------------------
-- Clearly-labelled SAMPLE testimonials (for development preview only)
-- ------------------------------------------------------------------------------
INSERT INTO public.testimonials (author_name, city, quote, rating, is_sample, is_active, display_order)
SELECT v.author_name, v.city, v.quote, v.rating, v.is_sample, v.is_active, v.display_order
FROM (VALUES
  ('Sample Customer A', 'Erode', 'This is a sample preview testimonial. Replace with verified customer feedback from the Admin Dashboard before going live.', 5, TRUE, TRUE, 1),
  ('Sample Customer B', 'Coimbatore', 'Placeholder entry demonstrating how real customer stories about personalized gifts will appear on the homepage.', 5, TRUE, TRUE, 2),
  ('Sample Customer C', 'Chennai', 'Development sample review — authentic customer reviews will be published here once collected.', 5, TRUE, TRUE, 3)
) AS v(author_name, city, quote, rating, is_sample, is_active, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.testimonials);
