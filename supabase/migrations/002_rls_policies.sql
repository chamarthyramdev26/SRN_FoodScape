-- SRN FOODSCAPE Phase 2: Row Level Security (RLS) & Storage Policies

-- Enable RLS on every table
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_mpin ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_order_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Helper function: resolve current authenticated Supabase user's customer_id
CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.customers WHERE supabase_auth_uid = auth.uid() LIMIT 1;
$$;

-- Categories & Products: Public read-only for active menu browsing
DROP POLICY IF EXISTS "Public read active categories" ON public.categories;
CREATE POLICY "Public read active categories"
  ON public.categories FOR SELECT
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products"
  ON public.products FOR SELECT
  USING (TRUE);

-- Customers: Only view/update own profile
DROP POLICY IF EXISTS "Customers read own record" ON public.customers;
CREATE POLICY "Customers read own record"
  ON public.customers FOR SELECT
  USING (supabase_auth_uid = auth.uid());

DROP POLICY IF EXISTS "Customers update own record" ON public.customers;
CREATE POLICY "Customers update own record"
  ON public.customers FOR UPDATE
  USING (supabase_auth_uid = auth.uid())
  WITH CHECK (supabase_auth_uid = auth.uid());

-- Carts & Cart Items: Customer isolated
DROP POLICY IF EXISTS "Customers manage own cart" ON public.carts;
CREATE POLICY "Customers manage own cart"
  ON public.carts FOR ALL
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers manage own cart items" ON public.cart_items;
CREATE POLICY "Customers manage own cart items"
  ON public.cart_items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND c.customer_id = public.current_customer_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_items.cart_id
        AND c.customer_id = public.current_customer_id()
    )
  );

-- Orders, Order Items, Payments: Strictly isolated to owning customer
DROP POLICY IF EXISTS "Customers read own orders" ON public.orders;
CREATE POLICY "Customers read own orders"
  ON public.orders FOR SELECT
  USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers read own order items" ON public.order_items;
CREATE POLICY "Customers read own order items"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.customer_id = public.current_customer_id()
    )
  );

DROP POLICY IF EXISTS "Customers read own payments" ON public.payments;
CREATE POLICY "Customers read own payments"
  ON public.payments FOR SELECT
  USING (customer_id = public.current_customer_id());

-- Feedback: Customers can read public non-skipped reviews (privacy-masked display_name)
-- and insert/read their own feedback
DROP POLICY IF EXISTS "Public read non-skipped feedback" ON public.feedback;
CREATE POLICY "Public read non-skipped feedback"
  ON public.feedback FOR SELECT
  USING (is_skipped = FALSE OR customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers insert own feedback" ON public.feedback;
CREATE POLICY "Customers insert own feedback"
  ON public.feedback FOR INSERT
  WITH CHECK (customer_id = public.current_customer_id());

-- Sensitive tables: auth_accounts, customer_mpin, daily_order_counters, admin_users
-- Intentionally have NO anon/authenticated RLS policies so only backend service_role can access them.

-- Supabase Storage: product-images bucket (public read, server/admin write)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
CREATE POLICY "Public read product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');
