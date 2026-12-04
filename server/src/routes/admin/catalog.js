import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  canAdminAccessRestaurant,
  recordAuditLog,
  requireAdminAuth,
  requireOwner,
  resolveAdminRestaurantScope,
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
  name: z.string().trim().min(2, 'Restaurant name is required'),
  slug: z.string().trim().min(2).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().trim().optional().default(''),
  contactNumber: z.string().trim().optional().nullable(),
  secondaryContactNumber: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().default('VIT-AP Main Gate'),
  openingTime: z.string().trim().optional().default('08:00'),
  closingTime: z.string().trim().optional().default('22:30'),
  workingDays: z.array(z.number().int().min(0).max(6)).optional().default([0, 1, 2, 3, 4, 5, 6]),
  manualOverride: z.enum(['AUTO', 'FORCE_OPEN', 'FORCE_CLOSED']).optional().default('AUTO'),
  closureReason: z.string().trim().optional().nullable(),
  holidayNote: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

export function createAdminCatalogRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);
  // Every authenticated Admin has full access to all catalog modules
  const managerOrOwner = (_req, _res, next) => next();

  // --- PRODUCTS CRUD ---
  router.get('/products', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    const includeArchived = req.query.includeArchived === 'true';
    let query = supabaseAdmin
      .from('products')
      .select('*, categories(id, name, slug), restaurants(id, name, slug)')
      .order('created_at', { ascending: false });

    if (!includeArchived) {
      query = query.eq('is_archived', false);
    }
    if (scope.mode === 'ONE') {
      query = query.eq('restaurant_id', scope.restaurantId);
    } else if (scope.mode === 'MANY') {
      if (scope.restaurantIds.length === 0) return res.json({ products: [] });
      query = query.in('restaurant_id', scope.restaurantIds);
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
      if (!req.admin.isOwner && req.admin.assignedRestaurantIds?.length > 0) {
        restaurantId = req.admin.assignedRestaurantIds[0];
      } else {
        const { data: defRest } = await supabaseAdmin
          .from('restaurants')
          .select('id')
          .eq('is_default', true)
          .maybeSingle();
        restaurantId = defRest?.id || null;
      }
    }

    if (!canAdminAccessRestaurant(req.admin, restaurantId)) {
      return res.status(403).json({ error: 'Forbidden: you are not assigned to this restaurant' });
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
    const { data: existingProd } = await supabaseAdmin
      .from('products')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingProd) return res.status(404).json({ error: 'Product not found' });
    if (!canAdminAccessRestaurant(req.admin, existingProd.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: product belongs to an unassigned restaurant' });
    }

    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product update',
      });
    }

    const p = parsed.data;
    if (p.restaurantId !== undefined && !canAdminAccessRestaurant(req.admin, p.restaurantId)) {
      return res.status(403).json({ error: 'Forbidden: cannot move product to an unassigned restaurant' });
    }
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
    const { data: existingProd } = await supabaseAdmin
      .from('products')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingProd) return res.status(404).json({ error: 'Product not found' });
    if (!canAdminAccessRestaurant(req.admin, existingProd.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: product belongs to an unassigned restaurant' });
    }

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

  router.get('/categories', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    let catQuery = supabaseAdmin
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    let prodQuery = supabaseAdmin
      .from('products')
      .select('id, category_id, restaurant_id')
      .eq('is_archived', false);

    if (scope.mode === 'ONE') {
      catQuery = catQuery.eq('restaurant_id', scope.restaurantId);
      prodQuery = prodQuery.eq('restaurant_id', scope.restaurantId);
    } else if (scope.mode === 'MANY') {
      if (scope.restaurantIds.length === 0) return res.json({ categories: [] });
      catQuery = catQuery.in('restaurant_id', scope.restaurantIds);
      prodQuery = prodQuery.in('restaurant_id', scope.restaurantIds);
    }

    const [{ data: categories, error }, { data: products }, storageMap] = await Promise.all([
      catQuery,
      prodQuery,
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
    let restaurantId = c.restaurantId;
    if (!restaurantId) {
      if (!req.admin.isOwner && req.admin.assignedRestaurantIds?.length > 0) {
        restaurantId = req.admin.assignedRestaurantIds[0];
      } else {
        const { data: defRest } = await supabaseAdmin
          .from('restaurants')
          .select('id')
          .eq('is_default', true)
          .maybeSingle();
        restaurantId = defRest?.id || null;
      }
    }
    if (!canAdminAccessRestaurant(req.admin, restaurantId)) {
      return res.status(403).json({ error: 'Forbidden: you are not assigned to this restaurant' });
    }

    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert({
        name: c.name,
        slug: c.slug.toLowerCase(),
        description: c.description,
        sort_order: c.sortOrder,
        is_active: c.isActive,
        restaurant_id: restaurantId,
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
    const { data: existingCat } = await supabaseAdmin
      .from('categories')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingCat) return res.status(404).json({ error: 'Category not found' });
    if (!canAdminAccessRestaurant(req.admin, existingCat.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: category belongs to an unassigned restaurant' });
    }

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
    const { data: existingCat } = await supabaseAdmin
      .from('categories')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingCat) return res.status(404).json({ error: 'Category not found' });
    if (!canAdminAccessRestaurant(req.admin, existingCat.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: category belongs to an unassigned restaurant' });
    }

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

  // --- MULTI-RESTAURANT MANAGEMENT ---
  router.get('/restaurants', auth, async (req, res) => {
    let restQuery = supabaseAdmin
      .from('restaurants')
      .select('*')
      .order('created_at', { ascending: true });

    if (!req.admin.isOwner) {
      const allowed = req.admin.assignedRestaurantIds || [];
      if (allowed.length === 0) return res.json({ restaurants: [] });
      restQuery = restQuery.in('id', allowed);
    }

    const [{ data: restaurants, error }, { data: products }] = await Promise.all([
      restQuery,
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
        logoUrl: r.logo_path
          ? supabaseAdmin.storage.from('product-images').getPublicUrl(r.logo_path)?.data?.publicUrl || null
          : null,
        productCount: counts[r.id] || 0,
      })),
    });
  });

  router.post('/restaurants', auth, requireOwner, async (req, res) => {
    const parsed = restaurantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid restaurant payload',
      });
    }
    const r = parsed.data;
    const finalSlug = (
      r.slug ||
      r.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') ||
      `restaurant-${Date.now()}`
    ).toLowerCase();
    const { data, error } = await supabaseAdmin
      .from('restaurants')
      .insert({
        name: r.name,
        slug: finalSlug,
        description: r.description,
        contact_number: r.contactNumber?.trim() || null,
        secondary_contact_number: r.secondaryContactNumber?.trim() || null,
        address: r.address || 'VIT-AP Main Gate',
        opening_time: r.openingTime || '08:00',
        closing_time: r.closingTime || '22:30',
        working_days: r.workingDays || [0, 1, 2, 3, 4, 5, 6],
        manual_override: r.manualOverride || 'AUTO',
        closure_reason: r.closureReason?.trim() || null,
        holiday_note: r.holidayNote?.trim() || null,
        is_active: r.isActive,
        is_default: false,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create restaurant' });
    }

    // Seed per-restaurant 7-day business hours & settings
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const workingSet = new Set(r.workingDays || [0, 1, 2, 3, 4, 5, 6]);
    const hourRows = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      restaurant_id: data.id,
      day_of_week: day,
      day_name: dayNames[day],
      open_time: r.openingTime || '08:00',
      close_time: r.closingTime || '22:30',
      is_open: workingSet.has(day),
    }));
    await supabaseAdmin.from('business_hours').insert(hourRows);

    await supabaseAdmin
      .from('business_settings')
      .upsert(
        {
          id: data.id,
          restaurant_id: data.id,
          manual_override: r.manualOverride || 'AUTO',
          closure_reason: r.closureReason?.trim() || null,
          contact_number: r.contactNumber?.trim() || '9000000000',
          secondary_contact_number: r.secondaryContactNumber?.trim() || null,
          is_demo_contact: (r.contactNumber?.trim() || '9000000000') === '9000000000',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    await recordAuditLog(supabaseAdmin, req.admin, 'RESTAURANT_CREATED', 'restaurants', data.id, {
      name: data.name,
    });
    return res.status(201).json({ restaurant: data });
  });

  router.patch('/restaurants/:id', auth, requireOwner, async (req, res) => {
    const parsed = restaurantSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid restaurant update',
      });
    }
    const r = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (r.name !== undefined) updates.name = r.name;
    if (r.slug !== undefined) updates.slug = r.slug.toLowerCase();
    if (r.description !== undefined) updates.description = r.description;
    if (r.contactNumber !== undefined) updates.contact_number = r.contactNumber?.trim() || null;
    if (r.secondaryContactNumber !== undefined) {
      updates.secondary_contact_number = r.secondaryContactNumber?.trim() || null;
    }
    if (r.address !== undefined) updates.address = r.address;
    if (r.openingTime !== undefined) updates.opening_time = r.openingTime;
    if (r.closingTime !== undefined) updates.closing_time = r.closingTime;
    if (r.workingDays !== undefined) updates.working_days = r.workingDays;
    if (r.manualOverride !== undefined) updates.manual_override = r.manualOverride;
    if (r.closureReason !== undefined) updates.closure_reason = r.closureReason?.trim() || null;
    if (r.holidayNote !== undefined) updates.holiday_note = r.holidayNote?.trim() || null;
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

    // Sync restaurant schedule & override to business_settings / business_hours
    if (
      r.manualOverride !== undefined ||
      r.closureReason !== undefined ||
      r.contactNumber !== undefined ||
      r.secondaryContactNumber !== undefined
    ) {
      const { data: existingSettings } = await supabaseAdmin
        .from('business_settings')
        .select('id')
        .eq('restaurant_id', data.id)
        .maybeSingle();

      const settingsPatch = {
        updated_at: new Date().toISOString(),
        ...(r.manualOverride !== undefined ? { manual_override: r.manualOverride } : {}),
        ...(r.closureReason !== undefined ? { closure_reason: r.closureReason?.trim() || null } : {}),
        ...(r.contactNumber !== undefined ? { contact_number: r.contactNumber?.trim() || '9000000000' } : {}),
        ...(r.secondaryContactNumber !== undefined
          ? { secondary_contact_number: r.secondaryContactNumber?.trim() || null }
          : {}),
      };

      if (existingSettings) {
        await supabaseAdmin
          .from('business_settings')
          .update(settingsPatch)
          .eq('id', existingSettings.id);
      } else {
        await supabaseAdmin
          .from('business_settings')
          .upsert({ id: data.id, restaurant_id: data.id, ...settingsPatch }, { onConflict: 'id' });
      }
    }

    if (r.openingTime !== undefined || r.closingTime !== undefined || r.workingDays !== undefined) {
      const workingSet = new Set(data.working_days || [0, 1, 2, 3, 4, 5, 6]);
      for (let day = 0; day <= 6; day += 1) {
        await supabaseAdmin
          .from('business_hours')
          .update({
            open_time: data.opening_time || '08:00',
            close_time: data.closing_time || '22:30',
            is_open: workingSet.has(day),
            updated_at: new Date().toISOString(),
          })
          .eq('restaurant_id', data.id)
          .eq('day_of_week', day);
      }
    }

    await recordAuditLog(supabaseAdmin, req.admin, 'RESTAURANT_UPDATED', 'restaurants', data.id);
    return res.json({ restaurant: data });
  });

  router.post(
    '/restaurants/:id/logo',
    auth,
    upload.fields([
      { name: 'image', maxCount: 1 },
      { name: 'logo', maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        if (!canAdminAccessRestaurant(req.admin, req.params.id)) {
          return res.status(403).json({
            error: 'Forbidden: you do not have access to update this restaurant image',
          });
        }
        const file = req.files?.image?.[0] || req.files?.logo?.[0] || req.file;
        if (!file) {
          return res.status(400).json({ error: 'Logo image file is required' });
        }
        const ext = file.mimetype.split('/')[1] || 'png';
        const filePath = `restaurants/${req.params.id}-${Date.now()}.${ext}`;

        const { error: uploadErr } = await supabaseAdmin.storage
          .from('product-images')
          .upload(filePath, file.buffer, {
            contentType: file.mimetype,
            upsert: true,
          });

        if (uploadErr) {
          return res.status(500).json({ error: uploadErr.message || 'Storage upload failed' });
        }

        const { data: updated, error: dbErr } = await supabaseAdmin
          .from('restaurants')
          .update({ logo_path: filePath, updated_at: new Date().toISOString() })
          .eq('id', req.params.id)
          .select('id, logo_path')
          .single();

        if (dbErr) return res.status(500).json({ error: 'Failed to save restaurant logo path' });

        const publicUrl =
          supabaseAdmin.storage.from('product-images').getPublicUrl(filePath)?.data
            ?.publicUrl || null;

        await recordAuditLog(
          supabaseAdmin,
          req.admin,
          'RESTAURANT_LOGO_UPLOADED',
          'restaurants',
          req.params.id,
          { filePath }
        );

        return res.json({ logoPath: updated.logo_path, logoUrl: publicUrl });
      } catch (err) {
        return res.status(500).json({ error: err.message || 'Logo upload failed' });
      }
    }
  );

  router.post(
    '/restaurants/move-products',
    auth,
    requireOwner,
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
