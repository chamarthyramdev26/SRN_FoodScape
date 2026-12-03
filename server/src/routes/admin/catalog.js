import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  recordAuditLog,
  requireAdminAuth,
} from '../../middleware/adminAuth.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 }, // 3 MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, and WEBP images are allowed'));
      return;
    }
    cb(null, true);
  },
});

const addonSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.number().min(0),
});

const productSchema = z.object({
  name: z.string().trim().min(2),
  sku: z.string().trim().optional().nullable(),
  categoryId: z.string().uuid(),
  restaurantId: z.string().uuid().optional().nullable(),
  shortDescription: z.string().trim().min(4),
  description: z.string().trim().min(4),
  price: z.number().min(0),
  prepTimeMins: z.number().int().min(1).max(120).default(10),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  badge: z.string().trim().optional().nullable(),
  spiceLevel: z.string().trim().optional().default('None'),
  calories: z.string().trim().optional().nullable(),
  tags: z.array(z.string()).optional().default([]),
  addons: z.array(addonSchema).optional().default([]),
});

const categorySchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().min(2).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().optional().default(''),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  restaurantId: z.string().uuid().optional().nullable(),
});

const restaurantSchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().min(2).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().optional().default(''),
  isActive: z.boolean().default(true),
});

export function createAdminCatalogRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);
  // Every authenticated Admin has full access to all catalog modules
  const managerOrOwner = (_req, _res, next) => next();

  // --- PRODUCTS CRUD ---
  router.get('/products', auth, async (req, res) => {
    const includeArchived = req.query.includeArchived === 'true';
    let query = supabaseAdmin
      .from('products')
      .select('*, categories(id, name, slug), restaurants(id, name, slug)')
      .order('created_at', { ascending: false });

    if (!includeArchived) {
      query = query.eq('is_archived', false);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load products' });

    const products = (data || []).map((p) => {
      let imageUrl = null;
      if (p.image_path) {
        imageUrl =
          supabaseAdmin.storage.from('product-images').getPublicUrl(p.image_path)
            ?.data?.publicUrl || null;
      }
      return { ...p, imageUrl };
    });

    return res.json({ products });
  });

  router.post('/products', auth, managerOrOwner, async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product payload',
      });
    }

    const p = parsed.data;
    let restaurantId = p.restaurantId;
    if (!restaurantId) {
      const { data: defRest } = await supabaseAdmin
        .from('restaurants')
        .select('id')
        .eq('is_default', true)
        .maybeSingle();
      restaurantId = defRest?.id || null;
    }

    const { data, error } = await supabaseAdmin
      .from('products')
      .insert({
        name: p.name,
        sku: p.sku || `srn-${Date.now()}`,
        category_id: p.categoryId,
        restaurant_id: restaurantId,
        short_description: p.shortDescription,
        description: p.description,
        price: p.price,
        prep_time_mins: p.prepTimeMins,
        is_veg: p.isVeg,
        is_available: p.isAvailable,
        is_featured: p.isFeatured,
        badge: p.badge || null,
        spice_level: p.spiceLevel,
        calories: p.calories || null,
        tags: p.tags,
        addons: p.addons,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create product' });
    }

    await recordAuditLog(supabaseAdmin, req.admin, 'PRODUCT_CREATED', 'products', data.id, {
      name: data.name,
      price: data.price,
    });

    return res.status(201).json({ product: data });
  });

  router.patch('/products/:id', auth, managerOrOwner, async (req, res) => {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product update',
      });
    }

    const p = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (p.name !== undefined) updates.name = p.name;
    if (p.categoryId !== undefined) updates.category_id = p.categoryId;
    if (p.restaurantId !== undefined) updates.restaurant_id = p.restaurantId;
    if (p.shortDescription !== undefined) updates.short_description = p.shortDescription;
    if (p.description !== undefined) updates.description = p.description;
    if (p.price !== undefined) updates.price = p.price;
    if (p.prepTimeMins !== undefined) updates.prep_time_mins = p.prepTimeMins;
    if (p.isVeg !== undefined) updates.is_veg = p.isVeg;
    if (p.isAvailable !== undefined) updates.is_available = p.isAvailable;
    if (p.isFeatured !== undefined) updates.is_featured = p.isFeatured;
    if (p.badge !== undefined) updates.badge = p.badge;
    if (p.spiceLevel !== undefined) updates.spice_level = p.spiceLevel;
    if (p.calories !== undefined) updates.calories = p.calories;
    if (p.tags !== undefined) updates.tags = p.tags;
    if (p.addons !== undefined) updates.addons = p.addons;

    const { data, error } = await supabaseAdmin
      .from('products')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to update product' });
    }

    await recordAuditLog(supabaseAdmin, req.admin, 'PRODUCT_UPDATED', 'products', data.id, {
      name: data.name,
      price: data.price,
    });

    return res.json({ product: data });
  });

  router.patch('/products/:id/availability', auth, async (req, res) => {
    const isAvailable = Boolean(req.body?.isAvailable);
    const { data, error } = await supabaseAdmin
      .from('products')
      .update({ is_available: isAvailable, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('id, name, is_available')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: 'Failed to toggle availability' });
    }

    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'PRODUCT_AVAILABILITY_TOGGLED',
      'products',
      data.id,
      { isAvailable }
    );
    return res.json({ product: data });
  });

  router.delete('/products/:id', auth, managerOrOwner, async (req, res) => {
    // Archive safely if referenced by historical order_items
    const { count } = await supabaseAdmin
      .from('order_items')
      .select('*', { count: 'exact', head: true })
      .eq('product_id', req.params.id);

    if ((count || 0) > 0) {
      const { data, error } = await supabaseAdmin
        .from('products')
        .update({
          is_archived: true,
          is_available: false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', req.params.id)
        .select('id, name, is_archived')
        .single();

      if (error) return res.status(400).json({ error: 'Failed to archive product' });
      await recordAuditLog(supabaseAdmin, req.admin, 'PRODUCT_ARCHIVED', 'products', data.id);
      return res.json({ archived: true, product: data });
    }

    const { error } = await supabaseAdmin
      .from('products')
      .delete()
      .eq('id', req.params.id);

    if (error) return res.status(400).json({ error: 'Failed to delete product' });
    await recordAuditLog(supabaseAdmin, req.admin, 'PRODUCT_DELETED', 'products', req.params.id);
    return res.json({ deleted: true });
  });

  router.post(
    '/products/:id/image',
    auth,
    managerOrOwner,
    upload.single('image'),
    async (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ error: 'Image file is required' });
        }
        const ext = req.file.mimetype.split('/')[1] || 'png';
        const filePath = `products/${req.params.id}-${Date.now()}.${ext}`;

        const { error: uploadErr } = await supabaseAdmin.storage
          .from('product-images')
          .upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: true,
          });

        if (uploadErr) {
          return res.status(500).json({ error: uploadErr.message || 'Storage upload failed' });
        }

        const { data: updated, error: dbErr } = await supabaseAdmin
          .from('products')
          .update({ image_path: filePath, updated_at: new Date().toISOString() })
          .eq('id', req.params.id)
          .select('id, image_path')
          .single();

        if (dbErr) return res.status(500).json({ error: 'Failed to save image path' });

        const publicUrl =
          supabaseAdmin.storage.from('product-images').getPublicUrl(filePath)?.data
            ?.publicUrl || null;

        await recordAuditLog(
          supabaseAdmin,
          req.admin,
          'PRODUCT_IMAGE_UPLOADED',
          'products',
          req.params.id,
          { filePath }
        );

        return res.json({ imagePath: updated.image_path, imageUrl: publicUrl });
      } catch (err) {
        return res.status(500).json({ error: err.message || 'Image upload failed' });
      }
    }
  );

  // --- CATEGORIES CRUD ---
  async function getCategoryStorageMap() {
    try {
      const { data: files } = await supabaseAdmin.storage
        .from('product-images')
        .list('categories', { limit: 200 });
      const map = {};
      for (const f of files || []) {
        // Filenames are formatted as <uuid>-<timestamp>.<ext>
        const match = f.name?.match(/^([0-9a-f-]{36})-/i);
        if (match) {
          const catId = match[1];
          const path = `categories/${f.name}`;
          if (!map[catId] || path > map[catId]) map[catId] = path;
        }
      }
      return map;
    } catch {
      return {};
    }
  }

  async function removeCategoryStorageFiles(categoryId) {
    try {
      const { data: files } = await supabaseAdmin.storage
        .from('product-images')
        .list('categories', { limit: 200 });
      const toRemove = (files || [])
        .filter((f) => f.name?.startsWith(`${categoryId}-`))
        .map((f) => `categories/${f.name}`);
      if (toRemove.length > 0) {
        await supabaseAdmin.storage.from('product-images').remove(toRemove);
      }
    } catch {
      // Non-fatal storage cleanup
    }
  }

  router.get('/categories', auth, async (_req, res) => {
    const [{ data: categories, error }, { data: products }, storageMap] = await Promise.all([
      supabaseAdmin
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true }),
      supabaseAdmin
        .from('products')
        .select('id, category_id')
        .eq('is_archived', false),
      getCategoryStorageMap(),
    ]);

    if (error) return res.status(500).json({ error: 'Failed to load categories' });

    const counts = {};
    for (const p of products || []) {
      counts[p.category_id] = (counts[p.category_id] || 0) + 1;
    }

    return res.json({
      categories: (categories || []).map((c) => {
        const imagePath = c.image_path !== undefined ? c.image_path : storageMap[c.id] || null;
        const imageUrl = imagePath
          ? supabaseAdmin.storage.from('product-images').getPublicUrl(imagePath)?.data?.publicUrl || null
          : null;
        return {
          ...c,
          imagePath,
          imageUrl,
          productCount: counts[c.id] || 0,
        };
      }),
    });
  });

  router.post(
    '/categories/:id/image',
    auth,
    managerOrOwner,
    upload.single('image'),
    async (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ error: 'Image file is required' });
        }
        await removeCategoryStorageFiles(req.params.id);

        const ext = req.file.mimetype.split('/')[1] || 'png';
        const filePath = `categories/${req.params.id}-${Date.now()}.${ext}`;

        const { error: uploadErr } = await supabaseAdmin.storage
          .from('product-images')
          .upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: true,
          });

        if (uploadErr) {
          return res.status(500).json({ error: uploadErr.message || 'Storage upload failed' });
        }

        const { error: dbErr } = await supabaseAdmin
          .from('categories')
          .update({ image_path: filePath, updated_at: new Date().toISOString() })
          .eq('id', req.params.id);

        if (dbErr && dbErr.code !== 'PGRST204' && dbErr.code !== '42703') {
          return res.status(500).json({ error: 'Failed to save category image path' });
        }

        const publicUrl =
          supabaseAdmin.storage.from('product-images').getPublicUrl(filePath)?.data
            ?.publicUrl || null;

        await recordAuditLog(
          supabaseAdmin,
          req.admin,
          'CATEGORY_IMAGE_UPLOADED',
          'categories',
          req.params.id,
          { filePath }
        );

        return res.json({ imagePath: filePath, imageUrl: publicUrl });
      } catch (err) {
        return res.status(500).json({ error: err.message || 'Category image upload failed' });
      }
    }
  );

  router.delete(
    '/categories/:id/image',
    auth,
    managerOrOwner,
    async (req, res) => {
      try {
        await removeCategoryStorageFiles(req.params.id);

        const { error: dbErr } = await supabaseAdmin
          .from('categories')
          .update({ image_path: null, updated_at: new Date().toISOString() })
          .eq('id', req.params.id);

        if (dbErr && dbErr.code !== 'PGRST204' && dbErr.code !== '42703') {
          return res.status(500).json({ error: 'Failed to remove category image path' });
        }

        await recordAuditLog(
          supabaseAdmin,
          req.admin,
          'CATEGORY_IMAGE_REMOVED',
          'categories',
          req.params.id
        );

        return res.json({ removed: true });
      } catch (err) {
        return res.status(500).json({ error: err.message || 'Category image removal failed' });
      }
    }
  );

  router.post('/categories', auth, managerOrOwner, async (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid category payload',
      });
    }
    const c = parsed.data;
    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert({
        name: c.name,
        slug: c.slug.toLowerCase(),
        description: c.description,
        sort_order: c.sortOrder,
        is_active: c.isActive,
        restaurant_id: c.restaurantId || null,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create category' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'CATEGORY_CREATED', 'categories', data.id);
    return res.status(201).json({ category: data });
  });

  router.patch('/categories/reorder', auth, managerOrOwner, async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    for (const item of items) {
      if (item?.id && Number.isInteger(item.sortOrder)) {
        await supabaseAdmin
          .from('categories')
          .update({ sort_order: item.sortOrder, updated_at: new Date().toISOString() })
          .eq('id', item.id);
      }
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'CATEGORIES_REORDERED', 'categories', null);
    return res.json({ ok: true });
  });

  router.patch('/categories/:id', auth, managerOrOwner, async (req, res) => {
    const parsed = categorySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid category update' });
    }
    const c = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (c.name !== undefined) updates.name = c.name;
    if (c.slug !== undefined) updates.slug = c.slug.toLowerCase();
    if (c.description !== undefined) updates.description = c.description;
    if (c.sortOrder !== undefined) updates.sort_order = c.sortOrder;
    if (c.isActive !== undefined) updates.is_active = c.isActive;

    const { data, error } = await supabaseAdmin
      .from('categories')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to update category' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'CATEGORY_UPDATED', 'categories', data.id);
    return res.json({ category: data });
  });

  router.delete('/categories/:id', auth, managerOrOwner, async (req, res) => {
    const reassignToCategoryId = req.body?.reassignToCategoryId || req.query.reassignTo;
    const { count } = await supabaseAdmin
      .from('products')
      .select('*', { count: 'exact', head: true })
      .eq('category_id', req.params.id)
      .eq('is_archived', false);

    if ((count || 0) > 0) {
      if (!reassignToCategoryId || reassignToCategoryId === req.params.id) {
        return res.status(400).json({
          error:
            'Category still contains active products. Reassign those products before deleting.',
        });
      }
      await supabaseAdmin
        .from('products')
        .update({ category_id: reassignToCategoryId, updated_at: new Date().toISOString() })
        .eq('category_id', req.params.id);
    }

    const { error } = await supabaseAdmin
      .from('categories')
      .delete()
      .eq('id', req.params.id);

    if (error) {
      return res.status(400).json({ error: error.message || 'Failed to delete category' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'CATEGORY_DELETED', 'categories', req.params.id);
    return res.json({ deleted: true });
  });

  // --- FUTURE MULTI-RESTAURANT MANAGEMENT (Admin Portal Only) ---
  router.get('/restaurants', auth, async (_req, res) => {
    const [{ data: restaurants, error }, { data: products }] = await Promise.all([
      supabaseAdmin.from('restaurants').select('*').order('created_at', { ascending: true }),
      supabaseAdmin.from('products').select('id, restaurant_id').eq('is_archived', false),
    ]);
    if (error) return res.status(500).json({ error: 'Failed to load restaurants' });

    const counts = {};
    for (const p of products || []) {
      if (p.restaurant_id) counts[p.restaurant_id] = (counts[p.restaurant_id] || 0) + 1;
    }

    return res.json({
      restaurants: (restaurants || []).map((r) => ({
        ...r,
        productCount: counts[r.id] || 0,
      })),
    });
  });

  router.post('/restaurants', auth, async (req, res) => {
    const parsed = restaurantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid restaurant payload' });
    }
    const r = parsed.data;
    const { data, error } = await supabaseAdmin
      .from('restaurants')
      .insert({
        name: r.name,
        slug: r.slug.toLowerCase(),
        description: r.description,
        is_active: r.isActive,
        is_default: false,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create restaurant' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'RESTAURANT_CREATED', 'restaurants', data.id);
    return res.status(201).json({ restaurant: data });
  });

  router.patch('/restaurants/:id', auth, async (req, res) => {
    const parsed = restaurantSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid restaurant update' });
    }
    const r = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (r.name !== undefined) updates.name = r.name;
    if (r.slug !== undefined) updates.slug = r.slug.toLowerCase();
    if (r.description !== undefined) updates.description = r.description;
    if (r.isActive !== undefined) updates.is_active = r.isActive;

    const { data, error } = await supabaseAdmin
      .from('restaurants')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to update restaurant' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'RESTAURANT_UPDATED', 'restaurants', data.id);
    return res.json({ restaurant: data });
  });

  router.post(
    '/restaurants/move-products',
    auth,
    async (req, res) => {
      const schema = z.object({
        productIds: z.array(z.string().uuid()).min(1),
        targetRestaurantId: z.string().uuid(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Select products and target restaurant' });
      }

      const { productIds, targetRestaurantId } = parsed.data;
      const { error } = await supabaseAdmin
        .from('products')
        .update({
          restaurant_id: targetRestaurantId,
          updated_at: new Date().toISOString(),
        })
        .in('id', productIds);

      if (error) {
        return res.status(400).json({ error: 'Failed to move products' });
      }

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'PRODUCTS_MOVED_RESTAURANT',
        'restaurants',
        targetRestaurantId,
        { productCount: productIds.length, productIds }
      );
      return res.json({ movedCount: productIds.length });
    }
  );

  return router;
}
