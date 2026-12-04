import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { evaluateBusinessStatus } from '../utils/businessHours.js';
import { formatIstDateTime } from '../utils/istTime.js';
import { sanitizeOrderForCustomer } from '../utils/prepTiming.js';
import { generateOrderReceiptBuffer } from '../utils/receiptPdf.js';

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name is required (min 2 characters)'),
  customerMobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Valid 10-digit Indian mobile number is required'),
  paymentPreference: z.enum(['UPI', 'Cash']),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
  offerCode: z.string().trim().max(32).optional().nullable(),
  restaurantId: z.string().uuid().optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid('Valid productId UUID is required'),
        quantity: z.number().int().min(1).max(50),
        selectedAddonIds: z.array(z.string()).optional().default([]),
      })
    )
    .min(1, 'Order must contain at least one item'),
});

export function createOrdersRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAuth(jwtSecret);

  router.post('/', auth, async (req, res) => {
    try {
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid checkout details',
        });
      }

      const {
        customerName,
        customerMobile,
        paymentPreference,
        items,
        idempotencyKey,
        offerCode,
        restaurantId: requestedRestaurantId,
      } = parsed.data;

      // Verify all ordered items belong to a single active restaurant
      const productIds = Array.from(new Set(items.map((i) => i.productId)));
      const { data: orderedProducts } = await supabaseAdmin
        .from('products')
        .select('id, restaurant_id, is_available')
        .in('id', productIds);

      const prodRestaurantIds = Array.from(
        new Set((orderedProducts || []).map((p) => p.restaurant_id).filter(Boolean))
      );
      if (prodRestaurantIds.length > 1) {
        return res.status(400).json({
          error: 'Cannot mix items from multiple restaurants in one order',
        });
      }

      const targetRestaurantId = requestedRestaurantId || prodRestaurantIds[0] || null;
      if (
        requestedRestaurantId &&
        prodRestaurantIds.length === 1 &&
        prodRestaurantIds[0] !== requestedRestaurantId
      ) {
        return res.status(400).json({
          error: 'Selected items do not belong to the chosen restaurant',
        });
      }

      if (targetRestaurantId) {
        const { data: restaurantRow } = await supabaseAdmin
          .from('restaurants')
          .select('id, is_active')
          .eq('id', targetRestaurantId)
          .maybeSingle();
        if (restaurantRow && restaurantRow.is_active === false) {
          return res.status(403).json({ error: 'This restaurant is currently inactive' });
        }
      }

      // Enforce store opening hours (Asia/Kolkata) per restaurant
      let hoursQuery = supabaseAdmin.from('business_hours').select('*');
      if (targetRestaurantId) hoursQuery = hoursQuery.eq('restaurant_id', targetRestaurantId);

      const [{ data: hoursRows }, { data: restSettings }, { data: defaultSettings }] =
        await Promise.all([
          hoursQuery,
          targetRestaurantId
            ? supabaseAdmin
                .from('business_settings')
                .select('*')
                .eq('restaurant_id', targetRestaurantId)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
        ]);
      const settingsRow = restSettings || defaultSettings || null;
      if (hoursRows && hoursRows.length > 0) {
        const status = evaluateBusinessStatus(hoursRows, settingsRow);
        if (!status.isOpen) {
          return res.status(403).json({
            error: `Store is currently closed (${status.reason || status.nextOpeningText}). ${status.nextOpeningText}`,
          });
        }
      }

      const { data: orderResult, error: rpcErr } = await supabaseAdmin.rpc(
        'create_order_atomic',
        {
          p_customer_id: req.user.customerId,
          p_customer_name: customerName,
          p_customer_mobile: customerMobile,
          p_payment_preference: paymentPreference,
          p_items: items,
          p_idempotency_key: idempotencyKey || null,
          ...(offerCode ? { p_offer_code: offerCode } : {}),
          ...(targetRestaurantId ? { p_restaurant_id: targetRestaurantId } : {}),
        }
      );

      if (rpcErr || !orderResult) {
        return res.status(400).json({
          error: rpcErr?.message || 'Failed to place order',
        });
      }

      const { data: orderItems } = await supabaseAdmin
        .from('order_items')
        .select('*')
        .eq('order_id', orderResult.id);

      return res.status(orderResult.deduplicated ? 200 : 201).json({
        order: {
          ...sanitizeOrderForCustomer(orderResult),
          items: orderItems || [],
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Order creation failed' });
    }
  });

  router.get('/', auth, async (req, res) => {
    try {
      const { data: orders, error } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('customer_id', req.user.customerId)
        .order('created_at', { ascending: false });

      if (error) {
        return res.status(500).json({ error: 'Failed to load orders' });
      }

      return res.json({
        orders: (orders || []).map((o) => sanitizeOrderForCustomer(o)),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load orders' });
    }
  });

  router.get('/:orderCode', auth, async (req, res) => {
    try {
      const { orderCode } = req.params;
      const { data: order, error } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('order_code', orderCode)
        .eq('customer_id', req.user.customerId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      return res.json({
        order: sanitizeOrderForCustomer(order),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to fetch order' });
    }
  });

  router.get('/:orderCode/receipt', auth, async (req, res) => {
    try {
      const { orderCode } = req.params;
      const { data: order, error } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('order_code', orderCode)
        .eq('customer_id', req.user.customerId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      let restaurant = null;
      if (order.restaurant_id) {
        const { data: rest } = await supabaseAdmin
          .from('restaurants')
          .select('id, name, slug, logo_path, contact_number, address')
          .eq('id', order.restaurant_id)
          .maybeSingle();
        if (rest) {
          const logoUrl = rest.logo_path
            ? supabaseAdmin.storage.from('product-images').getPublicUrl(rest.logo_path)?.data?.publicUrl || null
            : null;
          restaurant = { ...rest, logoUrl };
        }
      }

      const pdfBuffer = await generateOrderReceiptBuffer(order, order.order_items || [], restaurant);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="SRN-Receipt-${order.order_code}.pdf"`
      );
      return res.send(pdfBuffer);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to generate receipt' });
    }
  });

  return router;
}
