-- SRN FOODSCAPE Phase 4: Fast 10–15 Minute Order Preparation Timing

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS estimated_prep_min_minutes INTEGER NOT NULL DEFAULT 10 CHECK (estimated_prep_min_minutes > 0),
  ADD COLUMN IF NOT EXISTS estimated_prep_max_minutes INTEGER NOT NULL DEFAULT 15 CHECK (estimated_prep_max_minutes >= estimated_prep_min_minutes),
  ADD COLUMN IF NOT EXISTS preparation_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS actual_prep_seconds INTEGER CHECK (actual_prep_seconds IS NULL OR actual_prep_seconds >= 0),
  ADD COLUMN IF NOT EXISTS delay_notice TEXT,
  ADD COLUMN IF NOT EXISTS internal_delay_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_prep_status
  ON public.orders (order_status, preparation_started_at);
