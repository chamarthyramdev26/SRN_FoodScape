import argon2 from 'argon2';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { recordAuditLog, requireAdminAuth } from '../middleware/adminAuth.js';
import {
  clearAdminCookie,
  setAdminCookie,
  signAdminToken,
} from '../utils/adminSession.js';

const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid admin email is required'),
  password: z.string().min(8, 'Password is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(10, 'New password must be at least 10 characters'),
});

export function createAdminAuthRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many admin login attempts. Please try again later.' },
  });

  // Dedicated admin login only (no public admin registration endpoint)
  router.post('/login', loginLimiter, async (req, res) => {
    try {
      const parsed = adminLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid login input',
        });
      }

      const email = parsed.data.email.toLowerCase();
      const { data: admin, error } = await supabaseAdmin
        .from('admin_users')
        .select('id, email, full_name, role, is_active, password_hash')
        .eq('email', email)
        .maybeSingle();

      if (error || !admin || !admin.is_active || !admin.password_hash) {
        return res.status(401).json({ error: 'Invalid admin credentials' });
      }

      const valid = await argon2.verify(admin.password_hash, parsed.data.password);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid admin credentials' });
      }

      await supabaseAdmin
        .from('admin_users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', admin.id);

      const isOwner = admin.role === 'owner';
      const normalizedRole = isOwner ? 'owner' : 'admin';
      const accountType = isOwner ? 'OWNER' : 'ADMIN';

      let assignedRestaurantIds = null;
      if (!isOwner) {
        const { data: assignRows, error: assignErr } = await supabaseAdmin
          .from('admin_restaurant_assignments')
          .select('restaurant_id')
          .eq('admin_id', admin.id);
        assignedRestaurantIds = assignErr
          ? []
          : (assignRows || []).map((r) => r.restaurant_id);
      }

      const token = signAdminToken(
        {
          adminId: admin.id,
          email: admin.email,
          role: normalizedRole,
        },
        jwtSecret
      );
      setAdminCookie(res, token);

      await recordAuditLog(
        supabaseAdmin,
        { id: admin.id, email: admin.email, role: normalizedRole },
        'ADMIN_LOGIN',
        'admin_users',
        admin.id
      );

      return res.json({
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.full_name,
          role: normalizedRole,
          accountType,
          isOwner,
          assignedRestaurantIds,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Admin login failed' });
    }
  });

  router.get('/me', auth, (req, res) => {
    return res.json({ admin: req.admin });
  });

  router.post('/logout', auth, async (req, res) => {
    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'ADMIN_LOGOUT',
      'admin_users',
      req.admin.id
    );
    clearAdminCookie(res);
    return res.json({ message: 'Admin signed out' });
  });

  router.post('/change-password', auth, async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid password payload',
      });
    }

    const { data: admin } = await supabaseAdmin
      .from('admin_users')
      .select('id, password_hash')
      .eq('id', req.admin.id)
      .single();

    const ok = await argon2.verify(admin.password_hash, parsed.data.currentPassword);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const nextHash = await argon2.hash(parsed.data.newPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    await supabaseAdmin
      .from('admin_users')
      .update({ password_hash: nextHash, updated_at: new Date().toISOString() })
      .eq('id', req.admin.id);

    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'ADMIN_PASSWORD_CHANGED',
      'admin_users',
      req.admin.id
    );

    return res.json({ message: 'Password updated successfully' });
  });

  return router;
}
