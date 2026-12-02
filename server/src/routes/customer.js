import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional(),
  email: z.string().trim().email('Enter a valid email address').optional(),
  preferredPayment: z.enum(['UPI', 'Cash']).optional(),
});

export function createCustomerRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAuth(jwtSecret);

  router.get('/profile', auth, async (req, res) => {
    const { data, error } = await supabaseAdmin
      .from('customers')
      .select('id, full_name, mobile, email, preferred_payment, created_at')
      .eq('id', req.user.customerId)
      .maybeSingle();

    if (error || !data) {
      return res.status(404).json({ error: 'Customer profile not found' });
    }

    return res.json({
      customer: {
        id: data.id,
        name: data.full_name,
        mobile: data.mobile,
        email: data.email,
        preferredPayment: data.preferred_payment,
        pickupPoint: 'VIT-AP Main Gate',
      },
    });
  });

  router.patch('/profile', auth, async (req, res) => {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid profile update',
      });
    }

    const updates = { updated_at: new Date().toISOString() };
    if (parsed.data.name !== undefined) updates.full_name = parsed.data.name;
    if (parsed.data.mobile !== undefined) updates.mobile = parsed.data.mobile;
    if (parsed.data.email !== undefined)
      updates.email = parsed.data.email.toLowerCase();
    if (parsed.data.preferredPayment !== undefined) {
      updates.preferred_payment = parsed.data.preferredPayment;
    }

    const { data, error } = await supabaseAdmin
      .from('customers')
      .update(updates)
      .eq('id', req.user.customerId)
      .select('id, full_name, mobile, email, preferred_payment')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to update profile' });
    }

    return res.json({
      customer: {
        id: data.id,
        name: data.full_name,
        mobile: data.mobile,
        email: data.email,
        preferredPayment: data.preferred_payment,
        pickupPoint: 'VIT-AP Main Gate',
      },
    });
  });

  return router;
}
