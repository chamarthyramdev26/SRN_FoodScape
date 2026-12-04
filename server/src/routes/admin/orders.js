import { Router } from 'express';
import { z } from 'zod';
import {
  canAdminAccessRestaurant,
  recordAuditLog,
  requireAdminAuth,
  requireOwner,
  resolveAdminRestaurantScope,
} from '../../middleware/adminAuth.js';
import { generateDailyOrdersPdfBuffer } from '../../utils/dailyOrdersPdf.js';
import {
  formatIstDateLabel,
  formatIstDateTime,
  getIstDateKey,
  getOrderBusinessDate,
} from '../../utils/istTime.js';
import { computePrepTiming } from '../../utils/prepTiming.js';
import { generateOrderReceiptBuffer } from '../../utils/receiptPdf.js';

export const ALLOWED_STATUS_TRANSITIONS = {
  RECEIVED: ['COMPLETED', 'CANCELLED'],
  PENDING: ['COMPLETED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  PREPARING: ['COMPLETED', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  COLLECTED: [],
};

const statusUpdateSchema = z.object({
  status: z.enum(['COMPLETED', 'CANCELLED']),
  reason: z.string().trim().max(300).optional(),
});

const estimateUpdateSchema = z
  .object({
    estimatedMinMinutes: z.number().int().min(1).max(120),
    estimatedMaxMinutes: z.number().int().min(1).max(180),
    delayNotice: z.string().trim().max(300).optional().nullable(),
    internalDelayReason: z.string().trim().max(300).optional().nullable(),
  })
  .refine((d) => d.estimatedMaxMinutes >= d.estimatedMinMinutes, {
    message: 'Max estimate must be >= min estimate',
  });

function formatAdminOrder(order) {
  return {
    ...order,
    businessDate: getOrderBusinessDate(order),
    istFormattedTime: formatIstDateTime(order.created_at),
    allowedNextStatuses: ALLOWED_STATUS_TRANSITIONS[order.order_status] || [],
    prepTiming: computePrepTiming(order),
  };
}

function computeDailySummary(orders = []) {
  let completedOrders = 0;
  let cancelledOrders = 0;
  let pendingOrders = 0;
  let totalOrderValue = 0;
  let paidAmount = 0;
  let pendingPaymentAmount = 0;

  for (const o of orders) {
    const amount = Number(o.total_amount || 0);
    totalOrderValue += amount;

    if (o.order_status === 'COMPLETED') completedOrders += 1;
    else if (o.order_status === 'CANCELLED') cancelledOrders += 1;
    else pendingOrders += 1;

    if (o.payment_status === 'PAID') paidAmount += amount;
    else pendingPaymentAmount += amount;
  }

  return {
    totalOrders: orders.length,
    completedOrders,
    cancelledOrders,
    pendingOrders,
    totalOrderValue: Number(totalOrderValue.toFixed(2)),
    paidAmount: Number(paidAmount.toFixed(2)),
    pendingPaymentAmount: Number(pendingPaymentAmount.toFixed(2)),
  };
}

export function createAdminOrdersRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);

  router.get('/', auth, async (req, res) => {
    try {
      const { date, status, paymentStatus, paymentMethod, search, sort, restaurantId } = req.query;
      const scope = resolveAdminRestaurantScope(req.admin, restaurantId);
      if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

      let query = supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false })
        .limit(1000);

      if (scope.mode === 'ONE') {
        query = query.eq('restaurant_id', scope.restaurantId);
      } else if (scope.mode === 'MANY') {
        if (scope.restaurantIds.length === 0) {
          const todayIst = getIstDateKey();
          return res.json({
            orders: [],
            selectedDate: date || todayIst,
            todayDate: todayIst,
            availableDates: [{ ...formatIstDateLabel(todayIst), orderCount: 0, isToday: true }],
            summary: computeDailySummary([]),
          });
        }
        query = query.in('restaurant_id', scope.restaurantIds);
      }

      const [{ data: allOrders, error }, { data: restaurants }] = await Promise.all([
        query,
        supabaseAdmin.from('restaurants').select('id, name, slug, contact_number, logo_path'),
      ]);

      if (error) return res.status(500).json({ error: 'Failed to load orders' });

      const restaurantMap = {};
      for (const r of restaurants || []) {
        restaurantMap[r.id] = r;
      }

      const todayIst = getIstDateKey();
      const dateCounts = new Map();
      dateCounts.set(todayIst, 0);

      for (const o of allOrders || []) {
        const dKey = getOrderBusinessDate(o);
        dateCounts.set(dKey, (dateCounts.get(dKey) || 0) + 1);
      }

      const availableDates = Array.from(dateCounts.entries())
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([dateKey, orderCount]) => ({
          ...formatIstDateLabel(dateKey),
          orderCount,
          isToday: dateKey === todayIst,
        }));

      const selectedDate =
        date && date !== 'ALL' && /^\d{4}-\d{2}-\d{2}$/.test(String(date))
          ? String(date)
          : null;

      // Orders belonging to the selected date (used for accurate daily summary)
      const dateScopedOrders = selectedDate
        ? (allOrders || []).filter((o) => getOrderBusinessDate(o) === selectedDate)
        : allOrders || [];

      const summary = computeDailySummary(dateScopedOrders);

      const q = String(search || '').trim().toLowerCase();
      const formatted = dateScopedOrders
        .filter((o) => {
          if (status && status !== 'ALL') {
            if (status === 'PENDING') {
              if (!['PENDING', 'RECEIVED', 'CONFIRMED', 'PREPARING', 'READY'].includes(o.order_status)) {
                return false;
              }
            } else if (status === 'COMPLETED') {
              if (!['COMPLETED', 'COLLECTED'].includes(o.order_status)) {
                return false;
              }
            } else if (o.order_status !== status) {
              return false;
            }
          }
          if (paymentStatus && paymentStatus !== 'ALL' && o.payment_status !== paymentStatus) {
            return false;
          }
          if (paymentMethod && paymentMethod !== 'ALL' && o.payment_preference !== paymentMethod) {
            return false;
          }
          if (!q) return true;
          return (
            o.order_code.toLowerCase().includes(q) ||
            o.customer_name.toLowerCase().includes(q) ||
            o.customer_mobile.includes(q)
          );
        })
        .map((o) => ({
          ...formatAdminOrder(o),
          restaurantName: restaurantMap[o.restaurant_id]?.name || 'SRN FOODSCAPE',
        }));

      formatted.sort((a, b) => {
        if (sort === 'oldest') {
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        }
        if (sort === 'highest') {
          return Number(b.total_amount || 0) - Number(a.total_amount || 0);
        }
        if (sort === 'lowest') {
          return Number(a.total_amount || 0) - Number(b.total_amount || 0);
        }
        const aPending = a.order_status === 'PENDING' || a.order_status === 'RECEIVED' ? 1 : 0;
        const bPending = b.order_status === 'PENDING' || b.order_status === 'RECEIVED' ? 1 : 0;
        if (aPending !== bPending) return bPending - aPending;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      return res.json({
        orders: formatted,
        selectedDate: selectedDate || todayIst,
        todayDate: todayIst,
        availableDates,
        summary,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Orders fetch failed' });
    }
  });

  router.get('/daily-pdf', auth, async (req, res) => {
    try {
      const todayIst = getIstDateKey();
      const requestedDate = String(req.query.date || todayIst).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        return res.status(400).json({ error: 'Valid YYYY-MM-DD date is required' });
      }

      const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
      if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

      let query = supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: true })
        .limit(1000);

      if (scope.mode === 'ONE') {
        query = query.eq('restaurant_id', scope.restaurantId);
      } else if (scope.mode === 'MANY') {
        if (scope.restaurantIds.length === 0) {
          return res.status(404).json({
            error: `No orders found for ${formatIstDateLabel(requestedDate).fullDateLabel}.`,
          });
        }
        query = query.in('restaurant_id', scope.restaurantIds);
      }

      const [{ data: allOrders, error }, { data: restaurants }] = await Promise.all([
        query,
        supabaseAdmin.from('restaurants').select('id, name, contact_number, address, logo_path'),
      ]);

      if (error) return res.status(500).json({ error: 'Failed to load orders for PDF' });

      const ordersForDate = (allOrders || [])
        .filter((o) => getOrderBusinessDate(o) === requestedDate)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      if (ordersForDate.length === 0) {
        return res.status(404).json({
          error: `No orders found for ${formatIstDateLabel(requestedDate).fullDateLabel}.`,
        });
      }

      const selectedRestaurant =
        scope.mode === 'ONE'
          ? (restaurants || []).find((r) => r.id === scope.restaurantId) || null
          : null;

      const summary = computeDailySummary(ordersForDate);
      const { fullDateLabel } = formatIstDateLabel(requestedDate);
      const pdfBuffer = await generateDailyOrdersPdfBuffer({
        dateKey: requestedDate,
        dateLabel: fullDateLabel,
        restaurant: selectedRestaurant,
        orders: ordersForDate,
        summary,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="SRN-Orders-${requestedDate}.pdf"`
      );
      return res.send(pdfBuffer);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to generate daily orders PDF' });
    }
  });

  router.post('/reset-all', auth, requireOwner, async (req, res) => {
    try {
      if (req.body?.confirm !== true || req.body?.confirmText !== 'RESET ALL ORDERS') {
        return res.status(400).json({
          error: 'Explicit confirmation ("RESET ALL ORDERS") is required.',
        });
      }

      const { data: existingOrders } = await supabaseAdmin
        .from('orders')
        .select('id');
      const beforeCount = existingOrders?.length || 0;

      const dummyUuid = '00000000-0000-0000-0000-000000000000';
      await supabaseAdmin.from('admin_notifications').delete().neq('id', dummyUuid);
      await supabaseAdmin.from('payments').delete().neq('id', dummyUuid);
      await supabaseAdmin.from('order_items').delete().neq('id', dummyUuid);
      const { error: delOrdErr } = await supabaseAdmin
        .from('orders')
        .delete()
        .neq('id', dummyUuid);

      if (delOrdErr) {
        return res.status(500).json({ error: delOrdErr.message || 'Failed to reset orders' });
      }

      await supabaseAdmin
        .from('daily_order_counters')
        .delete()
        .neq('order_date', '1900-01-01');

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'ALL_ORDERS_RESET',
        'orders',
        null,
        { deletedOrdersCount: beforeCount || 0 }
      );

      return res.json({
        reset: true,
        deletedOrdersCount: beforeCount || 0,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to reset all orders' });
    }
  });

  router.post('/reset-day', auth, async (req, res) => {
    try {
      const dateKey = String(req.body?.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return res.status(400).json({ error: 'Valid YYYY-MM-DD date is required' });
      }
      if (req.body?.confirm !== true) {
        return res.status(400).json({ error: 'Explicit confirmation is required to reset day orders' });
      }

      const scope = resolveAdminRestaurantScope(req.admin, req.body?.restaurantId);
      if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

      let ordQuery = supabaseAdmin
        .from('orders')
        .select('id')
        .eq('ist_order_date', dateKey);

      if (scope.mode === 'ONE') {
        ordQuery = ordQuery.eq('restaurant_id', scope.restaurantId);
      } else if (scope.mode === 'MANY') {
        if (scope.restaurantIds.length === 0) {
          return res.json({ reset: true, date: dateKey, deletedOrdersCount: 0 });
        }
        ordQuery = ordQuery.in('restaurant_id', scope.restaurantIds);
      }

      const { data: dayOrders, error: findErr } = await ordQuery;
      if (findErr) {
        return res.status(500).json({ error: findErr.message || 'Failed to inspect day orders' });
      }

      const orderIds = (dayOrders || []).map((o) => o.id);
      if (orderIds.length > 0) {
        await supabaseAdmin.from('admin_notifications').delete().in('order_id', orderIds);
        await supabaseAdmin.from('payments').delete().in('order_id', orderIds);
        await supabaseAdmin.from('order_items').delete().in('order_id', orderIds);
        const { error: delErr } = await supabaseAdmin.from('orders').delete().in('id', orderIds);
        if (delErr) {
          return res.status(500).json({ error: delErr.message || 'Failed to delete day orders' });
        }
      }

      let counterDel = supabaseAdmin
        .from('daily_order_counters')
        .delete()
        .eq('order_date', dateKey);
      if (scope.mode === 'ONE') {
        counterDel = counterDel.eq('restaurant_id', scope.restaurantId);
      } else if (scope.mode === 'MANY') {
        counterDel = counterDel.in('restaurant_id', scope.restaurantIds);
      }
      await counterDel;

      await recordAuditLog(supabaseAdmin, req.admin, 'DAY_ORDERS_RESET', 'orders', dateKey, {
        date: dateKey,
        restaurantId: scope.mode === 'ONE' ? scope.restaurantId : null,
        deletedOrdersCount: orderIds.length,
      });

      return res.json({
        reset: true,
        date: dateKey,
        deletedOrdersCount: orderIds.length,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to reset day orders' });
    }
  });

  router.get('/:orderCode', auth, async (req, res) => {
    const { data: order, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('order_code', req.params.orderCode)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !order) return res.status(404).json({ error: 'Order not found' });
    if (order.restaurant_id && !canAdminAccessRestaurant(req.admin, order.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: order belongs to an unassigned restaurant' });
    }
    return res.json({ order: formatAdminOrder(order) });
  });

  router.patch('/:orderCode/status', auth, async (req, res) => {
    try {
      const parsed = statusUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Status must be COMPLETED or CANCELLED',
        });
      }

      const { status: nextStatus, reason } = parsed.data;
      const { data: order, error: fetchErr } = await supabaseAdmin
        .from('orders')
        .select('*')
        .eq('order_code', req.params.orderCode)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchErr || !order) return res.status(404).json({ error: 'Order not found' });
      if (order.restaurant_id && !canAdminAccessRestaurant(req.admin, order.restaurant_id)) {
        return res.status(403).json({ error: 'Forbidden: order belongs to an unassigned restaurant' });
      }

      const allowed = ALLOWED_STATUS_TRANSITIONS[order.order_status] || [];
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({
          error: `Invalid status transition from ${order.order_status} to ${nextStatus}`,
          allowedNextStatuses: allowed,
        });
      }

      const nowIso = new Date().toISOString();
      const orderUpdates = {
        order_status: nextStatus,
        updated_at: nowIso,
      };

      // Note: Payment status remains completely independent from order status.
      // Completing an order never automatically marks payment_status as PAID.
      if (nextStatus === 'COMPLETED') {
        orderUpdates.ready_at = nowIso;
      }

      const { data: updated, error: updErr } = await supabaseAdmin
        .from('orders')
        .update(orderUpdates)
        .eq('id', order.id)
        .select('*, order_items(*)')
        .single();

      if (updErr || !updated) {
        return res.status(500).json({ error: 'Failed to update order status' });
      }

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'ORDER_STATUS_UPDATED',
        'orders',
        order.order_code,
        {
          from: order.order_status,
          to: nextStatus,
          reason: reason || null,
        }
      );

      return res.json({ order: formatAdminOrder(updated) });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Status update failed' });
    }
  });

  router.patch('/:orderCode/estimate', auth, async (req, res) => {
    try {
      const parsed = estimateUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid estimate payload',
        });
      }

      const { data: order, error: findErr } = await supabaseAdmin
        .from('orders')
        .select('*')
        .eq('order_code', req.params.orderCode)
        .maybeSingle();

      if (findErr || !order) return res.status(404).json({ error: 'Order not found' });

      const {
        estimatedMinMinutes,
        estimatedMaxMinutes,
        delayNotice,
        internalDelayReason,
      } = parsed.data;

      const { data: updated, error: updErr } = await supabaseAdmin
        .from('orders')
        .update({
          estimated_prep_min_minutes: estimatedMinMinutes,
          estimated_prep_max_minutes: estimatedMaxMinutes,
          delay_notice: delayNotice || null,
          internal_delay_reason: internalDelayReason || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)
        .select('*, order_items(*)')
        .single();

      if (updErr || !updated) {
        return res.status(500).json({ error: 'Failed to update preparation estimate' });
      }

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'ORDER_PREP_ESTIMATE_UPDATED',
        'orders',
        order.order_code,
        { estimatedMinMinutes, estimatedMaxMinutes, delayNotice: delayNotice || null }
      );

      return res.json({ order: formatAdminOrder(updated) });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Estimate update failed' });
    }
  });

  router.get('/:orderCode/receipt', auth, async (req, res) => {
    try {
      const { data: order, error } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('order_code', req.params.orderCode)
        .maybeSingle();

      if (error || !order) return res.status(404).json({ error: 'Order not found' });

      const pdfBuffer = await generateOrderReceiptBuffer(order, order.order_items || []);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="SRN-Receipt-${order.order_code}.pdf"`
      );
      return res.send(pdfBuffer);
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Receipt generation failed' });
    }
  });

  return router;
}
