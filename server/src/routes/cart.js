import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

const cartItemInputSchema = z.object({
  productId: z.string().uuid('Valid productId UUID is required'),
  quantity: z.number().int().min(1).max(50),
  selectedAddonIds: z.array(z.string()).optional().default([]),
});

const syncCartSchema = z.object({
  items: z.array(cartItemInputSchema).max(50),
});

async function getOrCreateCart(supabaseAdmin, customerId) {
  const { data: existing } = await supabaseAdmin
    .from('carts')
    .select('id')
    .eq('customer_id', customerId)
    .maybeSingle();

  if (existing) return existing;

  const { data: created, error } = await supabaseAdmin
    .from('carts')
    .insert({ customer_id: customerId })
    .select('id')
    .single();

  if (error || !created) {
    throw new Error('Failed to initialize customer cart');
  }
  return created;
}

async function hydrateCart(supabaseAdmin, cartId) {
  const { data: rows, error } = await supabaseAdmin
    .from('cart_items')
    .select(
      'id, product_id, quantity, selected_addon_ids, addon_signature, products(id, sku, restaurant_id, name, price, is_veg, is_available, prep_time_mins, image_path, palette, addons)'
    )
    .eq('cart_id', cartId)
    .order('created_at', { ascending: true });

  if (error) throw new Error('Failed to load cart items');

  const items = [];
  let subtotal = 0;
  let totalItems = 0;
  let estimatedPrepMins = 0;
  let restaurantId = null;

  for (const row of rows || []) {
    const product = row.products;
    if (!product || !product.is_available) continue;
    if (!restaurantId && product.restaurant_id) {
      restaurantId = product.restaurant_id;
    }

    const availableAddons = Array.isArray(product.addons) ? product.addons : [];
    const selectedAddons = availableAddons.filter((a) =>
      (row.selected_addon_ids || []).includes(a.id)
    );
    const addonsTotal = selectedAddons.reduce(
      (sum, a) => sum + Number(a.price || 0),
      0
    );
    const basePrice = Number(product.price);
    const unitPrice = basePrice + addonsTotal;
    const lineTotal = unitPrice * row.quantity;

    subtotal += lineTotal;
    totalItems += row.quantity;
    estimatedPrepMins = Math.max(estimatedPrepMins, product.prep_time_mins || 10);

    const imageUrl = product.image_path
      ? supabaseAdmin.storage.from('product-images').getPublicUrl(product.image_path)?.data?.publicUrl || null
      : null;

    items.push({
      id: row.id,
      cartItemId: `${product.id}__${row.addon_signature}`,
      productId: product.id,
      restaurantId: product.restaurant_id || null,
      sku: product.sku,
      name: product.name,
      isVeg: product.is_veg,
      basePrice,
      unitPrice,
      lineTotal,
      quantity: row.quantity,
      selectedAddons,
      imageUrl,
      palette: product.palette,
      prepTime: product.prep_time_mins,
    });
  }

  return {
    restaurantId,
    items,
    totalItems,
    subtotal,
    total: subtotal,
    estimatedPrepMins,
  };
}

export function createCartRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAuth(jwtSecret);

  router.get('/', auth, async (req, res) => {
    try {
      const cart = await getOrCreateCart(supabaseAdmin, req.user.customerId);
      const hydrated = await hydrateCart(supabaseAdmin, cart.id);
      return res.json(hydrated);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load cart' });
    }
  });

  router.post('/items', auth, async (req, res) => {
    try {
      const parsed = cartItemInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid cart item payload',
        });
      }

      const { productId, quantity, selectedAddonIds } = parsed.data;
      const replaceCart = req.body?.replaceCart === true;
      const { data: product } = await supabaseAdmin
        .from('products')
        .select('id, restaurant_id, is_available, addons')
        .eq('id', productId)
        .maybeSingle();

      if (!product || !product.is_available) {
        return res.status(404).json({ error: 'Product is unavailable' });
      }

      const validAddonIds = new Set(
        (Array.isArray(product.addons) ? product.addons : []).map((a) => a.id)
      );
      const filteredAddons = [...new Set(selectedAddonIds)].filter((id) =>
        validAddonIds.has(id)
      );
      filteredAddons.sort();
      const addonSignature = filteredAddons.join(',');

      const cart = await getOrCreateCart(supabaseAdmin, req.user.customerId);

      // Prevent mixing items from different restaurants in one cart
      if (product.restaurant_id) {
        const { data: existingCartRows } = await supabaseAdmin
          .from('cart_items')
          .select('id, products(restaurant_id)')
          .eq('cart_id', cart.id);

        const conflict = (existingCartRows || []).some(
          (row) => row.products?.restaurant_id && row.products.restaurant_id !== product.restaurant_id
        );
        if (conflict) {
          if (replaceCart) {
            await supabaseAdmin.from('cart_items').delete().eq('cart_id', cart.id);
          } else {
            return res.status(409).json({
              code: 'RESTAURANT_CONFLICT',
              error: 'Your cart contains items from another restaurant. Clear cart to switch restaurants.',
            });
          }
        }
      }

      const { data: existingItem } = await supabaseAdmin
        .from('cart_items')
        .select('id, quantity')
        .eq('cart_id', cart.id)
        .eq('product_id', productId)
        .eq('addon_signature', addonSignature)
        .maybeSingle();

      if (existingItem) {
        const nextQty = Math.min(50, existingItem.quantity + quantity);
        await supabaseAdmin
          .from('cart_items')
          .update({ quantity: nextQty, updated_at: new Date().toISOString() })
          .eq('id', existingItem.id);
      } else {
        await supabaseAdmin.from('cart_items').insert({
          cart_id: cart.id,
          product_id: productId,
          quantity,
          selected_addon_ids: filteredAddons,
          addon_signature: addonSignature,
        });
      }

      const hydrated = await hydrateCart(supabaseAdmin, cart.id);
      return res.status(201).json(hydrated);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to add to cart' });
    }
  });

  router.patch('/items/:itemId', auth, async (req, res) => {
    try {
      const quantity = Number(req.body?.quantity);
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
        return res.status(400).json({ error: 'Quantity must be between 0 and 50' });
      }

      const cart = await getOrCreateCart(supabaseAdmin, req.user.customerId);
      if (quantity === 0) {
        await supabaseAdmin
          .from('cart_items')
          .delete()
          .eq('id', req.params.itemId)
          .eq('cart_id', cart.id);
      } else {
        await supabaseAdmin
          .from('cart_items')
          .update({ quantity, updated_at: new Date().toISOString() })
          .eq('id', req.params.itemId)
          .eq('cart_id', cart.id);
      }

      const hydrated = await hydrateCart(supabaseAdmin, cart.id);
      return res.json(hydrated);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to update cart item' });
    }
  });

  router.put('/', auth, async (req, res) => {
    try {
      const parsed = syncCartSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid cart payload',
        });
      }

      const cart = await getOrCreateCart(supabaseAdmin, req.user.customerId);
      await supabaseAdmin.from('cart_items').delete().eq('cart_id', cart.id);

      for (const item of parsed.data.items) {
        const { data: product } = await supabaseAdmin
          .from('products')
          .select('id, is_available, addons')
          .eq('id', item.productId)
          .maybeSingle();
        if (!product || !product.is_available) continue;

        const validAddonIds = new Set(
          (Array.isArray(product.addons) ? product.addons : []).map((a) => a.id)
        );
        const filteredAddons = [...new Set(item.selectedAddonIds || [])]
          .filter((id) => validAddonIds.has(id))
          .sort();

        await supabaseAdmin.from('cart_items').insert({
          cart_id: cart.id,
          product_id: product.id,
          quantity: item.quantity,
          selected_addon_ids: filteredAddons,
          addon_signature: filteredAddons.join(','),
        });
      }

      const hydrated = await hydrateCart(supabaseAdmin, cart.id);
      return res.json(hydrated);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to sync cart' });
    }
  });

  router.delete('/', auth, async (req, res) => {
    try {
      const cart = await getOrCreateCart(supabaseAdmin, req.user.customerId);
      await supabaseAdmin.from('cart_items').delete().eq('cart_id', cart.id);
      return res.json({ items: [], totalItems: 0, subtotal: 0, total: 0, estimatedPrepMins: 0 });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to clear cart' });
    }
  });

  return router;
}
