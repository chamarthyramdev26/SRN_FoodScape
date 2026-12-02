import { Router } from 'express';
import { evaluateBusinessStatus } from '../utils/businessHours.js';

export function createStorefrontRouter({ supabaseAdmin }) {
  const router = Router();

  router.get('/status', async (_req, res) => {
    try {
      const nowIso = new Date().toISOString();
      const [
        { data: hours },
        { data: settings },
        { data: offers },
        { data: announcements },
      ] = await Promise.all([
        supabaseAdmin.from('business_hours').select('*').order('day_of_week'),
        supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
        supabaseAdmin
          .from('offers')
          .select('id, title, code, description, discount_type, discount_value, min_order_amount, banner_text, starts_at, expires_at')
          .eq('is_active', true)
          .lte('starts_at', nowIso)
          .order('created_at', { ascending: false }),
        supabaseAdmin
          .from('announcements')
          .select('id, title, message, type, display_mode, starts_at, expires_at')
          .eq('is_active', true)
          .lte('starts_at', nowIso)
          .order('created_at', { ascending: false }),
      ]);

      const nowMs = Date.now();
      const activeOffers = (offers || []).filter(
        (o) => !o.expires_at || new Date(o.expires_at).getTime() >= nowMs
      );
      const activeAnnouncements = (announcements || []).filter(
        (a) => !a.expires_at || new Date(a.expires_at).getTime() >= nowMs
      );

      return res.json({
        businessStatus: evaluateBusinessStatus(hours || [], settings),
        offers: activeOffers,
        announcements: activeAnnouncements,
        contact: {
          primary: settings?.contact_number || '9000000000',
          secondary: settings?.secondary_contact_number || null,
          isDemoContact: settings?.is_demo_contact ?? true,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load store status' });
    }
  });

  return router;
}
