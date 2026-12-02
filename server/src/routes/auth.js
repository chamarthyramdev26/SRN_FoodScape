import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import {
  getNextLockoutState,
  hashMpin,
  isAccountLocked,
  verifyMpin,
} from '../utils/mpin.js';
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
} from '../utils/session.js';

const MOBILE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MPIN_RE = /^\d{4}$/;

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    identifier: z.string().trim().min(3, 'Mobile number or email is required'),
    mpin: z.string().regex(MPIN_RE, 'MPIN must be exactly 4 digits'),
    confirmMpin: z.string().regex(MPIN_RE, 'Confirm MPIN must be exactly 4 digits'),
  })
  .refine((data) => data.mpin === data.confirmMpin, {
    message: 'MPIN and confirmation do not match',
    path: ['confirmMpin'],
  });

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Mobile number or email is required'),
  mpin: z.string().regex(MPIN_RE, 'MPIN must be exactly 4 digits'),
});

const resetMpinSchema = z
  .object({
    currentMpin: z.string().regex(MPIN_RE).optional(),
    newMpin: z.string().regex(MPIN_RE, 'New MPIN must be exactly 4 digits'),
    confirmMpin: z.string().regex(MPIN_RE, 'Confirm MPIN must be exactly 4 digits'),
  })
  .refine((data) => data.newMpin === data.confirmMpin, {
    message: 'New MPIN and confirmation do not match',
    path: ['confirmMpin'],
  });

function parseIdentifier(raw) {
  const cleaned = raw.trim();
  if (MOBILE_RE.test(cleaned)) {
    return { type: 'mobile', value: cleaned };
  }
  if (EMAIL_RE.test(cleaned.toLowerCase())) {
    return { type: 'email', value: cleaned.toLowerCase() };
  }
  return null;
}

export function createAuthRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
  });

  router.post('/register', authLimiter, async (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid registration data',
        });
      }

      const idInfo = parseIdentifier(parsed.data.identifier);
      if (!idInfo) {
        return res.status(400).json({
          error: 'Enter a valid 10-digit Indian mobile number or email address.',
        });
      }

      const { data: existing } = await supabaseAdmin
        .from('customers')
        .select('id')
        .eq(idInfo.type, idInfo.value)
        .maybeSingle();

      if (existing) {
        return res.status(409).json({
          error: `An account with this ${idInfo.type} already exists.`,
        });
      }

      const mpinHash = await hashMpin(parsed.data.mpin);

      const customerPayload = {
        full_name: parsed.data.name,
        mobile: idInfo.type === 'mobile' ? idInfo.value : null,
        email: idInfo.type === 'email' ? idInfo.value : null,
        preferred_payment: 'UPI',
      };

      const { data: customer, error: custErr } = await supabaseAdmin
        .from('customers')
        .insert(customerPayload)
        .select('id, full_name, mobile, email, preferred_payment, created_at')
        .single();

      if (custErr || !customer) {
        return res.status(500).json({ error: 'Failed to create customer account' });
      }

      const { error: mpinErr } = await supabaseAdmin.from('customer_mpin').insert({
        customer_id: customer.id,
        mpin_hash: mpinHash,
      });

      const { error: acctErr } = await supabaseAdmin.from('auth_accounts').insert({
        customer_id: customer.id,
        provider: 'mpin',
        provider_subject: idInfo.value,
        is_verified: true,
        last_login_at: new Date().toISOString(),
      });

      if (mpinErr || acctErr) {
        await supabaseAdmin.from('customers').delete().eq('id', customer.id);
        return res.status(500).json({ error: 'Failed to initialize MPIN credentials' });
      }

      const token = signSessionToken(
        {
          customerId: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
        },
        jwtSecret
      );
      setSessionCookie(res, token);

      return res.status(201).json({
        customer: {
          id: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
          preferredPayment: customer.preferred_payment,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Registration failed' });
    }
  });

  router.post('/login', authLimiter, async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid login credentials',
        });
      }

      const idInfo = parseIdentifier(parsed.data.identifier);
      if (!idInfo) {
        return res.status(400).json({
          error: 'Enter a valid 10-digit mobile number or email address.',
        });
      }

      const { data: customer } = await supabaseAdmin
        .from('customers')
        .select('id, full_name, mobile, email, preferred_payment')
        .eq(idInfo.type, idInfo.value)
        .maybeSingle();

      if (!customer) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const { data: mpinRecord } = await supabaseAdmin
        .from('customer_mpin')
        .select('id, mpin_hash, failed_attempts, locked_until')
        .eq('customer_id', customer.id)
        .maybeSingle();

      if (!mpinRecord) {
        return res.status(401).json({
          error: 'MPIN not configured for this account. Try Google Sign-In.',
        });
      }

      if (isAccountLocked(mpinRecord)) {
        return res.status(423).json({
          error: 'Account temporarily locked due to repeated incorrect MPIN attempts. Try again in 15 minutes.',
          lockedUntil: mpinRecord.locked_until,
        });
      }

      const isValid = await verifyMpin(mpinRecord.mpin_hash, parsed.data.mpin);
      if (!isValid) {
        const nextState = getNextLockoutState(mpinRecord.failed_attempts);
        await supabaseAdmin
          .from('customer_mpin')
          .update({
            failed_attempts: nextState.failed_attempts,
            locked_until: nextState.locked_until,
            updated_at: new Date().toISOString(),
          })
          .eq('id', mpinRecord.id);

        if (nextState.isLocked) {
          return res.status(423).json({
            error: 'Too many incorrect MPIN attempts. Account locked for 15 minutes.',
            lockedUntil: nextState.locked_until,
          });
        }
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // Reset failed attempts on successful login
      await supabaseAdmin
        .from('customer_mpin')
        .update({
          failed_attempts: 0,
          locked_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', mpinRecord.id);

      await supabaseAdmin
        .from('auth_accounts')
        .update({ last_login_at: new Date().toISOString() })
        .eq('customer_id', customer.id)
        .eq('provider', 'mpin');

      const token = signSessionToken(
        {
          customerId: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
        },
        jwtSecret
      );
      setSessionCookie(res, token);

      return res.json({
        customer: {
          id: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
          preferredPayment: customer.preferred_payment,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Login failed' });
    }
  });

  router.post('/google-session', authLimiter, async (req, res) => {
    try {
      const accessToken = String(req.body?.accessToken || '').trim();
      if (!accessToken) {
        return res.status(400).json({ error: 'Google OAuth access token is required' });
      }

      const { data: userData, error: userErr } =
        await supabaseAdmin.auth.getUser(accessToken);

      if (userErr || !userData?.user) {
        return res.status(401).json({ error: 'Invalid or expired Google OAuth session' });
      }

      const supaUser = userData.user;
      const email = supaUser.email?.toLowerCase() || null;
      const fullName =
        supaUser.user_metadata?.full_name ||
        supaUser.user_metadata?.name ||
        (email ? email.split('@')[0] : 'SRN Customer');

      let { data: customer } = await supabaseAdmin
        .from('customers')
        .select('id, full_name, mobile, email, preferred_payment, supabase_auth_uid')
        .or(`supabase_auth_uid.eq.${supaUser.id}${email ? `,email.eq.${email}` : ''}`)
        .maybeSingle();

      if (!customer) {
        const { data: created, error: createErr } = await supabaseAdmin
          .from('customers')
          .insert({
            full_name: fullName,
            email,
            supabase_auth_uid: supaUser.id,
            preferred_payment: 'UPI',
          })
          .select('id, full_name, mobile, email, preferred_payment')
          .single();

        if (createErr || !created) {
          return res.status(500).json({ error: 'Failed to create Google customer profile' });
        }
        customer = created;
      } else if (!customer.supabase_auth_uid) {
        await supabaseAdmin
          .from('customers')
          .update({ supabase_auth_uid: supaUser.id })
          .eq('id', customer.id);
      }

      await supabaseAdmin.from('auth_accounts').upsert(
        {
          customer_id: customer.id,
          provider: 'google',
          provider_subject: supaUser.id,
          is_verified: true,
          last_login_at: new Date().toISOString(),
        },
        { onConflict: 'provider,provider_subject' }
      );

      const token = signSessionToken(
        {
          customerId: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
        },
        jwtSecret
      );
      setSessionCookie(res, token);

      return res.json({
        customer: {
          id: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          email: customer.email,
          preferredPayment: customer.preferred_payment,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Google session exchange failed' });
    }
  });

  router.post('/mpin/reset', authLimiter, requireAuth(jwtSecret), async (req, res) => {
    try {
      const parsed = resetMpinSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid MPIN reset request',
        });
      }

      const { data: existingMpin } = await supabaseAdmin
        .from('customer_mpin')
        .select('id, mpin_hash')
        .eq('customer_id', req.user.customerId)
        .maybeSingle();

      if (existingMpin) {
        if (!parsed.data.currentMpin) {
          return res.status(400).json({ error: 'Current 4-digit MPIN is required' });
        }
        const ok = await verifyMpin(existingMpin.mpin_hash, parsed.data.currentMpin);
        if (!ok) {
          return res.status(401).json({ error: 'Current MPIN is incorrect' });
        }
      }

      const newHash = await hashMpin(parsed.data.newMpin);
      const { error } = await supabaseAdmin.from('customer_mpin').upsert(
        {
          customer_id: req.user.customerId,
          mpin_hash: newHash,
          failed_attempts: 0,
          locked_until: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'customer_id' }
      );

      if (error) {
        return res.status(500).json({ error: 'Failed to update MPIN' });
      }

      return res.json({ message: '4-digit MPIN updated successfully' });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to reset MPIN' });
    }
  });

  router.get('/me', requireAuth(jwtSecret), async (req, res) => {
    const { data: customer, error } = await supabaseAdmin
      .from('customers')
      .select('id, full_name, mobile, email, preferred_payment, created_at')
      .eq('id', req.user.customerId)
      .maybeSingle();

    if (error || !customer) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Session no longer valid' });
    }

    return res.json({
      customer: {
        id: customer.id,
        name: customer.full_name,
        mobile: customer.mobile,
        email: customer.email,
        preferredPayment: customer.preferred_payment,
        pickupPoint: 'VIT-AP Main Gate',
      },
    });
  });

  router.post('/logout', (_req, res) => {
    clearSessionCookie(res);
    return res.json({ message: 'Signed out' });
  });

  return router;
}
