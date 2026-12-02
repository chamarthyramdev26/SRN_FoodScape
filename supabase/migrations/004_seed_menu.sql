-- SRN FOODSCAPE Phase 2: Seed Categories & Products

INSERT INTO public.categories (name, slug, description, sort_order, is_active)
VALUES
  ('Snacks', 'snacks', 'Crispy, spicy & satisfying bites', 1, TRUE),
  ('Refresh', 'refresh', 'Chilled coolers, shakes & brews', 2, TRUE),
  ('Nibbles', 'nibbles', 'Quick munchies between classes', 3, TRUE),
  ('Value Combos', 'combos', 'Paired snacks + bold drinks', 4, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active;

WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.products (
  sku, category_id, name, short_description, description, price, prep_time_mins,
  is_veg, is_available, is_featured, badge, spice_level, calories, palette, tags, addons, rating, review_count
)
VALUES
  (
    'srn-01',
    (SELECT id FROM cat WHERE slug = 'snacks'),
    'Peri-Peri Crunch Fries',
    'Double-fried golden fries tossed in house-blended peri-peri dust with garlic aioli.',
    'Cut fresh and double-fried for maximum crunch, our signature Peri-Peri Crunch Fries are dusted with smoky paprika, bird’s eye chilli, and roasted garlic seasoning. Served piping hot with a creamy house garlic dip.',
    99, 10, TRUE, TRUE, TRUE, 'Bestseller', 'Medium-Hot', '380 kcal',
    '{"bg":"#D71920","accent":"#E9B84C","icon":"flame"}'::jsonb,
    ARRAY['Crispy','Spicy','Campus Favorite'],
    '[{"id":"add-cheese","name":"Melted Cheddar Drizzle","price":30},{"id":"add-dip","name":"Extra Garlic Aioli","price":20}]'::jsonb,
    4.8, 142
  ),
  (
    'srn-02',
    (SELECT id FROM cat WHERE slug = 'snacks'),
    'Smoked Chicken Tikka Wrap',
    'Char-grilled chicken tikka, crunchy slaw, and mint-coriander crema in a toasted tortilla.',
    'Tender chicken pieces marinated in yogurt, Kashmiri chilli, and roasted cumin, grilled to a smoky finish and wrapped in a warm flaky tortilla with pickled onions, crisp lettuce, and cool mint crema.',
    159, 14, FALSE, TRUE, TRUE, 'Chef Special', 'Medium', '490 kcal',
    '{"bg":"#171717","accent":"#D71920","icon":"utensils"}'::jsonb,
    ARRAY['High Protein','Grilled','Filling'],
    '[{"id":"add-jalapeno","name":"Pickled Jalapeños","price":20},{"id":"add-double-meat","name":"Extra Chicken Tikka","price":50}]'::jsonb,
    4.9, 198
  ),
  (
    'srn-03',
    (SELECT id FROM cat WHERE slug = 'refresh'),
    'Blood Orange & Mint Fizz',
    'Sparkling blood orange reduction muddled with fresh garden mint and cracked ice.',
    'A zesty, ultra-chilled refresher crafted with tangy blood orange syrup, freshly squeezed lime, bruised mint leaves, and sparkling soda over crystal ice.',
    89, 5, TRUE, TRUE, TRUE, 'Bold Refreshment', 'None', '120 kcal',
    '{"bg":"#D71920","accent":"#F7F0E5","icon":"cup"}'::jsonb,
    ARRAY['Chilled','Zero Caffeine','Sparkling'],
    '[{"id":"add-basil-seeds","name":"Sweet Basil Seeds (Sabja)","price":15}]'::jsonb,
    4.7, 114
  ),
  (
    'srn-04',
    (SELECT id FROM cat WHERE slug = 'refresh'),
    'Classic Cold Brew Tonic',
    '18-hour steeped Arabica cold brew layered over chilled citrus tonic water.',
    'Smooth, chocolatey 18-hour cold-steed Chikmagalur Arabica poured gently over crisp tonic water and finished with a twist of Valencia orange peel.',
    119, 5, TRUE, TRUE, TRUE, 'Energy Boost', 'None', '65 kcal',
    '{"bg":"#171717","accent":"#E9B84C","icon":"coffee"}'::jsonb,
    ARRAY['Coffee','Low Calorie','Refreshing'],
    '[{"id":"add-espresso","name":"Extra Espresso Shot","price":35}]'::jsonb,
    4.8, 87
  ),
  (
    'srn-05',
    (SELECT id FROM cat WHERE slug = 'nibbles'),
    'Crispy Paneer Popcorn',
    'Bite-sized spiced malai paneer cubes in a golden panko crust with tangy dip.',
    'Soft cubes of fresh malai paneer marinated in herb butter and coated in seasoned panko breadcrumbs, fried crisp and served with sweet-chilli mustard dip.',
    129, 10, TRUE, TRUE, FALSE, 'Crunchy Bite', 'Mild', '340 kcal',
    '{"bg":"#E9B84C","accent":"#171717","icon":"sparkles"}'::jsonb,
    ARRAY['Veg','Shareable','Crispy'],
    '[{"id":"add-peri-dust","name":"Peri-Peri Seasoning","price":15}]'::jsonb,
    4.6, 95
  ),
  (
    'srn-06',
    (SELECT id FROM cat WHERE slug = 'nibbles'),
    'Loaded Nachos Supreme',
    'Stone-ground corn tortilla chips topped with warm queso, salsa fresca & jalapeños.',
    'Crunchy stone-ground corn chips layered with house-made cheddar queso, chunky tomato-cilantro salsa, black olives, and pickled jalapeños.',
    139, 8, TRUE, TRUE, FALSE, 'Group Pick', 'Mild', '420 kcal',
    '{"bg":"#E9B84C","accent":"#D71920","icon":"layers"}'::jsonb,
    ARRAY['Cheesy','Shareable','Quick'],
    '[{"id":"add-guac","name":"Herb Avocado Mash","price":40}]'::jsonb,
    4.7, 108
  ),
  (
    'srn-07',
    (SELECT id FROM cat WHERE slug = 'combos'),
    'SRN Gate-Side Combo',
    'Peri-Peri Crunch Fries paired with a chilled Blood Orange & Mint Fizz.',
    'Our most-ordered campus combo: a full portion of Peri-Peri Crunch Fries with garlic aioli plus an ice-cold Blood Orange & Mint Fizz — ready together at VIT-AP Main Gate.',
    179, 12, TRUE, TRUE, TRUE, 'Best Value', 'Medium', '510 kcal',
    '{"bg":"#D71920","accent":"#E9B84C","icon":"package"}'::jsonb,
    ARRAY['Combo','Save ₹9','Fast Pickup'],
    '[{"id":"add-cheese-combo","name":"Upgrade to Cheesy Fries","price":30}]'::jsonb,
    4.9, 164
  ),
  (
    'srn-08',
    (SELECT id FROM cat WHERE slug = 'refresh'),
    'Salted Caramel Thick Shake',
    'Velvety vanilla bean ice cream spun with house-burnt salted caramel.',
    'Rich artisanal vanilla gelato blended thick with slow-simmered sea-salt caramel and topped with crisp caramelised biscuit crumbs.',
    129, 6, TRUE, TRUE, FALSE, 'Sweet Chill', 'None', '360 kcal',
    '{"bg":"#171717","accent":"#E9B84C","icon":"cup"}'::jsonb,
    ARRAY['Dessert Drink','Thick','Sweet'],
    '[{"id":"add-whip","name":"Choco Chips Topping","price":20}]'::jsonb,
    4.8, 79
  )
ON CONFLICT (sku) DO UPDATE SET
  name = EXCLUDED.name,
  price = EXCLUDED.price,
  is_available = EXCLUDED.is_available,
  addons = EXCLUDED.addons;
