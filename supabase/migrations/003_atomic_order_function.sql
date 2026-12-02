-- SRN FOODSCAPE Phase 2: Atomic Order Creation & Midnight IST Daily Counter
-- Guarantees:
-- 1. Unique daily order ID (SRN-YYYYMMDD-0001) resetting at midnight IST without deleting history
-- 2. Atomic counter increment via UPSERT
-- 3. Server-side price lookup & snapshot (prevents client price manipulation)
-- 4. Idempotency key check (prevents duplicate submissions)
-- 5. Single database transaction for order, order_items, payment, and cart clearing

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_customer_id UUID,
  p_customer_name TEXT,
  p_customer_mobile TEXT,
  p_payment_preference TEXT,
  p_items JSONB,
  p_idempotency_key TEXT DEFAULT NULL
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
  v_order_code TEXT;
  v_order_id UUID;
  v_subtotal NUMERIC(10, 2) := 0;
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
  -- Validate basic inputs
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

  -- Idempotency check to prevent duplicate submissions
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
        'total_amount', v_existing_order.total_amount,
        'ist_order_date', v_existing_order.ist_order_date,
        'created_at', v_existing_order.created_at,
        'deduplicated', TRUE
      );
    END IF;
  END IF;

  -- Compute current IST date (resets at midnight Asia/Kolkata)
  v_ist_date := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;

  -- Atomic daily counter increment
  INSERT INTO public.daily_order_counters (order_date, last_seq, updated_at)
  VALUES (v_ist_date, 1, NOW())
  ON CONFLICT (order_date)
  DO UPDATE SET
    last_seq = public.daily_order_counters.last_seq + 1,
    updated_at = NOW()
  RETURNING last_seq INTO v_seq;

  v_order_code := 'SRN-' || to_char(v_ist_date, 'YYYYMMDD') || '-' || lpad(v_seq::TEXT, 4, '0');

  -- First pass: validate all items & compute server-side subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 0);
    IF v_qty <= 0 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Invalid item quantity: %', v_qty;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'productId')::UUID
      AND is_available = TRUE;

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

  -- Insert order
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
    v_subtotal,
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    v_ist_date
  )
  RETURNING * INTO v_created_order;

  v_order_id := v_created_order.id;

  -- Second pass: insert immutable order_items snapshots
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

  -- Insert payment record (PENDING on collection)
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
    v_subtotal
  );

  -- Clear customer's persistent cart if present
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
    'total_amount', v_created_order.total_amount,
    'ist_order_date', v_created_order.ist_order_date,
    'created_at', v_created_order.created_at,
    'deduplicated', FALSE
  );
END;
$$;
