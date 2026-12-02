import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog, requireAdminAuth } from '../../middleware/adminAuth.js';
import { formatIstDateTime } from '../../utils/istTime.js';
import { computePrepTiming } from '../../utils/prepTiming.js';
import { generateOrderReceiptBuffer } from '../../utils/receiptPdf.js';

export const ALLOWED_STATUS_TRANSITIONS = {
  PENDING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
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
    istFormattedTime: formatIstDateTime(order.created_at),
    allowedNextStatuses: ALLOWED_STATUS_TRANSITIONS[order.order_status] || [],
    prepTiming: computePrepTiming(order),
  };
}

export function createAdminOrdersRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);

  router.get('/', auth, async (req, res) => {
    try {
      const { status, paymentStatus, paymentMethod, search } = req.query;

      let query = supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false })
        .limit(200);

      if (status && status !== 'ALL') query = query.eq('order_status', status);
      if (paymentStatus && paymentStatus !== 'ALL') {
        query = query.eq('payment_status', paymentStatus);
      }
      if (paymentMethod && paymentMethod !== 'ALL') {
        query = query.eq('payment_preference', paymentMethod);
      }

      const { data: orders, error } = await query;
      if (error) return res.status(500).json({ error: 'Failed to load orders' });

      const q = String(search || '').trim().toLowerCase();
      const formatted = (orders || [])
        .filter((o) => {
          if (!q) return true;
          return (
            o.order_code.toLowerCase().includes(q) ||
            o.customer_name.toLowerCase().includes(q) ||
            o.customer_mobile.includes(q)
          );
        })
        .map(formatAdminOrder);

      // Show PENDING orders prominently first, then newest orders
      formatted.sort((a, b) => {
        const aPending = a.order_status === 'PENDING' ? 1 : 0;
        const bPending = b.order_status === 'PENDING' ? 1 : 0;
        if (aPending !== bPending) return bPending - aPending;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      return res.json({ orders: formatted });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Orders fetch failed' });
    }
  });

  router.get('/:orderCode', auth, async (req, res) => {
    const { data: order, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('order_code', req.params.orderCode)
      .maybeSingle();

    if (error || !order) return res.status(404).json({ error: 'Order not found' });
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
        .maybeSingle();

      if (fetchErr || !order) return res.status(404).json({ error: 'Order not found' });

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
