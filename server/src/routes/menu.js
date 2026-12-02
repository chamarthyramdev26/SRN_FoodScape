import { Router } from 'express';

function formatProductRow(product, categorySlugMap, supabaseAdmin) {
  let imageUrl = null;
  if (product.image_path) {
    const { data } = supabaseAdmin.storage
      .from('product-images')
      .getPublicUrl(product.image_path);
    imageUrl = data?.publicUrl || null;
  }

  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: categorySlugMap[product.category_id] || 'snacks',
    price: Number(product.price),
    prepTime: product.prep_time_mins,
    rating: Number(product.rating || 4.8),
    reviewCount: Number(product.review_count || 0),
    isVeg: Boolean(product.is_veg),
    isAvailable: Boolean(product.is_available),
    isFeatured: Boolean(product.is_featured),
    badge: product.badge,
    spiceLevel: product.spice_level || 'None',
    calories: product.calories || '',
    shortDescription: product.short_description,
    description: product.description,
    imageUrl,
    palette: product.palette || { bg: '#D71920', accent: '#E9B84C', icon: 'utensils' },
    tags: product.tags || [],
    addons: Array.isArray(product.addons) ? product.addons : [],
  };
}

export function createMenuRouter({ supabaseAdmin }) {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const [{ data: categories, error: catErr }, { data: products, error: prodErr }] =
        await Promise.all([
          supabaseAdmin
            .from('categories')
            .select('id, name, slug, description, sort_order')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabaseAdmin
            .from('products')
            .select('*')
            .eq('is_available', true)
            .eq('is_archived', false)
            .order('is_featured', { ascending: false }),
        ]);

      if (catErr || prodErr) {
        return res.status(500).json({ error: 'Failed to load menu from Supabase' });
      }

      const categorySlugMap = {};
      for (const cat of categories || []) {
        categorySlugMap[cat.id] = cat.slug;
      }

      const formattedCategories = [
        {
          id: 'all',
          name: 'All Items',
          slug: 'all',
          description: 'Everything fresh from our kitchen',
        },
        ...(categories || []),
      ];

      const formattedProducts = (products || []).map((p) =>
        formatProductRow(p, categorySlugMap, supabaseAdmin)
      );

      return res.json({
        categories: formattedCategories,
        products: formattedProducts,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Menu fetch failed' });
    }
  });

  router.get('/:idOrSku', async (req, res) => {
    try {
      const { idOrSku } = req.params;
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          idOrSku
        );

      const { data: categories } = await supabaseAdmin
        .from('categories')
        .select('id, slug');
      const categorySlugMap = {};
      for (const cat of categories || []) {
        categorySlugMap[cat.id] = cat.slug;
      }

      const { data: product, error } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq(isUuid ? 'id' : 'sku', idOrSku)
        .maybeSingle();

      if (error || !product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      return res.json({
        product: formatProductRow(product, categorySlugMap, supabaseAdmin),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Product fetch failed' });
    }
  });

  return router;
}
