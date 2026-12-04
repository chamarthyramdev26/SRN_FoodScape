import argon2 from 'argon2';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  canAdminAccessRestaurant,
  recordAuditLog,
  requireAdminAuth,
  requireOwner,
  resolveAdminRestaurantScope,
} from '../../middleware/adminAuth.js';
import { evaluateBusinessStatus, getIstNowParts } from '../../utils/businessHours.js';
import { formatIstDateTime } from '../../utils/istTime.js';

const offerSchema = z.object({
  title: z.string().trim().min(2),
  code: z.string().trim().min(2).max(32),
  description: z.string().trim().optional().default(''),
  discountType: z.enum(['FIXED', 'PERCENTAGE']),
  discountValue: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  bannerText: z.string().trim().optional().default(''),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  restaurantId: z.string().uuid().optional().nullable(),
});

const announcementSchema = z.object({
  title: z.string().trim().min(2),
  message: z.string().trim().min(4),
  type: z.enum(['OFFER', 'NEW_PRODUCT', 'CLOSURE', 'FESTIVAL', 'ORDERING']),
  displayMode: z.enum(['BANNER', 'STRIP', 'POPUP']),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  restaurantId: z.string().uuid().optional().nullable(),
});

export function createAdminOperationsRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });
  // Every authenticated Admin has full access to their assigned restaurants
  const managerOrOwner = (_req, _res, next) => next();

  function applyScope(query, scope, col = 'restaurant_id') {
    if (scope.mode === 'ONE') return query.eq(col, scope.restaurantId);
    if (scope.mode === 'MANY') {
      if (!scope.restaurantIds.length) return query.in(col, ['00000000-0000-0000-0000-000000000000']);
      return query.in(col, scope.restaurantIds);
    }
    return query;
  }

  async function resolveDefaultRestaurantId() {
    const { data } = await supabaseAdmin
      .from('restaurants')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    return data?.id || null;
  }

  async function resolveTargetRestaurant(admin, requestedId) {
    if (requestedId) {
      if (!canAdminAccessRestaurant(admin, requestedId)) {
        return { errorStatus: 403, error: 'Forbidden: you do not have access to this restaurant' };
      }
      return { restaurantId: requestedId };
    }
    if (!admin.isOwner) {
      const firstAssigned = (admin.assignedRestaurantIds || [])[0] || null;
      if (!firstAssigned) {
        return { errorStatus: 403, error: 'No restaurants assigned to your admin account' };
      }
      return { restaurantId: firstAssigned };
    }
    const defaultId = await resolveDefaultRestaurantId();
    return { restaurantId: defaultId };
  }

  // --- 1. CUSTOMERS (never expose MPIN hashes or auth secrets) ---
  router.get('/customers', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    const search = String(req.query.search || '').trim().toLowerCase();
    let ordersQuery = supabaseAdmin
      .from('orders')
      .select('id, customer_id, total_amount, order_status, restaurant_id');
    ordersQuery = applyScope(ordersQuery, scope);

    const [{ data: customers, error }, { data: orders }] = await Promise.all([
      supabaseAdmin
        .from('customers')
        .select('id, full_name, mobile, email, preferred_payment, created_at')
        .order('created_at', { ascending: false }),
      ordersQuery,
    ]);

    if (error) return res.status(500).json({ error: 'Failed to load customers' });

    const stats = {};
    for (const o of orders || []) {
      if (!stats[o.customer_id]) {
        stats[o.customer_id] = { totalOrders: 0, totalSpending: 0 };
      }
      stats[o.customer_id].totalOrders += 1;
      if (o.order_status !== 'CANCELLED') {
        stats[o.customer_id].totalSpending += Number(o.total_amount || 0);
      }
    }

    const list = (customers || [])
      .filter((c) => {
        if (scope.mode !== 'ALL' && !stats[c.id]) return false;
        if (!search) return true;
        return (
          c.full_name.toLowerCase().includes(search) ||
          (c.mobile && c.mobile.includes(search)) ||
          (c.email && c.email.toLowerCase().includes(search))
        );
      })
      .map((c) => ({
        id: c.id,
        fullName: c.full_name,
        mobile: c.mobile,
        email: c.email,
        preferredPayment: c.preferred_payment,
        createdAt: formatIstDateTime(c.created_at),
        totalOrders: stats[c.id]?.totalOrders || 0,
        totalSpending: stats[c.id]?.totalSpending || 0,
      }));

    return res.json({ customers: list });
  });

  router.get('/customers/:id/orders', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    let query = supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('customer_id', req.params.id)
      .order('created_at', { ascending: false });
    query = applyScope(query, scope);

    const { data, error } = await query;

    if (error) return res.status(500).json({ error: 'Failed to load customer orders' });
    return res.json({
      orders: (data || []).map((o) => ({
        ...o,
        istFormattedTime: formatIstDateTime(o.created_at),
      })),
    });
  });

  // --- 2. OFFERS ---
  router.get('/offers', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    let query = supabaseAdmin
      .from('offers')
      .select('*')
      .order('created_at', { ascending: false });
    query = applyScope(query, scope);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load offers' });
    return res.json({ offers: data || [] });
  });

  router.post('/offers', auth, managerOrOwner, async (req, res) => {
    const parsed = offerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid offer payload',
      });
    }
    const o = parsed.data;
    if (o.discountType === 'PERCENTAGE' && o.discountValue > 100) {
      return res.status(400).json({ error: 'Percentage discount cannot exceed 100%' });
    }

    const target = await resolveTargetRestaurant(req.admin, o.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });

    const { data, error } = await supabaseAdmin
      .from('offers')
      .insert({
        title: o.title,
        code: o.code.toUpperCase(),
        description: o.description,
        discount_type: o.discountType,
        discount_value: o.discountValue,
        min_order_amount: o.minOrderAmount,
        banner_text: o.bannerText || o.title,
        starts_at: o.startsAt || new Date().toISOString(),
        expires_at: o.expiresAt || null,
        is_active: o.isActive,
        restaurant_id: target.restaurantId,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create offer' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'OFFER_CREATED', 'offers', data.id, {
      code: data.code,
      restaurantId: target.restaurantId,
    });
    return res.status(201).json({ offer: data });
  });

  router.patch('/offers/:id', auth, managerOrOwner, async (req, res) => {
    const { data: existingOffer } = await supabaseAdmin
      .from('offers')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingOffer) return res.status(404).json({ error: 'Offer not found' });
    if (!canAdminAccessRestaurant(req.admin, existingOffer.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const parsed = offerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid offer update' });
    }
    const o = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (o.title !== undefined) updates.title = o.title;
    if (o.code !== undefined) updates.code = o.code.toUpperCase();
    if (o.description !== undefined) updates.description = o.description;
    if (o.discountType !== undefined) updates.discount_type = o.discountType;
    if (o.discountValue !== undefined) updates.discount_value = o.discountValue;
    if (o.minOrderAmount !== undefined) updates.min_order_amount = o.minOrderAmount;
    if (o.bannerText !== undefined) updates.banner_text = o.bannerText;
    if (o.startsAt !== undefined) updates.starts_at = o.startsAt;
    if (o.expiresAt !== undefined) updates.expires_at = o.expiresAt;
    if (o.isActive !== undefined) updates.is_active = o.isActive;

    const { data, error } = await supabaseAdmin
      .from('offers')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to update offer' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'OFFER_UPDATED', 'offers', data.id);
    return res.json({ offer: data });
  });

  router.delete('/offers/:id', auth, managerOrOwner, async (req, res) => {
    const { data: existingOffer } = await supabaseAdmin
      .from('offers')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingOffer) return res.status(404).json({ error: 'Offer not found' });
    if (!canAdminAccessRestaurant(req.admin, existingOffer.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const { error } = await supabaseAdmin.from('offers').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete offer' });
    await recordAuditLog(supabaseAdmin, req.admin, 'OFFER_DELETED', 'offers', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 3. OPENING & CLOSING HOURS (Asia/Kolkata) ---
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function synthesizeRestaurantHours(rest) {
    const workingSet = new Set(
      Array.isArray(rest?.working_days) ? rest.working_days : [0, 1, 2, 3, 4, 5, 6]
    );
    const openTime = rest?.opening_time || '08:00';
    const closeTime = rest?.closing_time || '22:30';
    return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      restaurant_id: rest?.id || null,
      day_of_week: day,
      day_name: DAY_NAMES[day],
      is_open: workingSet.has(day),
      open_time: openTime.length === 5 ? `${openTime}:00` : openTime,
      close_time: closeTime.length === 5 ? `${closeTime}:00` : closeTime,
    }));
  }

  router.get('/hours', auth, async (req, res) => {
    const target = await resolveTargetRestaurant(req.admin, req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });
    const restaurantId = target.restaurantId;

    let hoursQuery = supabaseAdmin.from('business_hours').select('*').order('day_of_week');
    if (restaurantId) hoursQuery = hoursQuery.eq('restaurant_id', restaurantId);

    const [{ data: hours }, { data: restRow }, { data: restSettings }, { data: defaultSettings }] = await Promise.all([
      hoursQuery,
      restaurantId
        ? supabaseAdmin
            .from('restaurants')
            .select('id, name, opening_time, closing_time, working_days, manual_override, closure_reason, contact_number, secondary_contact_number, is_demo_contact')
            .eq('id', restaurantId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      restaurantId
        ? supabaseAdmin.from('business_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle()
        : Promise.resolve({ data: null }),
      supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    const effectiveHours = hours && hours.length > 0 ? hours : synthesizeRestaurantHours(restRow);
    const baseSettings = restSettings || defaultSettings || { manual_override: 'AUTO', special_holidays: [] };
    const settings = {
      ...baseSettings,
      manual_override: restRow?.manual_override || baseSettings.manual_override || 'AUTO',
      closure_reason: restRow?.closure_reason ?? baseSettings.closure_reason ?? '',
    };

    return res.json({
      restaurantId,
      restaurant: restRow || null,
      hours: effectiveHours,
      settings,
      liveStatus: evaluateBusinessStatus(effectiveHours, settings),
    });
  });

  router.put('/hours', auth, managerOrOwner, async (req, res) => {
    const {
      hours,
      manualOverride,
      closureReason,
      specialHolidays,
      contactPrimary,
      contactSecondary,
      restaurantId: bodyRestId,
    } = req.body || {};
    const target = await resolveTargetRestaurant(req.admin, bodyRestId || req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });
    const restaurantId = target.restaurantId;

    if (Array.isArray(hours)) {
      for (const h of hours) {
        let existingQuery = supabaseAdmin
          .from('business_hours')
          .select('day_of_week')
          .eq('day_of_week', h.day_of_week);
        if (restaurantId) existingQuery = existingQuery.eq('restaurant_id', restaurantId);
        const { data: existingDay } = await existingQuery.maybeSingle();

        const dayPayload = {
          is_open: Boolean(h.is_open),
          open_time: h.open_time,
          close_time: h.close_time,
          updated_at: new Date().toISOString(),
        };

        if (existingDay) {
          let q = supabaseAdmin
            .from('business_hours')
            .update(dayPayload)
            .eq('day_of_week', h.day_of_week);
          if (restaurantId) q = q.eq('restaurant_id', restaurantId);
          await q;
        } else {
          await supabaseAdmin.from('business_hours').insert({
            ...(restaurantId ? { restaurant_id: restaurantId } : {}),
            day_of_week: h.day_of_week,
            day_name: h.day_name || DAY_NAMES[h.day_of_week] || `Day ${h.day_of_week}`,
            ...dayPayload,
          });
        }
      }
    }

    const restPatch = {};
    if (Array.isArray(hours) && hours.length > 0) {
      const openDays = hours.filter((h) => h.is_open).map((h) => Number(h.day_of_week));
      const firstOpen = hours.find((h) => h.is_open) || hours[0];
      if (firstOpen?.open_time) restPatch.opening_time = String(firstOpen.open_time).slice(0, 5);
      if (firstOpen?.close_time) restPatch.closing_time = String(firstOpen.close_time).slice(0, 5);
      restPatch.working_days = openDays;
    }

    if (contactPrimary !== undefined) {
      const primary = normalizeIndianMobile(contactPrimary);
      const rawSecondary = String(contactSecondary || '').trim();
      const secondary = rawSecondary ? normalizeIndianMobile(rawSecondary) : null;
      if (!/^[6-9]\d{9}$/.test(primary)) {
        return res.status(400).json({ error: 'Primary contact must be a valid 10-digit Indian mobile number.' });
      }
      if (secondary && !/^[6-9]\d{9}$/.test(secondary)) {
        return res.status(400).json({ error: 'Secondary contact must be a valid 10-digit Indian mobile number.' });
      }
      restPatch.contact_number = primary;
      restPatch.secondary_contact_number = secondary;
      restPatch.is_demo_contact = primary === '9000000000';
    }

    if (
      manualOverride !== undefined ||
      closureReason !== undefined ||
      specialHolidays !== undefined ||
      restPatch.contact_number !== undefined
    ) {
      const updates = { updated_at: new Date().toISOString() };
      if (['AUTO', 'FORCE_OPEN', 'FORCE_CLOSED'].includes(manualOverride)) {
        updates.manual_override = manualOverride;
        restPatch.manual_override = manualOverride;
      }
      if (closureReason !== undefined) {
        updates.closure_reason = closureReason;
        restPatch.closure_reason = closureReason;
      }
      if (Array.isArray(specialHolidays)) updates.special_holidays = specialHolidays;
      if (restPatch.contact_number !== undefined) {
        updates.contact_number = restPatch.contact_number;
        updates.secondary_contact_number = restPatch.secondary_contact_number;
        updates.is_demo_contact = restPatch.is_demo_contact;
      }

      if (restaurantId) {
        const { data: existingSettings } = await supabaseAdmin
          .from('business_settings')
          .select('id')
          .eq('restaurant_id', restaurantId)
          .maybeSingle();

        if (existingSettings) {
          await supabaseAdmin
            .from('business_settings')
            .update(updates)
            .eq('id', existingSettings.id);
        } else {
          await supabaseAdmin
            .from('business_settings')
            .upsert({ id: restaurantId, restaurant_id: restaurantId, ...updates }, { onConflict: 'id' });
        }
      } else {
        await supabaseAdmin
          .from('business_settings')
          .upsert({ id: 'default', ...updates }, { onConflict: 'id' });
      }
    }

    if (restaurantId && Object.keys(restPatch).length > 0) {
      restPatch.updated_at = new Date().toISOString();
      await supabaseAdmin.from('restaurants').update(restPatch).eq('id', restaurantId);
    }

    let hoursQuery = supabaseAdmin.from('business_hours').select('*').order('day_of_week');
    if (restaurantId) hoursQuery = hoursQuery.eq('restaurant_id', restaurantId);
    const [{ data: updatedHours }, { data: updatedSettings }] = await Promise.all([
      hoursQuery,
      restaurantId
        ? supabaseAdmin.from('business_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle()
        : supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    await recordAuditLog(supabaseAdmin, req.admin, 'BUSINESS_HOURS_UPDATED', 'business_settings', restaurantId || 'default', {
      manualOverride: updatedSettings?.manual_override,
      restaurantId,
    });

    return res.json({
      restaurantId,
      hours: updatedHours || [],
      settings: updatedSettings,
      liveStatus: evaluateBusinessStatus(updatedHours || [], updatedSettings),
    });
  });

  // --- 4. ANNOUNCEMENTS ---
  router.get('/announcements', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    let query = supabaseAdmin
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });
    query = applyScope(query, scope);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load announcements' });
    return res.json({ announcements: data || [] });
  });

  router.post('/announcements', auth, managerOrOwner, async (req, res) => {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid announcement payload',
      });
    }
    const a = parsed.data;
    const target = await resolveTargetRestaurant(req.admin, a.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });

    const { data, error } = await supabaseAdmin
      .from('announcements')
      .insert({
        title: a.title,
        message: a.message,
        type: a.type,
        display_mode: a.displayMode,
        starts_at: a.startsAt || new Date().toISOString(),
        expires_at: a.expiresAt || null,
        is_active: a.isActive,
        restaurant_id: target.restaurantId,
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to publish announcement' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'ANNOUNCEMENT_CREATED', 'announcements', data.id, {
      restaurantId: target.restaurantId,
    });
    return res.status(201).json({ announcement: data });
  });

  router.patch('/announcements/:id', auth, managerOrOwner, async (req, res) => {
    const { data: existingAnn } = await supabaseAdmin
      .from('announcements')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingAnn) return res.status(404).json({ error: 'Announcement not found' });
    if (!canAdminAccessRestaurant(req.admin, existingAnn.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const parsed = announcementSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid announcement update' });
    const a = parsed.data;
    const updates = { updated_at: new Date().toISOString() };
    if (a.title !== undefined) updates.title = a.title;
    if (a.message !== undefined) updates.message = a.message;
    if (a.type !== undefined) updates.type = a.type;
    if (a.displayMode !== undefined) updates.display_mode = a.displayMode;
    if (a.isActive !== undefined) updates.is_active = a.isActive;
    if (a.expiresAt !== undefined) updates.expires_at = a.expiresAt;

    const { data, error } = await supabaseAdmin
      .from('announcements')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error || !data) return res.status(400).json({ error: 'Failed to update announcement' });
    await recordAuditLog(supabaseAdmin, req.admin, 'ANNOUNCEMENT_UPDATED', 'announcements', data.id);
    return res.json({ announcement: data });
  });

  router.delete('/announcements/:id', auth, managerOrOwner, async (req, res) => {
    const { data: existingAnn } = await supabaseAdmin
      .from('announcements')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existingAnn) return res.status(404).json({ error: 'Announcement not found' });
    if (!canAdminAccessRestaurant(req.admin, existingAnn.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const { error } = await supabaseAdmin
      .from('announcements')
      .delete()
      .eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete announcement' });
    await recordAuditLog(supabaseAdmin, req.admin, 'ANNOUNCEMENT_DELETED', 'announcements', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 5. DAILY ORDER COUNTER (midnight IST reset + safe manual reset) ---
  router.get('/counter', auth, async (req, res) => {
    const target = await resolveTargetRestaurant(req.admin, req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });

    const { isoDate: todayIst } = getIstNowParts();
    let q = supabaseAdmin
      .from('daily_order_counters')
      .select('*')
      .eq('order_date', todayIst);
    if (target.restaurantId) q = q.eq('restaurant_id', target.restaurantId);
    const { data } = await q.maybeSingle();

    return res.json({
      restaurantId: target.restaurantId,
      istDate: todayIst,
      lastSeq: data?.last_seq || 0,
      resetGeneration: data?.reset_generation || 0,
      updatedAt: data?.updated_at ? formatIstDateTime(data.updated_at) : null,
    });
  });

  router.post('/counter/reset', auth, managerOrOwner, async (req, res) => {
    if (req.body?.confirm !== true) {
      return res.status(400).json({ error: 'Explicit confirmation is required to reset daily counter' });
    }
    const target = await resolveTargetRestaurant(req.admin, req.body?.restaurantId || req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });

    const { isoDate: todayIst } = getIstNowParts();
    let existingQuery = supabaseAdmin
      .from('daily_order_counters')
      .select('*')
      .eq('order_date', todayIst);
    if (target.restaurantId) existingQuery = existingQuery.eq('restaurant_id', target.restaurantId);
    const { data: existing } = await existingQuery.maybeSingle();

    const nextGen = (existing?.reset_generation || 0) + 1;
    const upsertRow = {
      order_date: todayIst,
      last_seq: 0,
      reset_generation: nextGen,
      updated_at: new Date().toISOString(),
    };
    if (target.restaurantId) upsertRow.restaurant_id = target.restaurantId;

    const { data, error } = await supabaseAdmin
      .from('daily_order_counters')
      .upsert(upsertRow, {
        onConflict: target.restaurantId ? 'restaurant_id,order_date' : 'order_date',
      })
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: 'Failed to reset daily counter' });

    await recordAuditLog(supabaseAdmin, req.admin, 'DAILY_COUNTER_RESET', 'daily_order_counters', todayIst, {
      restaurantId: target.restaurantId,
      previousSeq: existing?.last_seq || 0,
      resetGeneration: nextGen,
    });

    return res.json({
      restaurantId: target.restaurantId,
      istDate: todayIst,
      lastSeq: data.last_seq,
      resetGeneration: data.reset_generation,
    });
  });

  // --- 6. REVIEWS MODERATION ---
  router.get('/reviews', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    const { status, search } = req.query;
    let query = supabaseAdmin
      .from('feedback')
      .select('*, products(name), orders(order_code)')
      .order('created_at', { ascending: false });
    query = applyScope(query, scope);

    if (status && status !== 'ALL') {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: 'Failed to load reviews' });

    const q = String(search || '').trim().toLowerCase();
    const reviews = (data || [])
      .filter((r) => {
        if (!q) return true;
        return (
          (r.review_text && r.review_text.toLowerCase().includes(q)) ||
          (r.display_name && r.display_name.toLowerCase().includes(q))
        );
      })
      .map((r) => ({
        ...r,
        istCreatedAt: formatIstDateTime(r.created_at),
      }));

    return res.json({ reviews });
  });

  router.patch('/reviews/:id', auth, managerOrOwner, async (req, res) => {
    const { status, reviewText, privacyConsent } = req.body || {};
    const { data: existing, error: findErr } = await supabaseAdmin
      .from('feedback')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (findErr || !existing) return res.status(404).json({ error: 'Review not found' });
    if (!canAdminAccessRestaurant(req.admin, existing.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const updates = {};
    if (['PENDING', 'APPROVED', 'HIDDEN'].includes(status)) {
      updates.status = status;
    }
    if (privacyConsent !== undefined) {
      updates.privacy_consent = Boolean(privacyConsent);
    }
    if (reviewText !== undefined && reviewText !== existing.review_text) {
      const history = Array.isArray(existing.edit_history) ? existing.edit_history : [];
      history.push({
        previousText: existing.review_text,
        editedBy: req.admin.email,
        editedAt: new Date().toISOString(),
      });
      updates.review_text = reviewText;
      updates.edit_history = history;
    }

    const { data, error } = await supabaseAdmin
      .from('feedback')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: 'Failed to update review' });
    await recordAuditLog(supabaseAdmin, req.admin, 'REVIEW_MODERATED', 'feedback', data.id, {
      status: data.status,
    });
    return res.json({ review: data });
  });

  router.delete('/reviews/:id', auth, managerOrOwner, async (req, res) => {
    const { data: existing } = await supabaseAdmin
      .from('feedback')
      .select('id, restaurant_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Review not found' });
    if (!canAdminAccessRestaurant(req.admin, existing.restaurant_id)) {
      return res.status(403).json({ error: 'Forbidden: you do not have access to this restaurant' });
    }

    const { error } = await supabaseAdmin.from('feedback').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete review' });
    await recordAuditLog(supabaseAdmin, req.admin, 'REVIEW_DELETED', 'feedback', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 7. REPORTS & ANALYTICS + CSV EXPORT ---
  async function buildReport(period, scope) {
    const { isoDate: todayIst } = getIstNowParts();
    const daysBack = period === 'monthly' ? 30 : period === 'weekly' ? 7 : 1;
    const cutoffDate = new Date(`${todayIst}T00:00:00Z`);
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - (daysBack - 1));
    const cutoffStr = cutoffDate.toISOString().slice(0, 10);

    let ordersQuery = supabaseAdmin
      .from('orders')
      .select('*')
      .gte('ist_order_date', cutoffStr)
      .order('created_at', { ascending: false });
    ordersQuery = applyScope(ordersQuery, scope);

    let productsQuery = supabaseAdmin
      .from('products')
      .select('id, category_id, restaurant_id, categories(name)');
    productsQuery = applyScope(productsQuery, scope);

    const [{ data: orders }, { data: orderItems }, { data: products }] = await Promise.all([
      ordersQuery,
      supabaseAdmin
        .from('order_items')
        .select('order_id, product_id, product_name_snapshot, quantity, line_total'),
      productsQuery,
    ]);

    const list = orders || [];
    const orderIds = new Set(list.map((o) => o.id));
    const nonCancelled = list.filter((o) => o.order_status !== 'CANCELLED');
    const cancelled = list.filter((o) => o.order_status === 'CANCELLED');

    const revenue = nonCancelled.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const totalOrders = list.length;
    const avgOrderValue = nonCancelled.length > 0 ? revenue / nonCancelled.length : 0;

    const prodCatMap = {};
    for (const p of products || []) {
      prodCatMap[p.id] = p.categories?.name || 'Uncategorized';
    }

    const cancelledIds = new Set(cancelled.map((o) => o.id));
    const prodAgg = {};
    const catAgg = {};

    for (const item of orderItems || []) {
      if (!orderIds.has(item.order_id) || cancelledIds.has(item.order_id)) continue;
      const pName = item.product_name_snapshot;
      if (!prodAgg[pName]) prodAgg[pName] = { name: pName, quantity: 0, revenue: 0 };
      prodAgg[pName].quantity += Number(item.quantity || 0);
      prodAgg[pName].revenue += Number(item.line_total || 0);

      const cName = prodCatMap[item.product_id] || 'Other';
      if (!catAgg[cName]) catAgg[cName] = { category: cName, quantity: 0, revenue: 0 };
      catAgg[cName].quantity += Number(item.quantity || 0);
      catAgg[cName].revenue += Number(item.line_total || 0);
    }

    const paymentSummary = { UPI: 0, Cash: 0, PENDING: 0, PAID: 0 };
    for (const o of list) {
      if (paymentSummary[o.payment_preference] !== undefined) {
        paymentSummary[o.payment_preference] += Number(o.total_amount || 0);
      }
      if (o.payment_status === 'PENDING') paymentSummary.PENDING += 1;
      if (o.payment_status === 'PAID') paymentSummary.PAID += 1;
    }

    const prepDurations = list
      .filter((o) => o.actual_prep_seconds !== null && o.actual_prep_seconds !== undefined)
      .map((o) => Number(o.actual_prep_seconds));
    const avgPrepMinutes =
      prepDurations.length > 0
        ? Number(
            (prepDurations.reduce((a, b) => a + b, 0) / prepDurations.length / 60).toFixed(1)
          )
        : null;
    const completedWithin15Min = prepDurations.filter((s) => s <= 15 * 60).length;
    const exceeding15Min = prepDurations.filter((s) => s > 15 * 60).length;

    return {
      period,
      fromIstDate: cutoffStr,
      toIstDate: todayIst,
      revenue,
      totalOrders,
      completedCount: list.filter(
        (o) => o.order_status === 'COMPLETED' || o.order_status === 'COLLECTED'
      ).length,
      cancelledCount: cancelled.length,
      cancellationRate:
        totalOrders > 0 ? Number(((cancelled.length / totalOrders) * 100).toFixed(1)) : 0,
      avgOrderValue: Number(avgOrderValue.toFixed(2)),
      prepPerformance: {
        measuredOrders: prepDurations.length,
        avgPrepMinutes,
        completedWithin15Min,
        exceeding15Min,
      },
      bestSellingProducts: Object.values(prodAgg).sort((a, b) => b.quantity - a.quantity),
      categoryPopularity: Object.values(catAgg).sort((a, b) => b.quantity - a.quantity),
      paymentSummary,
      orders: list,
    };
  }

  router.get('/reports', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';
    const report = await buildReport(period, scope);
    return res.json(report);
  });

  router.get('/reports/export.csv', auth, async (req, res) => {
    const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
    if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';
    const report = await buildReport(period, scope);

    const header = [
      'Order Code',
      'IST Date',
      'Customer Name',
      'Mobile',
      'Status',
      'Payment Method',
      'Payment Status',
      'Total INR',
    ].join(',');

    const rows = report.orders.map((o) =>
      [
        o.order_code,
        o.ist_order_date,
        `"${String(o.customer_name || '').replace(/"/g, '""')}"`,
        o.customer_mobile,
        o.order_status,
        o.payment_preference,
        o.payment_status,
        o.total_amount,
      ].join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="srn-report-${period}-${report.toIstDate}.csv"`
    );
    return res.send([header, ...rows].join('\n'));
  });

  // --- 8. ADMIN SETTINGS, BUSINESS CONTACT, STAFF & AUDIT LOGS ---
  function normalizeIndianMobile(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
  }

  router.get('/settings/contact', auth, async (req, res) => {
    const target = await resolveTargetRestaurant(req.admin, req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });
    const restaurantId = target.restaurantId;

    const { data: rest } = restaurantId
      ? await supabaseAdmin
          .from('restaurants')
          .select('id, name, contact_number, secondary_contact_number, is_demo_contact')
          .eq('id', restaurantId)
          .maybeSingle()
      : { data: null };

    const { data: settings } = await supabaseAdmin
      .from('business_settings')
      .select('contact_number, secondary_contact_number, is_demo_contact, updated_at')
      .eq(restaurantId ? 'restaurant_id' : 'id', restaurantId || 'default')
      .maybeSingle();

    const source = rest || settings;
    return res.json({
      restaurantId,
      contact: {
        primary: source?.contact_number || '9000000000',
        secondary: source?.secondary_contact_number || '',
        isDemoContact: source?.is_demo_contact ?? true,
      },
    });
  });

  router.put('/settings/contact', auth, managerOrOwner, async (req, res) => {
    const target = await resolveTargetRestaurant(req.admin, req.body?.restaurantId || req.query.restaurantId);
    if (target.errorStatus) return res.status(target.errorStatus).json({ error: target.error });
    const restaurantId = target.restaurantId;

    const primary = normalizeIndianMobile(req.body?.primary);
    const rawSecondary = String(req.body?.secondary || '').trim();
    const secondary = rawSecondary ? normalizeIndianMobile(rawSecondary) : null;

    if (!/^[6-9]\d{9}$/.test(primary)) {
      return res.status(400).json({
        error: 'Primary contact must be a valid 10-digit Indian mobile number.',
      });
    }
    if (secondary && !/^[6-9]\d{9}$/.test(secondary)) {
      return res.status(400).json({
        error: 'Secondary contact must be a valid 10-digit Indian mobile number.',
      });
    }

    const isDemo = primary === '9000000000';
    if (restaurantId) {
      await supabaseAdmin
        .from('restaurants')
        .update({
          contact_number: primary,
          secondary_contact_number: secondary,
          is_demo_contact: isDemo,
          updated_at: new Date().toISOString(),
        })
        .eq('id', restaurantId);
    }

    const { data, error } = await supabaseAdmin
      .from('business_settings')
      .upsert(
        {
          id: restaurantId || 'default',
          ...(restaurantId ? { restaurant_id: restaurantId } : {}),
          contact_number: primary,
          secondary_contact_number: secondary,
          is_demo_contact: isDemo,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('contact_number, secondary_contact_number, is_demo_contact')
      .single();

    if (error || !data) {
      return res.status(500).json({ error: 'Failed to save contact details' });
    }

    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'BUSINESS_CONTACT_UPDATED',
      'business_settings',
      restaurantId || 'default',
      { primary, secondary, restaurantId }
    );

    return res.json({
      restaurantId,
      contact: {
        primary: data.contact_number,
        secondary: data.secondary_contact_number || '',
        isDemoContact: data.is_demo_contact,
      },
    });
  });

  router.get('/settings/audit-logs', auth, async (_req, res) => {
    const { data, error } = await supabaseAdmin
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return res.status(500).json({ error: 'Failed to load audit logs' });
    return res.json({
      logs: (data || []).map((l) => ({
        ...l,
        istCreatedAt: formatIstDateTime(l.created_at),
      })),
    });
  });

  // --- 8b. HOMEPAGE HERO SPOTLIGHT CONFIG (Daily Famous Food CTA & 3 Hero Images) ---
  router.get('/settings/hero', auth, async (_req, res) => {
    const { data } = await supabaseAdmin
      .from('business_settings')
      .select('special_holidays')
      .eq('id', 'hero_config')
      .maybeSingle();

    const heroConfig =
      data?.special_holidays &&
      typeof data.special_holidays === 'object' &&
      !Array.isArray(data.special_holidays)
        ? data.special_holidays
        : null;

    return res.json({ heroConfig });
  });

  router.put('/settings/hero', auth, managerOrOwner, async (req, res) => {
    const body = req.body?.heroConfig || req.body || {};
    const heroConfig = {
      topBadge1: String(body.topBadge1 || 'Snacks • Refresh • Nibbles').trim(),
      topBadge2: String(body.topBadge2 || 'Estimated Prep: 10–15 mins').trim(),
      headlineLine1: String(body.headlineLine1 || 'BIG FLAVOURS.').trim(),
      headlineLine2: String(body.headlineLine2 || 'BOLD REFRESHMENT.').trim(),
      heroDescription: String(
        body.heroDescription ||
          'Freshly pressed refreshments, street-style snacks and bold flavours, prepared fresh for collection at VIT-AP Main Gate.'
      ).trim(),
      exploreButtonText: String(body.exploreButtonText || 'Explore Restaurants').trim(),
      ctaText: String(body.ctaText || 'Order Sugarcane • ₹30').trim(),
      ctaLink: String(body.ctaLink || '/menu?category=sugarcane-juice').trim(),
      cards: Array.isArray(body.cards)
        ? body.cards.slice(0, 3).map((c) => ({
            badge: String(c?.badge || '').trim(),
            subtitle: String(c?.subtitle || '').trim(),
            title: String(c?.title || '').trim(),
            priceLabel: String(c?.priceLabel || '').trim(),
            imageUrl: String(c?.imageUrl || '').trim(),
            link: String(c?.link || '').trim(),
            productId: String(c?.productId || '').trim(),
          }))
        : [],
    };

    const { error } = await supabaseAdmin
      .from('business_settings')
      .upsert(
        {
          id: 'hero_config',
          restaurant_id: null,
          special_holidays: heroConfig,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

    if (error) {
      return res.status(500).json({ error: error.message || 'Failed to save hero configuration' });
    }

    await recordAuditLog(supabaseAdmin, req.admin, 'HERO_CONFIG_UPDATED', 'business_settings', 'hero_config', {
      ctaText: heroConfig.ctaText,
    });

    return res.json({ heroConfig });
  });

  router.post('/settings/hero/image', auth, managerOrOwner, upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Image file is required' });
      }
      const ext = req.file.mimetype.split('/')[1] || 'png';
      const filePath = `hero/hero-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabaseAdmin.storage
        .from('product-images')
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: true,
        });

      if (uploadErr) {
        return res.status(500).json({ error: uploadErr.message || 'Hero image upload failed' });
      }

      const { data: urlData } = supabaseAdmin.storage
        .from('product-images')
        .getPublicUrl(filePath);

      return res.status(201).json({
        imagePath: filePath,
        imageUrl: urlData?.publicUrl || null,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Hero image upload failed' });
    }
  });

  const createAdminSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required (min 2 characters)'),
    email: z.string().trim().email('Valid email address is required'),
    mobile: z.string().trim().max(15).optional().nullable(),
    password: z.string().min(10, 'Password must be at least 10 characters'),
    assignedRestaurantIds: z.array(z.string().uuid()).optional().default([]),
  });

  const updateAdminSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').optional(),
    email: z.string().trim().email('Valid email address is required').optional(),
    mobile: z.string().trim().max(15).optional().nullable(),
    isActive: z.boolean().optional(),
    assignedRestaurantIds: z.array(z.string().uuid()).optional(),
  });

  const formatAdminMember = (row, assignmentsByAdmin = {}) => {
    const isOwner = row.role === 'owner';
    const assigned = assignmentsByAdmin[row.id] || [];
    return {
      ...row,
      role: isOwner ? 'owner' : 'admin',
      accountType: isOwner ? 'OWNER' : 'ADMIN',
      isOwner,
      mobile: row.mobile || '',
      assignedRestaurantIds: isOwner ? [] : assigned.map((r) => r.id),
      assignedRestaurants: isOwner ? [] : assigned,
      istCreatedAt: row.created_at ? formatIstDateTime(row.created_at) : null,
      istLastLoginAt: row.last_login_at ? formatIstDateTime(row.last_login_at) : null,
    };
  };

  async function loadAssignmentsMap() {
    const { data } = await supabaseAdmin
      .from('admin_restaurant_assignments')
      .select('admin_id, restaurant_id, restaurants(id, name, slug, is_active)');
    const map = {};
    for (const row of data || []) {
      if (!map[row.admin_id]) map[row.admin_id] = [];
      if (row.restaurants) {
        map[row.admin_id].push(row.restaurants);
      } else if (row.restaurant_id) {
        map[row.admin_id].push({ id: row.restaurant_id });
      }
    }
    return map;
  }

  async function syncAdminAssignments(adminId, restaurantIds) {
    const { error: delErr } = await supabaseAdmin
      .from('admin_restaurant_assignments')
      .delete()
      .eq('admin_id', adminId);
    if (delErr) {
      throw new Error(delErr.message || 'Failed to clear previous restaurant assignments');
    }
    const uniqueIds = Array.from(new Set((restaurantIds || []).filter(Boolean)));
    if (uniqueIds.length > 0) {
      const { error: insErr } = await supabaseAdmin
        .from('admin_restaurant_assignments')
        .insert(
          uniqueIds.map((rid) => ({
            admin_id: adminId,
            restaurant_id: rid,
          }))
        );
      if (insErr) {
        throw new Error(insErr.message || 'Failed to save restaurant assignments');
      }
    }
    return uniqueIds;
  }

  router.get('/settings/staff', auth, async (_req, res) => {
    const [{ data, error }, assignmentsMap] = await Promise.all([
      supabaseAdmin
        .from('admin_users')
        .select('id, email, full_name, role, is_active, last_login_at, created_at')
        .order('created_at', { ascending: true }),
      loadAssignmentsMap(),
    ]);
    if (error) return res.status(500).json({ error: 'Failed to load admin accounts' });
    const list = (data || [])
      .map((r) => formatAdminMember(r, assignmentsMap))
      .sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
    return res.json({ staff: list });
  });

  router.post('/settings/staff', auth, requireOwner, async (req, res) => {
    if (req.body?.role && String(req.body.role).toLowerCase() === 'owner') {
      return res.status(403).json({ error: 'Cannot create a second Owner account' });
    }

    const parsed = createAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid admin account payload',
      });
    }

    const email = parsed.data.email.toLowerCase();
    const { data: existing } = await supabaseAdmin
      .from('admin_users')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      return res.status(409).json({ error: 'An admin account with this email already exists' });
    }

    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
    });

    const basePayload = {
      email,
      full_name: parsed.data.fullName,
      role: 'admin',
      is_active: true,
      password_hash: passwordHash,
    };
    if (parsed.data.mobile?.trim()) {
      basePayload.mobile = parsed.data.mobile.trim();
    }

    const selectCols = 'id, email, full_name, role, is_active, last_login_at, created_at';
    let insertRes = await supabaseAdmin
      .from('admin_users')
      .insert(basePayload)
      .select(selectCols)
      .single();

    if (insertRes.error && (insertRes.error.code === 'PGRST204' || insertRes.error.code === '42703')) {
      const { mobile: _m, ...withoutMobile } = basePayload;
      insertRes = await supabaseAdmin
        .from('admin_users')
        .insert(withoutMobile)
        .select(selectCols)
        .single();
    }

    if (insertRes.error && insertRes.error.code === '23514') {
      // Fallback if DB migration 010 has not yet updated the legacy role check constraint
      const { mobile: _m, ...withoutMobile } = basePayload;
      insertRes = await supabaseAdmin
        .from('admin_users')
        .insert({ ...withoutMobile, role: 'staff' })
        .select(selectCols)
        .single();
    }

    if (insertRes.error || !insertRes.data) {
      return res.status(400).json({ error: insertRes.error?.message || 'Failed to create admin account' });
    }

    const assignedIds = await syncAdminAssignments(
      insertRes.data.id,
      parsed.data.assignedRestaurantIds,
      req.admin.id
    );
    const assignmentsMap = await loadAssignmentsMap();

    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'ADMIN_ACCOUNT_CREATED',
      'admin_users',
      insertRes.data.id,
      {
        email: insertRes.data.email,
        fullName: insertRes.data.full_name,
        accountType: 'ADMIN',
        assignedRestaurantIds: assignedIds,
      }
    );

    return res.status(201).json({
      staffMember: formatAdminMember(insertRes.data, assignmentsMap),
    });
  });

  router.patch(
    '/settings/staff/:id',
    auth,
    requireOwner,
    async (req, res) => {
      if (req.body?.role !== undefined) {
        return res.status(403).json({
          error: 'Forbidden: account type and ownership cannot be changed',
        });
      }

      const { data: target } = await supabaseAdmin
        .from('admin_users')
        .select('id, email, full_name, role, is_active')
        .eq('id', req.params.id)
        .maybeSingle();

      if (!target) {
        return res.status(404).json({ error: 'Admin account not found' });
      }

      const parsed = updateAdminSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid admin update payload',
        });
      }

      if (target.role === 'owner' && parsed.data.isActive === false) {
        return res.status(403).json({ error: 'Owner account cannot be deactivated' });
      }

      const updates = { updated_at: new Date().toISOString() };
      if (parsed.data.fullName !== undefined) updates.full_name = parsed.data.fullName;
      if (parsed.data.mobile !== undefined) updates.mobile = parsed.data.mobile?.trim() || null;
      if (parsed.data.isActive !== undefined) updates.is_active = Boolean(parsed.data.isActive);
      if (parsed.data.email !== undefined) {
        const nextEmail = parsed.data.email.toLowerCase();
        if (nextEmail !== target.email) {
          const { data: dup } = await supabaseAdmin
            .from('admin_users')
            .select('id')
            .eq('email', nextEmail)
            .maybeSingle();
          if (dup) {
            return res.status(409).json({ error: 'Another admin account already uses this email' });
          }
          updates.email = nextEmail;
        }
      }

      const { data, error } = await supabaseAdmin
        .from('admin_users')
        .update(updates)
        .eq('id', req.params.id)
        .select('id, email, full_name, role, is_active, last_login_at, created_at')
        .single();

      if (error || !data) return res.status(400).json({ error: 'Failed to update admin account' });

      if (parsed.data.assignedRestaurantIds !== undefined && target.role !== 'owner') {
        await syncAdminAssignments(data.id, parsed.data.assignedRestaurantIds, req.admin.id);
      }
      const assignmentsMap = await loadAssignmentsMap();

      await recordAuditLog(supabaseAdmin, req.admin, 'ADMIN_ACCOUNT_UPDATED', 'admin_users', data.id, {
        ...updates,
        ...(parsed.data.assignedRestaurantIds !== undefined
          ? { assignedRestaurantIds: parsed.data.assignedRestaurantIds }
          : {}),
      });
      return res.json({ staffMember: formatAdminMember(data, assignmentsMap) });
    }
  );

  router.delete(
    '/settings/staff/:id',
    auth,
    requireOwner,
    async (req, res) => {
      const { data: target } = await supabaseAdmin
        .from('admin_users')
        .select('id, email, full_name, role')
        .eq('id', req.params.id)
        .maybeSingle();

      if (!target) {
        return res.status(404).json({ error: 'Admin account not found' });
      }

      if (target.role === 'owner' || target.id === req.admin.id) {
        return res.status(403).json({ error: 'Owner account cannot be removed' });
      }

      const { error } = await supabaseAdmin
        .from('admin_users')
        .delete()
        .eq('id', req.params.id);

      if (error) {
        return res.status(400).json({ error: 'Failed to remove admin account' });
      }

      await recordAuditLog(
        supabaseAdmin,
        req.admin,
        'ADMIN_ACCOUNT_REMOVED',
        'admin_users',
        target.id,
        { email: target.email, fullName: target.full_name }
      );
      return res.json({ removedId: target.id });
    }
  );

  return router;
}
