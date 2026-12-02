import { Router } from 'express';
import { z } from 'zod';
import { recordAuditLog, requireAdminAuth } from '../../middleware/adminAuth.js';
import { formatIstDateTime } from '../../utils/istTime.js';

const verifySchema = z.object({
  note: z.string().trim().max(300).optional(),
});

export function createAdminPaymentsRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);

  router.get('/', auth, async (req, res) => {
    try {
      const { status, method } = req.query;

      let query = supabaseAdmin
        .from('payments')
        .select(
          '*, orders(order_code, customer_name, customer_mobile, order_status, pickup_location, created_at), admin_users(full_name, email)'
        )
        .order('created_at', { ascending: false })
        .limit(200);

      if (status && status !== 'ALL') {
        query = query.eq('status', status);
      }
      if (method && method !== 'ALL') {
        query = query.eq('method', method);
      }

      const { data, error } = await query;
      if (error) {
        return res.status(500).json({ error: 'Failed to load payments' });
      }

      const payments = (data || []).map((p) => ({
        ...p,
        istCreatedAt: formatIstDateTime(p.created_at),
        istCollectedAt: p.collected_at ? formatIstDateTime(p.collected_at) : null,
      }));

      return res.json({ payments });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Payments fetch failed' });
    }
  });

  router.post('/:paymentId/verify', auth, async (req, res) => {
    try {
      const parsed = verifySchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid verification note' });
      }

      const { data: payment, error: findErr } = await supabaseAdmin
        .from('payments')
        .select('*, orders(id, order_code, order_status)')
        .eq('id', req.params.paymentId)
        .maybeSingle();

      if (findErr || !payment) {
        return res.status(404).json({ error: 'Payment record not found' });
      }

      if (payment.status === 'PAID' || payment.status === 'COLLECTED') {
        return res.status(400).json({ error: 'Payment is already verified as PAID' });
      }
      if (payment.status === 'CANCELLED') {
        return res.status(400).json({ error: 'Cannot verify a cancelled payment' });
      }

      const nowIso = new Date().toISOString();

      const { data: updatedPayment, error: updErr } = await supabaseAdmin
        .from('payments')
        .update({
          status: 'PAID',
          collected_at: nowIso,
          verified_by_admin_id: req.admin.id,
          verification_note: parsed.data.note || 'Verified on collection',
          updated_at: nowIso,
        })
        .eq('id', payment.id)
        .select('*')
        .single();

      if (updErr || !updatedPayment) {
        return res.status(500).json({ error: 'Failed to verify payment' });
      }

      await supabaseAdmin
        .from('orders')
        .update({ payment_status: 'PAID', updated_at: nowIso })
        .eq('id', payment.order_id);

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'PAYMENT_VERIFIED_PAID',
        'payments',
        payment.id,
        {
          orderCode: payment.orders?.order_code,
          method: payment.method,
          amount: payment.amount,
          note: parsed.data.note || null,
        }
      );

      return res.json({ payment: updatedPayment });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Payment verification failed' });
    }
  });

  return router;
}
