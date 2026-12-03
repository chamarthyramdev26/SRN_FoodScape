-- SRN FOODSCAPE: Upgrade Order ID format to SRN-[TOTAL AMOUNT]-[DD]-[ORDER SEQUENCE]
-- Preserves all historical orders and their original Order IDs.

-- 1. Scope order_code uniqueness to (ist_order_date, order_code) so omitting month/year
--    never causes collisions across different months or years.
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_code_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_ist_date_order_code_unique
  ON public.orders (ist_order_date, order_code);

CREATE INDEX IF NOT EXISTS idx_orders_order_code_lookup
  ON public.orders (order_code, created_at DESC);

-- 2. Update create_order_atomic to generate SRN-[TOTAL]-[DD]-[SEQ]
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
  v_amount_str TEXT;
  v_day_str TEXT;
  v_seq_str TEXT;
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

  -- 1. Validate items and compute server-authoritative subtotal FIRST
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

  v_calc_prep_mins := LEAST(120, GREATEST(1, v_calc_prep_mins));

  -- 2. Apply offer code if provided and compute final total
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

  -- 3. Atomically allocate daily sequence for Asia/Kolkata date (resets to 001 at 12:00 AM IST)
  v_ist_date := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;

  INSERT INTO public.daily_order_counters (order_date, last_seq, reset_generation, updated_at)
  VALUES (v_ist_date, 1, 0, NOW())
  ON CONFLICT (order_date)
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

  -- 4. Insert order with full ist_order_date and daily_sequence stored separately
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
    calculated_prep_minutes,
    estimated_prep_min_minutes,
    estimated_prep_max_minutes,
    idempotency_key,
    ist_order_date,
    daily_sequence
  )
  VALUES (
    v_order_code,
    p_customer_id,
    trim(p_customer_name),
    trim(p_customer_mobile),
    'VIT-AP Main Gate',
    p_payment_preference,
    'PENDING',
    'PENDING',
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
      unit_price_snapshot,
      prep_time_snapshot_mins,
      quantity,
      addons_snapshot,
      line_total
    )
    VALUES (
      v_order_id,
      v_product.id,
      v_product.name,
      v_unit_final,
      v_product.prep_time_mins,
      v_qty,
      v_addons_snapshot,
      v_line_total
    );
  END LOOP;

  INSERT INTO public.payments (order_id, payment_method, payment_status, amount)
  VALUES (v_order_id, p_payment_preference, 'PENDING', v_total);

  INSERT INTO public.admin_notifications (order_id, order_code, title, message, total_amount)
  VALUES (
    v_order_id,
    v_order_code,
    'New Order Received',
    format('%s (%s) placed %s for ₹%s', trim(p_customer_name), trim(p_customer_mobile), v_order_code, to_char(v_total, 'FM999990.00')),
    v_total
  );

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
