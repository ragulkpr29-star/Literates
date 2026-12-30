-- ==============================================================================
-- LITERATES – Art Emporium | Initial Database Schema
-- Migration: 20261224000001_initial_schema.sql
--
-- Notes:
--   * All monetary values are stored as INTEGER PAISE (1 INR = 100 paise)
--     to eliminate floating-point precision bugs.
--   * Payment status and order fulfilment status are strictly separated.
--   * Guest orders are protected via SHA-256 hashed access tokens.
--   * Role escalation via client profile updates is blocked by trigger AND RLS.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- Utility: updated_at trigger function
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. Profiles (linked to auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-privileged sessions from changing role or is_active
CREATE OR REPLACE FUNCTION public.protect_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF current_user NOT IN ('postgres', 'supabase_admin')
       AND COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role'
       AND COALESCE(current_setting('request.jwt.claim.role', true), '') IS DISTINCT FROM 'service_role'
       AND NOT EXISTS (
         SELECT 1 FROM public.profiles p
         WHERE p.id = auth.uid() AND p.role = 'admin'
       ) THEN
      RAISE EXCEPTION 'Unauthorized: role and account status cannot be modified by customer';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_role();

-- Auto-create customer profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Admin helper check (checks both profile role and immutable JWT app_metadata)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', FALSE)
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
    )
  );
$$;

-- ------------------------------------------------------------------------------
-- 2. Store Settings (single configurable row: id = 1)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INT PRIMARY KEY CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'LITERATES',
  business_subtitle TEXT NOT NULL DEFAULT 'Art Emporium',
  business_tagline TEXT NOT NULL DEFAULT 'Customized Gifts & Personalized Creations',
  announcement_text TEXT NOT NULL DEFAULT 'Make Every Moment Memorable – Customized Gifts Delivered Across Tamil Nadu!',
  address TEXT NOT NULL DEFAULT 'R.S. Road, Vijayamangalam, Erode, Tamil Nadu, India',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  flat_shipping_amount INT NOT NULL DEFAULT 9900 CHECK (flat_shipping_amount >= 0),
  free_shipping_threshold INT NOT NULL DEFAULT 149900 CHECK (free_shipping_threshold >= 0),
  min_order_amount INT NOT NULL DEFAULT 19900 CHECK (min_order_amount >= 0),
  delivery_states TEXT[] NOT NULL DEFAULT ARRAY['Tamil Nadu'],
  delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  shipping_policy_summary TEXT NOT NULL DEFAULT 'We deliver customized gifts across Tamil Nadu. Dispatch timelines depend on product personalization and order confirmation.',
  social_links JSONB NOT NULL DEFAULT '{"instagram":"","facebook":"","whatsapp":""}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Categories
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_active ON public.categories(is_active, display_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. Products (prices in integer paise)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  base_price INT NOT NULL CHECK (base_price >= 0),
  discounted_price INT CHECK (discounted_price IS NULL OR (discounted_price >= 0 AND discounted_price <= base_price)),
  material TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  customization_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  stock_quantity INT NOT NULL DEFAULT 25 CHECK (stock_quantity >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_products_active_featured ON public.products(is_active, is_featured);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. Product Variants (size/material-specific pricing in integer paise)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_name TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '',
  price INT NOT NULL CHECK (price >= 0),
  discounted_price INT CHECK (discounted_price IS NULL OR (discounted_price >= 0 AND discounted_price <= price)),
  stock_quantity INT NOT NULL DEFAULT 20 CHECK (stock_quantity >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id, is_active);

-- ------------------------------------------------------------------------------
-- 6. Carts & Cart Items
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cart_owner_check CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE TRIGGER trg_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  quantity INT NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  customization_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  uploaded_image_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON public.cart_items(cart_id);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 7. Order Number Sequence
-- ------------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 1 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  seq_val BIGINT;
BEGIN
  seq_val := nextval('public.order_number_seq');
  RETURN 'LIT-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYY') || '-' || LPAD(seq_val::TEXT, 5, '0');
END;
$$;

-- ------------------------------------------------------------------------------
-- 8. Orders (all totals in integer paise)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL DEFAULT public.generate_order_number(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address JSONB NOT NULL,
  delivery_instructions TEXT NOT NULL DEFAULT '',
  subtotal INT NOT NULL CHECK (subtotal >= 0),
  shipping_amount INT NOT NULL DEFAULT 0 CHECK (shipping_amount >= 0),
  discount_amount INT NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount INT NOT NULL CHECK (total_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  payment_status TEXT NOT NULL DEFAULT 'created' CHECK (
    payment_status IN ('created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded')
  ),
  order_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    order_status IN (
      'pending_payment', 'confirmed', 'processing', 'customization_in_progress',
      'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'refunded'
    )
  ),
  razorpay_order_id TEXT UNIQUE,
  razorpay_receipt TEXT UNIQUE,
  guest_access_token_hash TEXT,
  internal_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT order_total_integrity CHECK (total_amount = GREATEST(0, subtotal + shipping_amount - discount_amount))
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order ON public.orders(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_statuses ON public.orders(payment_status, order_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 9. Order Items (immutable snapshots)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  product_image_snapshot TEXT NOT NULL DEFAULT '',
  variant_snapshot JSONB,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price INT NOT NULL CHECK (unit_price >= 0),
  customization_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  image_reference TEXT,
  subtotal INT NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT order_item_subtotal_check CHECK (subtotal = unit_price * quantity)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- ------------------------------------------------------------------------------
-- 10. Payments
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  razorpay_order_id TEXT NOT NULL,
  razorpay_payment_id TEXT UNIQUE,
  amount INT NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  payment_method TEXT DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'created' CHECK (
    payment_status IN ('created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded')
  ),
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  failure_reason TEXT DEFAULT '',
  raw_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  captured_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_rp_order ON public.payments(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_payments_rp_payment ON public.payments(razorpay_payment_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 11. Refunds
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  razorpay_refund_id TEXT UNIQUE,
  amount INT NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL DEFAULT '',
  refund_status TEXT NOT NULL DEFAULT 'pending' CHECK (refund_status IN ('pending', 'processed', 'failed')),
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refunds_payment ON public.refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON public.refunds(order_id);

CREATE TRIGGER trg_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 12. Webhook Events (idempotency log)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  razorpay_event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (
    processing_status IN ('received', 'processed', 'ignored', 'failed')
  ),
  error_message TEXT DEFAULT '',
  payload_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON public.webhook_events(event_type);

-- ------------------------------------------------------------------------------
-- 13. Order Status History
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by_label TEXT NOT NULL DEFAULT 'system',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_history_order ON public.order_status_history(order_id, created_at ASC);

-- ------------------------------------------------------------------------------
-- 14. Product Reviews & Sample Testimonials
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product ON public.product_reviews(product_id, is_approved);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  rating INT CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  is_sample BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 15. Contact Messages
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ==============================================================================
-- LITERATES – Art Emporium | Row Level Security (RLS) & Storage Policies
-- Migration: 20261224000002_rls_and_storage.sql
--
-- Security principles:
--   * RLS is enabled on EVERY public table.
--   * Customers can ONLY read/modify their own data.
--   * Guest orders are NEVER publicly readable; they require the track-order
--     Edge Function with a verified cryptographic token hash.
--   * Orders, payments, refunds, and webhook_events are written ONLY by
--     trusted server-side Edge Functions using the service_role key.
--   * customer-uploads storage bucket is PRIVATE (public = false).
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- Profiles
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Store Settings
-- ------------------------------------------------------------------------------
CREATE POLICY "Store settings are publicly readable"
  ON public.store_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Admins can manage store settings"
  ON public.store_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Categories
-- ------------------------------------------------------------------------------
CREATE POLICY "Active categories are publicly readable"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins can insert categories"
  ON public.categories FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update categories"
  ON public.categories FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete categories"
  ON public.categories FOR DELETE
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Products
-- ------------------------------------------------------------------------------
CREATE POLICY "Active products are publicly readable"
  ON public.products FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins can insert products"
  ON public.products FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update products"
  ON public.products FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete products"
  ON public.products FOR DELETE
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Product Variants
-- ------------------------------------------------------------------------------
CREATE POLICY "Active variants of active products are publicly readable"
  ON public.product_variants FOR SELECT
  USING (
    public.is_admin()
    OR (
      is_active = TRUE
      AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_id AND p.is_active = TRUE
      )
    )
  );

CREATE POLICY "Admins can manage product variants"
  ON public.product_variants FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Carts & Cart Items (authenticated user scoped; guest carts live locally or
-- via service-role Edge Function validation)
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own cart"
  ON public.carts FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users can create own cart"
  ON public.carts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own cart"
  ON public.carts FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own cart"
  ON public.carts FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view own cart items"
  ON public.cart_items FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "Users can insert own cart items"
  ON public.cart_items FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "Users can update own cart items"
  ON public.cart_items FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "Users can delete own cart items"
  ON public.cart_items FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

-- ------------------------------------------------------------------------------
-- Orders (NO client INSERT/DELETE; updates restricted to fulfilment fields by admin)
-- Payment fields & order creation happen strictly in Edge Functions (service_role).
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own orders and admins can view all"
  ON public.orders FOR SELECT
  USING ((auth.uid() IS NOT NULL AND user_id = auth.uid()) OR public.is_admin());

CREATE POLICY "Admins can update order fulfilment status and notes"
  ON public.orders FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Guard trigger so even admins cannot forge payment_status = 'captured' directly
CREATE OR REPLACE FUNCTION public.protect_payment_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin')
     AND COALESCE(auth.role(), '') IS DISTINCT FROM 'service_role'
     AND COALESCE(current_setting('request.jwt.claim.role', true), '') IS DISTINCT FROM 'service_role' THEN
    IF NEW.payment_status IS DISTINCT FROM OLD.payment_status
       OR NEW.total_amount IS DISTINCT FROM OLD.total_amount
       OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
       OR NEW.razorpay_order_id IS DISTINCT FROM OLD.razorpay_order_id THEN
      RAISE EXCEPTION 'Unauthorized: payment and monetary fields can only be modified by verified backend functions';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_order_payment_fields ON public.orders;
CREATE TRIGGER trg_protect_order_payment_fields
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.protect_payment_fields();

-- ------------------------------------------------------------------------------
-- Order Items
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own order items and admins can view all"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND auth.uid() IS NOT NULL AND o.user_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- Payments (strictly read-only to customers/admins; written ONLY by service_role)
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own payments and admins can view all"
  ON public.payments FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND auth.uid() IS NOT NULL AND o.user_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- Refunds (admin read-only; written ONLY by create-refund Edge Function)
-- ------------------------------------------------------------------------------
CREATE POLICY "Admins can view all refunds"
  ON public.refunds FOR SELECT
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Webhook Events (admin read-only; written ONLY by razorpay-webhook Edge Function)
-- ------------------------------------------------------------------------------
CREATE POLICY "Admins can view webhook events"
  ON public.webhook_events FOR SELECT
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Order Status History
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own order history and admins can view all"
  ON public.order_status_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND auth.uid() IS NOT NULL AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can append order status history"
  ON public.order_status_history FOR INSERT
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Product Reviews
-- ------------------------------------------------------------------------------
CREATE POLICY "Approved reviews are publicly readable"
  ON public.product_reviews FOR SELECT
  USING (is_approved = TRUE OR public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Authenticated users can submit reviews"
  ON public.product_reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id AND is_approved = FALSE);

CREATE POLICY "Admins can manage reviews"
  ON public.product_reviews FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete reviews"
  ON public.product_reviews FOR DELETE
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Testimonials
-- ------------------------------------------------------------------------------
CREATE POLICY "Active testimonials are publicly readable"
  ON public.testimonials FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins can manage testimonials"
  ON public.testimonials FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Contact Messages
-- ------------------------------------------------------------------------------
CREATE POLICY "Anyone can submit a contact inquiry"
  ON public.contact_messages FOR INSERT
  WITH CHECK (
    char_length(name) BETWEEN 2 AND 120
    AND char_length(email) BETWEEN 5 AND 160
    AND char_length(message) BETWEEN 10 AND 3000
  );

CREATE POLICY "Admins can read and manage contact inquiries"
  ON public.contact_messages FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update contact inquiries"
  ON public.contact_messages FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete contact inquiries"
  ON public.contact_messages FOR DELETE
  USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- Storage Buckets & Policies
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- PRIVATE bucket for customer customization photographs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-uploads',
  'customer-uploads',
  FALSE,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- product-images: public read, admin write/update/delete
CREATE POLICY "Public can view product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

CREATE POLICY "Admins can upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "Admins can update product images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "Admins can delete product images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'product-images' AND public.is_admin());

-- customer-uploads: STRICTLY PRIVATE.
-- Authenticated users can upload/read strictly inside their own auth.uid()/ folder.
-- Guests receive one-time signed upload URLs from the get-upload-url Edge Function.
-- Admins can read customer photos via short-lived signed URLs.
CREATE POLICY "Admins can read customer uploads"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'customer-uploads' AND public.is_admin());

CREATE POLICY "Users can read own customer uploads"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'customer-uploads'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can upload to own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'customer-uploads'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own uploaded files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'customer-uploads'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );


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
