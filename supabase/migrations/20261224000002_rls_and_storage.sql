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
