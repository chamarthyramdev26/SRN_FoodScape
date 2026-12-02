import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { formatIstDateTime } from '../utils/istTime.js';

const feedbackSchema = z.object({
  orderId: z.string().uuid().optional().nullable(),
  productId: z.string().uuid().optional().nullable(),
  rating: z.number().int().min(1).max(5).default(5),
  reviewText: z.string().trim().max(500).optional().nullable(),
  isSkipped: z.boolean().optional().default(false),
});

export function maskCustomerDisplayName(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Campus Customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export function createFeedbackRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();

  // Public non-skipped reviews (privacy-masked: no mobile, email, or customer_id exposed)
  router.get('/', async (_req, res) => {
    try {
      const { data, error } = await supabaseAdmin
        .from('feedback')
        .select('id, rating, review_text, display_name, privacy_consent, created_at, products(name)')
        .eq('is_skipped', false)
        .eq('status', 'APPROVED')
        .order('created_at', { ascending: false })
        .limit(30);

      if (error) {
        return res.status(500).json({ error: 'Failed to load reviews' });
      }

      return res.json({
        reviews: (data || []).map((row) => ({
          id: row.id,
          rating: row.rating,
          comment: row.review_text || 'Rated without written comment.',
          author: row.privacy_consent === false ? 'Verified Customer' : row.display_name || 'Campus Customer',
          item: row.products?.name || 'SRN Order',
          date: formatIstDateTime(row.created_at),
        })),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load reviews' });
    }
  });

  // Order-linked or general feedback submission (authenticated customer only)
  router.post('/', requireAuth(jwtSecret), async (req, res) => {
    try {
      const parsed = feedbackSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid feedback payload',
        });
      }

      const { orderId, productId, rating, reviewText, isSkipped } = parsed.data;

      if (orderId) {
        const { data: order } = await supabaseAdmin
          .from('orders')
          .select('id')
          .eq('id', orderId)
          .eq('customer_id', req.user.customerId)
          .maybeSingle();

        if (!order) {
          return res.status(403).json({
            error: 'You can only submit feedback for your own orders',
          });
        }
      }

      const displayName = maskCustomerDisplayName(req.user.name);

      const { data: created, error } = await supabaseAdmin
        .from('feedback')
        .insert({
          order_id: orderId || null,
          customer_id: req.user.customerId,
          product_id: productId || null,
          rating: isSkipped ? 5 : rating,
          review_text: isSkipped ? null : reviewText || null,
          is_skipped: Boolean(isSkipped),
          display_name: displayName,
        })
        .select('id, rating, review_text, is_skipped, display_name, created_at')
        .single();

      if (error) {
        return res.status(400).json({ error: error.message || 'Failed to save feedback' });
      }

      return res.status(201).json({
        feedback: {
          id: created.id,
          rating: created.rating,
          comment: created.review_text,
          isSkipped: created.is_skipped,
          author: created.display_name,
          date: formatIstDateTime(created.created_at),
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to submit feedback' });
    }
  });

  return router;
}
