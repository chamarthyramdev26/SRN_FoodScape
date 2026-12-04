-- SRN FOODSCAPE: Complete Multi-Restaurant Management System
-- Safe, idempotent, transactional migration preserving all historical orders, IDs, customers, products, and logs.

BEGIN;

-- 1. Ensure default SRN FOODSCAPE restaurant exists and extend restaurants table
INSERT INTO public.restaurants (name, slug, description, is_active, is_default)
VALUES (
  'SRN FOODSCAPE',
  'srn-foodscape',
  'Snacks • Refresh • Nibbles at VIT-AP Main Gate',
  TRUE,
  TRUE
)
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS logo_path TEXT,
  ADD COLUMN IF NOT EXISTS contact_number TEXT,
  ADD COLUMN IF NOT EXISTS secondary_contact_number TEXT,
  ADD COLUMN IF NOT EXISTS is_demo_contact BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT 'VIT-AP Main Gate',
  ADD COLUMN IF NOT EXISTS opening_time TEXT NOT NULL DEFAULT '08:00',
  ADD COLUMN IF NOT EXISTS closing_time TEXT NOT NULL DEFAULT '22:30',
  ADD COLUMN IF NOT EXISTS working_days INTEGER[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  ADD COLUMN IF NOT EXISTS manual_override TEXT NOT NULL DEFAULT 'AUTO',
  ADD COLUMN IF NOT EXISTS closure_reason TEXT,
  ADD COLUMN IF NOT EXISTS holiday_note TEXT;

-- Backfill default restaurant contact & settings from existing business_settings if present
UPDATE public.restaurants r
SET
  contact_number = COALESCE(r.contact_number, bs.contact_number, '9000000000'),
  secondary_contact_number = COALESCE(r.secondary_contact_number, bs.secondary_contact_number),
  is_demo_contact = COALESCE(bs.is_demo_contact, r.is_demo_contact),
  manual_override = COALESCE(bs.manual_override, r.manual_override, 'AUTO'),
  closure_reason = COALESCE(bs.closure_reason, r.closure_reason)
FROM public.business_settings bs
WHERE bs.id = 'default'
  AND r.is_default = TRUE;

-- 2. Admin-to-Restaurant Assignments mapping table
CREATE TABLE IF NOT EXISTS public.admin_restaurant_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (admin_id, restaurant_id)
);

CREATE INDEX IF NOT EXISTS idx_admin_rest_assign_admin
  ON public.admin_restaurant_assignments (admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_rest_assign_restaurant
  ON public.admin_restaurant_assignments (restaurant_id);

ALTER TABLE public.admin_restaurant_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access admin_restaurant_assignments"
  ON public.admin_restaurant_assignments;
CREATE POLICY "Service role full access admin_restaurant_assignments"
  ON public.admin_restaurant_assignments
  FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);

-- 3. Add restaurant_id to all restaurant-scoped tables & backfill to default SRN FOODSCAPE
DO $$
DECLARE
  v_default_rest_id UUID;
BEGIN
  SELECT id INTO v_default_rest_id
  FROM public.restaurants
  WHERE is_default = TRUE OR slug = 'srn-foodscape'
  ORDER BY is_default DESC, created_at ASC
  LIMIT 1;

  IF v_default_rest_id IS NOT NULL THEN
    UPDATE public.restaurants
    SET is_default = TRUE
    WHERE id = v_default_rest_id
      AND is_default IS DISTINCT FROM TRUE;
  END IF;

  -- Categories & Products
  ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE RESTRICT;

  UPDATE public.categories
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE RESTRICT;

  UPDATE public.products
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Orders (ensure restaurant_id, ist_order_date, daily_sequence, idempotency_key, and prep fields exist)
  ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS ist_order_date DATE,
    ADD COLUMN IF NOT EXISTS daily_sequence INTEGER,
    ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
    ADD COLUMN IF NOT EXISTS calculated_prep_minutes INTEGER,
    ADD COLUMN IF NOT EXISTS estimated_prep_min_minutes INTEGER,
    ADD COLUMN IF NOT EXISTS estimated_prep_max_minutes INTEGER;

  UPDATE public.orders
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  UPDATE public.orders
  SET ist_order_date = (created_at AT TIME ZONE 'Asia/Kolkata')::DATE
  WHERE ist_order_date IS NULL;

  -- Ensure order_status check constraint allows both RECEIVED and PENDING/COMPLETED/CANCELLED
  ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_order_status_check
    CHECK (order_status IN ('RECEIVED', 'PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED', 'COLLECTED', 'CANCELLED'));

  -- Payments
  ALTER TABLE public.payments
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE RESTRICT;

  UPDATE public.payments p
  SET restaurant_id = COALESCE(o.restaurant_id, v_default_rest_id)
  FROM public.orders o
  WHERE p.order_id = o.id
    AND p.restaurant_id IS NULL;

  -- Admin Notifications (create table safely if 009 was not previously applied)
  CREATE TABLE IF NOT EXISTS public.admin_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    order_code TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    notification_type TEXT NOT NULL DEFAULT 'NEW_ORDER',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, notification_type)
  );

  ALTER TABLE public.admin_notifications
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE;

  UPDATE public.admin_notifications n
  SET restaurant_id = COALESCE(o.restaurant_id, v_default_rest_id)
  FROM public.orders o
  WHERE n.order_id = o.id
    AND n.restaurant_id IS NULL;

  -- Offers
  ALTER TABLE public.offers
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE;

  UPDATE public.offers
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Announcements
  ALTER TABLE public.announcements
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE;

  UPDATE public.announcements
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Feedback
  ALTER TABLE public.feedback
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE SET NULL;

  UPDATE public.feedback f
  SET restaurant_id = COALESCE(
    (SELECT o.restaurant_id FROM public.orders o WHERE o.id = f.order_id LIMIT 1),
    v_default_rest_id
  )
  WHERE f.restaurant_id IS NULL;

  -- Business Hours (per restaurant)
  ALTER TABLE public.business_hours
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE;

  UPDATE public.business_hours
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Business Settings (per restaurant)
  ALTER TABLE public.business_settings
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE;

  UPDATE public.business_settings
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Daily Order Counters (independent per restaurant per IST date)
  ALTER TABLE public.daily_order_counters
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS reset_generation INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

  UPDATE public.daily_order_counters
  SET restaurant_id = v_default_rest_id
  WHERE restaurant_id IS NULL;

  -- Assign existing non-owner admins to the default restaurant if they have no assignments yet
  INSERT INTO public.admin_restaurant_assignments (admin_id, restaurant_id)
  SELECT a.id, v_default_rest_id
  FROM public.admin_users a
  WHERE a.role <> 'owner'
    AND NOT EXISTS (
      SELECT 1 FROM public.admin_restaurant_assignments ara WHERE ara.admin_id = a.id
    )
  ON CONFLICT (admin_id, restaurant_id) DO NOTHING;
END $$;

-- 4. Update indexes & unique constraints for independent multi-restaurant operation
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_code_key;
DROP INDEX IF EXISTS public.idx_orders_ist_date_order_code_unique;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_rest_date_code_unique
  ON public.orders (restaurant_id, ist_order_date, order_code);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_date
  ON public.orders (restaurant_id, ist_order_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_ist_order_date
  ON public.orders (ist_order_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_order_code_lookup
  ON public.orders (order_code, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_restaurant
  ON public.payments (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_offers_restaurant
  ON public.offers (restaurant_id, is_active);

CREATE INDEX IF NOT EXISTS idx_announcements_restaurant
  ON public.announcements (restaurant_id, is_active);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread
  ON public.admin_notifications (is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_restaurant
  ON public.admin_notifications (restaurant_id, is_read, created_at DESC);

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.notify_admin_on_new_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.admin_notifications (
    order_id,
    restaurant_id,
    order_code,
    customer_name,
    total_amount,
    notification_type,
    title,
    message,
    is_read
  )
  VALUES (
    NEW.id,
    NEW.restaurant_id,
    NEW.order_code,
    NEW.customer_name,
    NEW.total_amount,
    'NEW_ORDER',
    'New Order ' || NEW.order_code,
    NEW.customer_name || ' placed an order for INR ' || NEW.total_amount::TEXT,
    FALSE
  )
  ON CONFLICT (order_id, notification_type) DO UPDATE
    SET restaurant_id = COALESCE(public.admin_notifications.restaurant_id, EXCLUDED.restaurant_id);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admin_new_order ON public.orders;
CREATE TRIGGER trg_notify_admin_new_order
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admin_on_new_order();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'admin_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_notifications;
  END IF;
END $$;

-- Switch daily_order_counters PK from (order_date) to (restaurant_id, order_date)
ALTER TABLE public.daily_order_counters DROP CONSTRAINT IF EXISTS daily_order_counters_pkey;
ALTER TABLE public.daily_order_counters
  ALTER COLUMN restaurant_id SET NOT NULL,
  ADD PRIMARY KEY (restaurant_id, order_date);

-- Switch business_hours uniqueness to (restaurant_id, day_of_week)
ALTER TABLE public.business_hours DROP CONSTRAINT IF EXISTS business_hours_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS idx_business_hours_rest_day_unique
  ON public.business_hours (restaurant_id, day_of_week);

-- 5. Replace legacy 7-parameter create_order_atomic with 8-parameter multi-restaurant version (no overload ambiguity)
DROP FUNCTION IF EXISTS public.create_order_atomic(
  UUID,
  TEXT,
  TEXT,
  TEXT,
  JSONB,
  TEXT,
  TEXT
);

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_customer_id UUID,
  p_customer_name TEXT,
  p_customer_mobile TEXT,
  p_payment_preference TEXT,
  p_items JSONB,
  p_idempotency_key TEXT DEFAULT NULL,
  p_offer_code TEXT DEFAULT NULL,
  p_restaurant_id UUID DEFAULT NULL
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
  v_amount_str TEXT;
  v_day_str TEXT;
  v_seq_str TEXT;
  v_order_code TEXT;
  v_order_id UUID;
  v_restaurant_id UUID := p_restaurant_id;
  v_restaurant public.restaurants%ROWTYPE;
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
  v_item_eff_prep INTEGER;
  v_calc_prep_mins INTEGER := 1;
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

  -- Idempotency check BEFORE consuming a sequence number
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
        'restaurant_id', v_existing_order.restaurant_id,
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
        'calculated_prep_minutes', v_existing_order.calculated_prep_minutes,
        'estimated_prep_min_minutes', v_existing_order.estimated_prep_min_minutes,
        'estimated_prep_max_minutes', v_existing_order.estimated_prep_max_minutes,
        'ist_order_date', v_existing_order.ist_order_date,
        'daily_sequence', v_existing_order.daily_sequence,
        'created_at', v_existing_order.created_at,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  -- 1. Validate items, enforce single-restaurant cart, and compute subtotal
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

    IF v_restaurant_id IS NULL THEN
      v_restaurant_id := v_product.restaurant_id;
    ELSIF v_product.restaurant_id IS DISTINCT FROM v_restaurant_id THEN
      RAISE EXCEPTION 'All items in an order must belong to the same restaurant';
    END IF;

    v_item_eff_prep := v_product.prep_time_mins + CEIL(((v_qty - 1) * v_product.prep_time_mins * 0.25))::INTEGER;
    IF v_item_eff_prep > v_calc_prep_mins THEN
      v_calc_prep_mins := v_item_eff_prep;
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

  IF v_restaurant_id IS NULL THEN
    SELECT id INTO v_restaurant_id FROM public.restaurants WHERE is_default = TRUE LIMIT 1;
  END IF;

  SELECT * INTO v_restaurant
  FROM public.restaurants
  WHERE id = v_restaurant_id
    AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected restaurant is currently inactive or unavailable';
  END IF;

  v_calc_prep_mins := LEAST(120, GREATEST(1, v_calc_prep_mins));

  -- 2. Apply offer code if provided (scoped to restaurant or global)
  IF p_offer_code IS NOT NULL AND char_length(trim(p_offer_code)) > 0 THEN
    SELECT * INTO v_offer
    FROM public.offers
    WHERE upper(code) = upper(trim(p_offer_code))
      AND is_active = TRUE
      AND (restaurant_id IS NULL OR restaurant_id = v_restaurant_id)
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

  -- 3. Atomically allocate independent daily sequence per (restaurant_id, ist_date)
  v_ist_date := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;

  INSERT INTO public.daily_order_counters (restaurant_id, order_date, last_seq, reset_generation, updated_at)
  VALUES (v_restaurant_id, v_ist_date, 1, 0, NOW())
  ON CONFLICT (restaurant_id, order_date)
  DO UPDATE SET
    last_seq = public.daily_order_counters.last_seq + 1,
    updated_at = NOW()
  RETURNING last_seq INTO v_seq;

  IF v_total = trunc(v_total) THEN
    v_amount_str := trunc(v_total)::TEXT;
  ELSE
    v_amount_str := regexp_replace(to_char(v_total, 'FM999999990.00'), '\.?0+$', '');
  END IF;

  v_day_str := to_char(v_ist_date, 'DD');
  v_seq_str := lpad(v_seq::TEXT, 3, '0');
  v_order_code := 'SRN-' || v_amount_str || '-' || v_day_str || '-' || v_seq_str;

  -- 4. Insert order with restaurant_id, ist_order_date, and daily_sequence
  INSERT INTO public.orders (
    order_code,
    restaurant_id,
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
    calculated_prep_minutes,
    estimated_prep_min_minutes,
    estimated_prep_max_minutes,
    idempotency_key,
    ist_order_date,
    daily_sequence
  )
  VALUES (
    v_order_code,
    v_restaurant_id,
    p_customer_id,
    trim(p_customer_name),
    trim(p_customer_mobile),
    COALESCE(NULLIF(trim(v_restaurant.address), ''), 'VIT-AP Main Gate'),
    p_payment_preference,
    'PENDING',
    'RECEIVED',
    v_subtotal,
    v_discount,
    v_applied_code,
    v_total,
    v_calc_prep_mins,
    v_calc_prep_mins,
    v_calc_prep_mins,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_ist_date,
    v_seq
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

    v_addons_snapshot := '[]'::jsonb;
    v_addon_total := 0;
    IF array_length(v_addon_ids, 1) IS NOT NULL THEN
      FOR v_addon IN SELECT * FROM jsonb_array_elements(COALESCE(v_product.addons, '[]'::jsonb))
      LOOP
        IF (v_addon->>'id') = ANY(v_addon_ids) THEN
          v_addons_snapshot := v_addons_snapshot || jsonb_build_array(v_addon);
          v_addon_total := v_addon_total + COALESCE((v_addon->>'price')::NUMERIC, 0);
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
      unit_final_price,
      prep_time_snapshot_mins,
      quantity,
      addons_snapshot,
      line_total
    )
    VALUES (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.price,
      v_unit_final,
      v_product.prep_time_mins,
      v_qty,
      v_addons_snapshot,
      v_line_total
    );
  END LOOP;

  INSERT INTO public.payments (order_id, restaurant_id, customer_id, method, status, amount)
  VALUES (v_order_id, v_restaurant_id, p_customer_id, p_payment_preference, 'PENDING', v_total);

  INSERT INTO public.admin_notifications (
    order_id,
    restaurant_id,
    order_code,
    customer_name,
    total_amount,
    notification_type,
    title,
    message,
    is_read
  )
  VALUES (
    v_order_id,
    v_restaurant_id,
    v_order_code,
    trim(p_customer_name),
    v_total,
    'NEW_ORDER',
    format('New Order (%s)', v_restaurant.name),
    format('%s (%s) placed %s for ₹%s', trim(p_customer_name), trim(p_customer_mobile), v_order_code, to_char(v_total, 'FM999990.00')),
    FALSE
  )
  ON CONFLICT (order_id, notification_type) DO UPDATE
    SET restaurant_id = EXCLUDED.restaurant_id,
        title = EXCLUDED.title,
        message = EXCLUDED.message;

  RETURN jsonb_build_object(
    'id', v_created_order.id,
    'order_code', v_created_order.order_code,
    'restaurant_id', v_created_order.restaurant_id,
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
    'calculated_prep_minutes', v_created_order.calculated_prep_minutes,
    'estimated_prep_min_minutes', v_created_order.estimated_prep_min_minutes,
    'estimated_prep_max_minutes', v_created_order.estimated_prep_max_minutes,
    'ist_order_date', v_created_order.ist_order_date,
    'daily_sequence', v_created_order.daily_sequence,
    'created_at', v_created_order.created_at,
    'deduplicated', FALSE
  );
END;
$$;

COMMIT;
