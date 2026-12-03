-- SRN FOODSCAPE: Seed Fresh Fruits category (inactive / Coming Soon until Owner activates)

INSERT INTO public.categories (name, slug, description, sort_order, is_active, restaurant_id)
VALUES (
  'Fresh Fruits',
  'fresh-fruits',
  'Apples, Bananas, Grapes, Papaya, Muskmelon, Watermelon, Guava & seasonal fruits',
  4,
  FALSE,
  (SELECT id FROM public.restaurants WHERE is_default = TRUE LIMIT 1)
)
ON CONFLICT (slug) DO NOTHING;
