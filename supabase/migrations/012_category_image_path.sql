-- SRN FOODSCAPE: Add image_path to categories for uploaded category photos

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS image_path TEXT;
