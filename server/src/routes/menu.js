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
    restaurantId: product.restaurant_id || null,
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

  router.get('/', async (req, res) => {
    try {
      const restaurantId = req.query.restaurantId ? String(req.query.restaurantId) : null;

      let catQuery = supabaseAdmin
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      let prodQuery = supabaseAdmin
        .from('products')
        .select('*')
        .eq('is_available', true)
        .eq('is_archived', false)
        .order('is_featured', { ascending: false });

      if (restaurantId) {
        catQuery = catQuery.eq('restaurant_id', restaurantId);
        prodQuery = prodQuery.eq('restaurant_id', restaurantId);
      }

      const [{ data: categories, error: catErr }, { data: products, error: prodErr }] =
        await Promise.all([catQuery, prodQuery]);

      if (catErr || prodErr) {
        return res.status(500).json({ error: 'Failed to load menu from Supabase' });
      }

      let storageMap = {};
      if ((categories || []).some((c) => c.image_path === undefined)) {
        try {
          const { data: files } = await supabaseAdmin.storage
            .from('product-images')
            .list('categories', { limit: 200 });
          for (const f of files || []) {
            const match = f.name?.match(/^([0-9a-f-]{36})-/i);
            if (match) {
              const path = `categories/${f.name}`;
              if (!storageMap[match[1]] || path > storageMap[match[1]]) {
                storageMap[match[1]] = path;
              }
            }
          }
        } catch {
          storageMap = {};
        }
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
        ...(categories || []).map((c) => {
          const imagePath = c.image_path !== undefined ? c.image_path : storageMap[c.id] || null;
          const imageUrl = imagePath
            ? supabaseAdmin.storage.from('product-images').getPublicUrl(imagePath)?.data?.publicUrl || null
            : null;
          return {
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description,
            sort_order: c.sort_order,
            imageUrl,
          };
        }),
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
