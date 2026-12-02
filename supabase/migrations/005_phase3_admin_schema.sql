-- SRN FOODSCAPE Phase 3: Admin Portal, Operations, Offers, Hours, Announcements & Multi-Restaurant Foundation

-- 1. Restaurants (Admin-only management; customer storefront uses default single restaurant)
CREATE TABLE IF NOT EXISTS public.restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.restaurants (name, slug, description, is_active, is_default)
VALUES ('SRN FOODSCAPE', 'srn-foodscape', 'Snacks • Refresh • Nibbles at VIT-AP Main Gate', TRUE, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 2. Extend admin_users with Argon2id password hash & last login
ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- 3. Extend categories & products for archiving and restaurant assignment
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL;

UPDATE public.categories
SET restaurant_id = (SELECT id FROM public.restaurants WHERE is_default = TRUE LIMIT 1)
WHERE restaurant_id IS NULL;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL;

UPDATE public.products
SET restaurant_id = (SELECT id FROM public.restaurants WHERE is_default = TRUE LIMIT 1)
WHERE restaurant_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_products_archived ON public.products (is_archived, is_available);
CREATE INDEX IF NOT EXISTS idx_products_restaurant ON public.products (restaurant_id);

-- 4. Update orders status constraint to support CONFIRMED and COMPLETED alongside RECEIVED/PREPARING/READY/COLLECTED/CANCELLED
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_status_check
  CHECK (order_status IN ('RECEIVED', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'COLLECTED', 'CANCELLED'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  ADD COLUMN IF NOT EXISTS applied_offer_code TEXT;

-- 5. Extend payments for admin verification audit trail
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_status_check
  CHECK (status IN ('PENDING', 'PAID', 'COLLECTED', 'CANCELLED'));

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS verified_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verification_note TEXT;

-- 6. Extend feedback for moderation, edit history & privacy consent
ALTER TABLE public.feedback
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'HIDDEN')),
  ADD COLUMN IF NOT EXISTS privacy_consent BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS edit_history JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_feedback_status ON public.feedback (status, created_at DESC);

-- 7. Offers / Promotions
CREATE TABLE IF NOT EXISTS public.offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('FIXED', 'PERCENTAGE')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  banner_text TEXT,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_active_dates ON public.offers (is_active, starts_at, expires_at);

-- 8. Business Hours & Settings (Asia/Kolkata)
CREATE TABLE IF NOT EXISTS public.business_hours (
  day_of_week INTEGER PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6),
  day_name TEXT NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  open_time TIME NOT NULL DEFAULT '08:00:00',
  close_time TIME NOT NULL DEFAULT '22:30:00',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.business_hours (day_of_week, day_name, is_open, open_time, close_time)
VALUES
  (0, 'Sunday', TRUE, '09:00:00', '22:30:00'),
  (1, 'Monday', TRUE, '08:00:00', '22:30:00'),
  (2, 'Tuesday', TRUE, '08:00:00', '22:30:00'),
  (3, 'Wednesday', TRUE, '08:00:00', '22:30:00'),
  (4, 'Thursday', TRUE, '08:00:00', '22:30:00'),
  (5, 'Friday', TRUE, '08:00:00', '22:30:00'),
  (6, 'Saturday', TRUE, '08:30:00', '22:30:00')
ON CONFLICT (day_of_week) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.business_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  manual_override TEXT NOT NULL DEFAULT 'AUTO' CHECK (manual_override IN ('AUTO', 'FORCE_OPEN', 'FORCE_CLOSED')),
  closure_reason TEXT,
  special_holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
  pickup_location TEXT NOT NULL DEFAULT 'VIT-AP Main Gate',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.business_settings (id, manual_override, pickup_location)
VALUES ('default', 'AUTO', 'VIT-AP Main Gate')
ON CONFLICT (id) DO NOTHING;

-- 9. Announcements (Banners, Strips, Popups)
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'ORDERING' CHECK (type IN ('OFFER', 'NEW_PRODUCT', 'CLOSURE', 'FESTIVAL', 'ORDERING')),
  display_mode TEXT NOT NULL DEFAULT 'BANNER' CHECK (display_mode IN ('BANNER', 'STRIP', 'POPUP')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active ON public.announcements (is_active, starts_at, expires_at);

-- 10. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  admin_email TEXT NOT NULL,
  admin_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs (created_at DESC);

-- 11. Extend daily_order_counters for safe manual resets without deleting historical orders
ALTER TABLE public.daily_order_counters
  ADD COLUMN IF NOT EXISTS reset_generation INTEGER NOT NULL DEFAULT 0 CHECK (reset_generation >= 0);

-- Update create_order_atomic to support reset_generation (never collides with historical orders)
-- and optional server-validated offer code + discount
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_customer_id UUID,
  p_customer_name TEXT,
  p_customer_mobile TEXT,
  p_payment_preference TEXT,
  p_items JSONB,
  p_idempotency_key TEXT DEFAULT NULL,
  p_offer_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_order public.orders%ROWTYPE;
  v_ist_date DATE;
  v_seq INTEGER;
  v_gen INTEGER;
  v_order_code TEXT;
  v_order_id UUID;
  v_subtotal NUMERIC(10, 2) := 0;
  v_discount NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_applied_code TEXT := NULL;
  v_offer public.offers%ROWTYPE;
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_qty INTEGER;
  v_addon_ids TEXT[];
  v_addon JSONB;
  v_addons_snapshot JSONB;
  v_addon_total NUMERIC(10, 2);
  v_unit_final NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_created_order public.orders%ROWTYPE;
BEGIN
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer ID is required';
  END IF;
  IF p_customer_name IS NULL OR char_length(trim(p_customer_name)) < 2 THEN
    RAISE EXCEPTION 'Valid customer name is required';
  END IF;
  IF p_customer_mobile IS NULL OR p_customer_mobile !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'Valid 10-digit Indian mobile number is required';
  END IF;
  IF p_payment_preference NOT IN ('UPI', 'Cash') THEN
    RAISE EXCEPTION 'Payment preference must be UPI or Cash';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  IF p_idempotency_key IS NOT NULL AND char_length(trim(p_idempotency_key)) > 0 THEN
    SELECT * INTO v_existing_order
    FROM public.orders
    WHERE idempotency_key = p_idempotency_key
      AND customer_id = p_customer_id
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'id', v_existing_order.id,
        'order_code', v_existing_order.order_code,
        'customer_name', v_existing_order.customer_name,
        'customer_mobile', v_existing_order.customer_mobile,
        'pickup_location', v_existing_order.pickup_location,
        'payment_preference', v_existing_order.payment_preference,
        'payment_status', v_existing_order.payment_status,
        'order_status', v_existing_order.order_status,
        'subtotal', v_existing_order.subtotal,
        'discount_amount', v_existing_order.discount_amount,
        'applied_offer_code', v_existing_order.applied_offer_code,
        'total_amount', v_existing_order.total_amount,
        'ist_order_date', v_existing_order.ist_order_date,
        'created_at', v_existing_order.created_at,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  v_ist_date := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;

  INSERT INTO public.daily_order_counters (order_date, last_seq, reset_generation, updated_at)
  VALUES (v_ist_date, 1, 0, NOW())
  ON CONFLICT (order_date)
  DO UPDATE SET
    last_seq = public.daily_order_counters.last_seq + 1,
    updated_at = NOW()
  RETURNING last_seq, reset_generation INTO v_seq, v_gen;

  IF v_gen > 0 THEN
    v_order_code := 'SRN-' || to_char(v_ist_date, 'YYYYMMDD') || '-R' || v_gen::TEXT || '-' || lpad(v_seq::TEXT, 4, '0');
  ELSE
    v_order_code := 'SRN-' || to_char(v_ist_date, 'YYYYMMDD') || '-' || lpad(v_seq::TEXT, 4, '0');
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
    IF v_qty <= 0 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Invalid item quantity: %', v_qty;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'productId')::UUID
      AND is_available = TRUE
      AND is_archived = FALSE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % is unavailable or does not exist', v_item->>'productId';
    END IF;

    v_addon_ids := ARRAY(
      SELECT jsonb_array_elements_text(COALESCE(v_item->'selectedAddonIds', '[]'::jsonb))
    );

    v_addon_total := 0;
    IF array_length(v_addon_ids, 1) IS NOT NULL THEN
      FOR v_addon IN SELECT * FROM jsonb_array_elements(COALESCE(v_product.addons, '[]'::jsonb))
      LOOP
        IF (v_addon->>'id') = ANY(v_addon_ids) THEN
          v_addon_total := v_addon_total + COALESCE((v_addon->>'price')::NUMERIC, 0);
        END IF;
      END LOOP;
    END IF;

    v_unit_final := v_product.price + v_addon_total;
    v_subtotal := v_subtotal + (v_unit_final * v_qty);
  END LOOP;

  -- Server-side offer validation if offer code supplied
  IF p_offer_code IS NOT NULL AND char_length(trim(p_offer_code)) > 0 THEN
    SELECT * INTO v_offer
    FROM public.offers
    WHERE upper(code) = upper(trim(p_offer_code))
      AND is_active = TRUE
      AND starts_at <= NOW()
      AND (expires_at IS NULL OR expires_at >= NOW())
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Offer code is invalid or expired';
    END IF;

    IF v_subtotal < v_offer.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order of INR % required for this offer', v_offer.min_order_amount;
    END IF;

    IF v_offer.discount_type = 'FIXED' THEN
      v_discount := LEAST(v_subtotal, v_offer.discount_value);
    ELSE
      v_discount := ROUND((v_subtotal * v_offer.discount_value) / 100.0, 2);
    END IF;
    v_applied_code := v_offer.code;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount);

  INSERT INTO public.orders (
    order_code,
    customer_id,
    customer_name,
    customer_mobile,
    pickup_location,
    payment_preference,
    payment_status,
    order_status,
    subtotal,
    discount_amount,
    applied_offer_code,
    total_amount,
    idempotency_key,
    ist_order_date
  )
  VALUES (
    v_order_code,
    p_customer_id,
    trim(p_customer_name),
    trim(p_customer_mobile),
    'VIT-AP Main Gate',
    p_payment_preference,
    'PENDING',
    'RECEIVED',
    v_subtotal,
    v_discount,
    v_applied_code,
    v_total,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_ist_date
  )
  RETURNING * INTO v_created_order;

  v_order_id := v_created_order.id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::UUID;

    v_addon_ids := ARRAY(
      SELECT jsonb_array_elements_text(COALESCE(v_item->'selectedAddonIds', '[]'::jsonb))
    );

    v_addon_total := 0;
    v_addons_snapshot := '[]'::jsonb;
    IF array_length(v_addon_ids, 1) IS NOT NULL THEN
      FOR v_addon IN SELECT * FROM jsonb_array_elements(COALESCE(v_product.addons, '[]'::jsonb))
      LOOP
        IF (v_addon->>'id') = ANY(v_addon_ids) THEN
          v_addon_total := v_addon_total + COALESCE((v_addon->>'price')::NUMERIC, 0);
          v_addons_snapshot := v_addons_snapshot || jsonb_build_array(v_addon);
        END IF;
      END LOOP;
    END IF;

    v_unit_final := v_product.price + v_addon_total;
    v_line_total := v_unit_final * v_qty;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name_snapshot,
      unit_base_price,
      addons_snapshot,
      unit_final_price,
      quantity,
      line_total
    )
    VALUES (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.price,
      v_addons_snapshot,
      v_unit_final,
      v_qty,
      v_line_total
    );
  END LOOP;

  INSERT INTO public.payments (
    order_id,
    customer_id,
    method,
    status,
    amount
  )
  VALUES (
    v_order_id,
    p_customer_id,
    p_payment_preference,
    'PENDING',
    v_total
  );

  DELETE FROM public.cart_items
  WHERE cart_id IN (SELECT id FROM public.carts WHERE customer_id = p_customer_id);

  RETURN jsonb_build_object(
    'id', v_created_order.id,
    'order_code', v_created_order.order_code,
    'customer_name', v_created_order.customer_name,
    'customer_mobile', v_created_order.customer_mobile,
    'pickup_location', v_created_order.pickup_location,
    'payment_preference', v_created_order.payment_preference,
    'payment_status', v_created_order.payment_status,
    'order_status', v_created_order.order_status,
    'subtotal', v_created_order.subtotal,
    'discount_amount', v_created_order.discount_amount,
    'applied_offer_code', v_created_order.applied_offer_code,
    'total_amount', v_created_order.total_amount,
    'ist_order_date', v_created_order.ist_order_date,
    'created_at', v_created_order.created_at,
    'deduplicated', FALSE
  );
END;
$$;

-- 12. RLS on new tables (public read where appropriate, admin writes via service_role only)
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active offers" ON public.offers;
CREATE POLICY "Public read active offers"
  ON public.offers FOR SELECT
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read business hours" ON public.business_hours;
CREATE POLICY "Public read business hours"
  ON public.business_hours FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Public read business settings" ON public.business_settings;
CREATE POLICY "Public read business settings"
  ON public.business_settings FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Public read active announcements" ON public.announcements;
CREATE POLICY "Public read active announcements"
  ON public.announcements FOR SELECT
  USING (is_active = TRUE);

-- restaurants and admin_audit_logs have NO anon/authenticated policies (service_role / admin API only)
