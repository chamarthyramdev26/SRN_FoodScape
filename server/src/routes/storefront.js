import { Router } from 'express';
import { evaluateBusinessStatus } from '../utils/businessHours.js';

function synthesizeHoursFromRestaurant(row) {
  const workingSet = new Set(
    Array.isArray(row?.working_days) ? row.working_days : [0, 1, 2, 3, 4, 5, 6]
  );
  const openTime = row?.opening_time || '08:00';
  const closeTime = row?.closing_time || '22:30';
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day_of_week: day,
    day_name: dayNames[day],
    is_open: workingSet.has(day),
    open_time: openTime,
    close_time: closeTime,
  }));
}

function formatRestaurantPublic(row, supabaseAdmin, hours = [], settings = null) {
  let logoUrl = null;
  if (row?.logo_path) {
    const { data } = supabaseAdmin.storage
      .from('product-images')
      .getPublicUrl(row.logo_path);
    logoUrl = data?.publicUrl || null;
  }
  const effectiveHours = hours && hours.length > 0 ? hours : synthesizeHoursFromRestaurant(row);
  const effectiveSettings = {
    manual_override: row?.manual_override || settings?.manual_override || 'AUTO',
    closure_reason: row?.closure_reason || settings?.closure_reason || '',
    special_holidays: settings?.special_holidays || [],
  };
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    logoUrl,
    logo_path: row.logo_path || null,
    contactNumber: row.contact_number || settings?.contact_number || '9000000000',
    secondaryContactNumber: row.secondary_contact_number || settings?.secondary_contact_number || null,
    isDemoContact: row.is_demo_contact ?? settings?.is_demo_contact ?? true,
    address: row.address || '',
    openingTime: row.opening_time || '09:00',
    closingTime: row.closing_time || '22:00',
    workingDays: row.working_days || [0, 1, 2, 3, 4, 5, 6],
    holidayNote: row.holiday_note || '',
    isActive: row.is_active !== false,
    businessStatus: evaluateBusinessStatus(effectiveHours, effectiveSettings),
  };
}

export function createStorefrontRouter({ supabaseAdmin }) {
  const router = Router();

  router.get('/restaurants', async (_req, res) => {
    try {
      const [{ data: restaurants, error }, { data: allHours }, { data: allSettings }] =
        await Promise.all([
          supabaseAdmin
            .from('restaurants')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: true }),
          supabaseAdmin.from('business_hours').select('*').order('day_of_week'),
          supabaseAdmin.from('business_settings').select('*'),
        ]);

      if (error) {
        return res.status(500).json({ error: 'Failed to load restaurants' });
      }

      const list = (restaurants || []).map((r) => {
        const rHours = (allHours || []).filter((h) => h.restaurant_id === r.id);
        const rSettings = (allSettings || []).find((s) => s.restaurant_id === r.id) || null;
        return formatRestaurantPublic(r, supabaseAdmin, rHours, rSettings);
      });

      return res.json({ restaurants: list });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load restaurants' });
    }
  });

  router.get('/status', async (req, res) => {
    try {
      const nowIso = new Date().toISOString();
      const requestedId = req.query.restaurantId ? String(req.query.restaurantId) : null;
      const requestedSlug = req.query.slug ? String(req.query.slug) : null;

      let restaurantRow = null;
      if (requestedId) {
        const { data } = await supabaseAdmin
          .from('restaurants')
          .select('*')
          .eq('id', requestedId)
          .maybeSingle();
        restaurantRow = data || null;
      } else if (requestedSlug) {
        const { data } = await supabaseAdmin
          .from('restaurants')
          .select('*')
          .eq('slug', requestedSlug)
          .maybeSingle();
        restaurantRow = data || null;
      } else {
        const { data } = await supabaseAdmin
          .from('restaurants')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        restaurantRow = data || null;
      }

      const restaurantId = restaurantRow?.id || null;

      let hoursQuery = supabaseAdmin.from('business_hours').select('*').order('day_of_week');
      let offersQuery = supabaseAdmin
        .from('offers')
        .select('id, title, code, description, discount_type, discount_value, min_order_amount, banner_text, starts_at, expires_at, restaurant_id')
        .eq('is_active', true)
        .lte('starts_at', nowIso)
        .order('created_at', { ascending: false });
      let announcementsQuery = supabaseAdmin
        .from('announcements')
        .select('id, title, message, type, display_mode, starts_at, expires_at, restaurant_id')
        .eq('is_active', true)
        .lte('starts_at', nowIso)
        .order('created_at', { ascending: false });

      if (restaurantId) {
        hoursQuery = hoursQuery.eq('restaurant_id', restaurantId);
        offersQuery = offersQuery.eq('restaurant_id', restaurantId);
        announcementsQuery = announcementsQuery.or(
          `restaurant_id.eq.${restaurantId},restaurant_id.is.null`
        );
      }

      const [
        { data: hours },
        { data: restSettings },
        { data: defaultSettings },
        { data: heroRow },
        { data: offers },
        { data: announcements },
      ] = await Promise.all([
        hoursQuery,
        restaurantId
          ? supabaseAdmin.from('business_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle()
          : Promise.resolve({ data: null }),
        supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
        supabaseAdmin.from('business_settings').select('special_holidays').eq('id', 'hero_config').maybeSingle(),
        offersQuery,
        announcementsQuery,
      ]);

      const settings = restSettings || defaultSettings || null;
      const heroConfig =
        heroRow?.special_holidays &&
        typeof heroRow.special_holidays === 'object' &&
        !Array.isArray(heroRow.special_holidays)
          ? heroRow.special_holidays
          : null;

      const nowMs = Date.now();
      const activeOffers = (offers || []).filter(
        (o) => !o.expires_at || new Date(o.expires_at).getTime() >= nowMs
      );
      const activeAnnouncements = (announcements || []).filter(
        (a) => !a.expires_at || new Date(a.expires_at).getTime() >= nowMs
      );

      const formattedRestaurant = restaurantRow
        ? formatRestaurantPublic(restaurantRow, supabaseAdmin, hours || [], settings)
        : null;

      return res.json({
        restaurant: formattedRestaurant,
        businessStatus: formattedRestaurant?.businessStatus || evaluateBusinessStatus(hours || [], settings),
        heroConfig,
        offers: activeOffers,
        announcements: activeAnnouncements,
        contact: {
          primary: restaurantRow?.contact_number || settings?.contact_number || '9000000000',
          secondary: restaurantRow?.secondary_contact_number || settings?.secondary_contact_number || null,
          isDemoContact: restaurantRow?.is_demo_contact ?? settings?.is_demo_contact ?? true,
        },
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Failed to load store status' });
    }
  });

  return router;
}
