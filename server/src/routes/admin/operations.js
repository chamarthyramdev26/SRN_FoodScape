import argon2 from 'argon2';
import { Router } from 'express';
import { z } from 'zod';
import {
  recordAuditLog,
  requireAdminAuth,
  requireOwner,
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
});

const announcementSchema = z.object({
  title: z.string().trim().min(2),
  message: z.string().trim().min(4),
  type: z.enum(['OFFER', 'NEW_PRODUCT', 'CLOSURE', 'FESTIVAL', 'ORDERING']),
  displayMode: z.enum(['BANNER', 'STRIP', 'POPUP']),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export function createAdminOperationsRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);
  // Every authenticated Admin has full access to all operations modules
  const managerOrOwner = (_req, _res, next) => next();

  // --- 1. CUSTOMERS (never expose MPIN hashes or auth secrets) ---
  router.get('/customers', auth, async (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const [{ data: customers, error }, { data: orders }] = await Promise.all([
      supabaseAdmin
        .from('customers')
        .select('id, full_name, mobile, email, preferred_payment, created_at')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('orders')
        .select('id, customer_id, total_amount, order_status'),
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
    const { data, error } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .eq('customer_id', req.params.id)
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: 'Failed to load customer orders' });
    return res.json({
      orders: (data || []).map((o) => ({
        ...o,
        istFormattedTime: formatIstDateTime(o.created_at),
      })),
    });
  });

  // --- 2. OFFERS ---
  router.get('/offers', auth, async (_req, res) => {
    const { data, error } = await supabaseAdmin
      .from('offers')
      .select('*')
      .order('created_at', { ascending: false });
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
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to create offer' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'OFFER_CREATED', 'offers', data.id, {
      code: data.code,
    });
    return res.status(201).json({ offer: data });
  });

  router.patch('/offers/:id', auth, managerOrOwner, async (req, res) => {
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
    const { error } = await supabaseAdmin.from('offers').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete offer' });
    await recordAuditLog(supabaseAdmin, req.admin, 'OFFER_DELETED', 'offers', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 3. OPENING & CLOSING HOURS (Asia/Kolkata) ---
  router.get('/hours', auth, async (_req, res) => {
    const [{ data: hours }, { data: settings }] = await Promise.all([
      supabaseAdmin.from('business_hours').select('*').order('day_of_week'),
      supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);
    return res.json({
      hours: hours || [],
      settings: settings || { manual_override: 'AUTO', special_holidays: [] },
      liveStatus: evaluateBusinessStatus(hours || [], settings),
    });
  });

  router.put('/hours', auth, managerOrOwner, async (req, res) => {
    const { hours, manualOverride, closureReason, specialHolidays } = req.body || {};

    if (Array.isArray(hours)) {
      for (const h of hours) {
        await supabaseAdmin
          .from('business_hours')
          .update({
            is_open: Boolean(h.is_open),
            open_time: h.open_time,
            close_time: h.close_time,
            updated_at: new Date().toISOString(),
          })
          .eq('day_of_week', h.day_of_week);
      }
    }

    if (
      manualOverride !== undefined ||
      closureReason !== undefined ||
      specialHolidays !== undefined
    ) {
      const updates = { updated_at: new Date().toISOString() };
      if (['AUTO', 'FORCE_OPEN', 'FORCE_CLOSED'].includes(manualOverride)) {
        updates.manual_override = manualOverride;
      }
      if (closureReason !== undefined) updates.closure_reason = closureReason;
      if (Array.isArray(specialHolidays)) updates.special_holidays = specialHolidays;

      await supabaseAdmin
        .from('business_settings')
        .upsert({ id: 'default', ...updates }, { onConflict: 'id' });
    }

    const [{ data: updatedHours }, { data: updatedSettings }] = await Promise.all([
      supabaseAdmin.from('business_hours').select('*').order('day_of_week'),
      supabaseAdmin.from('business_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    await recordAuditLog(supabaseAdmin, req.admin, 'BUSINESS_HOURS_UPDATED', 'business_settings', 'default', {
      manualOverride: updatedSettings?.manual_override,
    });

    return res.json({
      hours: updatedHours || [],
      settings: updatedSettings,
      liveStatus: evaluateBusinessStatus(updatedHours || [], updatedSettings),
    });
  });

  // --- 4. ANNOUNCEMENTS ---
  router.get('/announcements', auth, async (_req, res) => {
    const { data, error } = await supabaseAdmin
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });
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
      })
      .select('*')
      .single();

    if (error || !data) {
      return res.status(400).json({ error: error?.message || 'Failed to publish announcement' });
    }
    await recordAuditLog(supabaseAdmin, req.admin, 'ANNOUNCEMENT_CREATED', 'announcements', data.id);
    return res.status(201).json({ announcement: data });
  });

  router.patch('/announcements/:id', auth, managerOrOwner, async (req, res) => {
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
    const { error } = await supabaseAdmin
      .from('announcements')
      .delete()
      .eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete announcement' });
    await recordAuditLog(supabaseAdmin, req.admin, 'ANNOUNCEMENT_DELETED', 'announcements', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 5. DAILY ORDER COUNTER (midnight IST reset + safe manual reset) ---
  router.get('/counter', auth, async (_req, res) => {
    const { isoDate: todayIst } = getIstNowParts();
    const { data } = await supabaseAdmin
      .from('daily_order_counters')
      .select('*')
      .eq('order_date', todayIst)
      .maybeSingle();

    return res.json({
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
    const { isoDate: todayIst } = getIstNowParts();
    const { data: existing } = await supabaseAdmin
      .from('daily_order_counters')
      .select('*')
      .eq('order_date', todayIst)
      .maybeSingle();

    const nextGen = (existing?.reset_generation || 0) + 1;
    const { data, error } = await supabaseAdmin
      .from('daily_order_counters')
      .upsert(
        {
          order_date: todayIst,
          last_seq: 0,
          reset_generation: nextGen,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'order_date' }
      )
      .select('*')
      .single();

    if (error) return res.status(500).json({ error: 'Failed to reset daily counter' });

    await recordAuditLog(supabaseAdmin, req.admin, 'DAILY_COUNTER_RESET', 'daily_order_counters', todayIst, {
      previousSeq: existing?.last_seq || 0,
      resetGeneration: nextGen,
    });

    return res.json({
      istDate: todayIst,
      lastSeq: data.last_seq,
      resetGeneration: data.reset_generation,
    });
  });

  // --- 6. REVIEWS MODERATION ---
  router.get('/reviews', auth, async (req, res) => {
    const { status, search } = req.query;
    let query = supabaseAdmin
      .from('feedback')
      .select('*, products(name), orders(order_code)')
      .order('created_at', { ascending: false });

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
    const { error } = await supabaseAdmin.from('feedback').delete().eq('id', req.params.id);
    if (error) return res.status(400).json({ error: 'Failed to delete review' });
    await recordAuditLog(supabaseAdmin, req.admin, 'REVIEW_DELETED', 'feedback', req.params.id);
    return res.json({ deleted: true });
  });

  // --- 7. REPORTS & ANALYTICS + CSV EXPORT ---
  async function buildReport(period) {
    const { isoDate: todayIst } = getIstNowParts();
    const daysBack = period === 'monthly' ? 30 : period === 'weekly' ? 7 : 1;
    const cutoffDate = new Date(`${todayIst}T00:00:00Z`);
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - (daysBack - 1));
    const cutoffStr = cutoffDate.toISOString().slice(0, 10);

    const [{ data: orders }, { data: orderItems }, { data: products }] = await Promise.all([
      supabaseAdmin
        .from('orders')
        .select('*')
        .gte('ist_order_date', cutoffStr)
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('order_items')
        .select('order_id, product_id, product_name_snapshot, quantity, line_total'),
      supabaseAdmin
        .from('products')
        .select('id, category_id, categories(name)'),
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
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';
    const report = await buildReport(period);
    return res.json(report);
  });

  router.get('/reports/export.csv', auth, async (req, res) => {
    const period = ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'daily';
    const report = await buildReport(period);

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

  router.get('/settings/contact', auth, async (_req, res) => {
    const { data: settings } = await supabaseAdmin
      .from('business_settings')
      .select('contact_number, secondary_contact_number, is_demo_contact, updated_at')
      .eq('id', 'default')
      .maybeSingle();

    return res.json({
      contact: {
        primary: settings?.contact_number || '9000000000',
        secondary: settings?.secondary_contact_number || '',
        isDemoContact: settings?.is_demo_contact ?? true,
      },
    });
  });

  router.put('/settings/contact', auth, managerOrOwner, async (req, res) => {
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
    const { data, error } = await supabaseAdmin
      .from('business_settings')
      .upsert(
        {
          id: 'default',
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
      'default',
      { primary, secondary }
    );

    return res.json({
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

  const createAdminSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required (min 2 characters)'),
    email: z.string().trim().email('Valid email address is required'),
    mobile: z.string().trim().max(15).optional().nullable(),
    password: z.string().min(10, 'Password must be at least 10 characters'),
  });

  const updateAdminSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').optional(),
    email: z.string().trim().email('Valid email address is required').optional(),
    mobile: z.string().trim().max(15).optional().nullable(),
    isActive: z.boolean().optional(),
  });

  const formatAdminMember = (row) => {
    const isOwner = row.role === 'owner';
    return {
      ...row,
      role: isOwner ? 'owner' : 'admin',
      accountType: isOwner ? 'OWNER' : 'ADMIN',
      isOwner,
      mobile: row.mobile || '',
      istCreatedAt: row.created_at ? formatIstDateTime(row.created_at) : null,
      istLastLoginAt: row.last_login_at ? formatIstDateTime(row.last_login_at) : null,
    };
  };

  router.get('/settings/staff', auth, async (_req, res) => {
    const { data, error } = await supabaseAdmin
      .from('admin_users')
      .select('id, email, full_name, role, is_active, last_login_at, created_at')
      .order('created_at', { ascending: true });
    if (error) return res.status(500).json({ error: 'Failed to load admin accounts' });
    const list = (data || [])
      .map(formatAdminMember)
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

    await recordAuditLog(
      supabaseAdmin,
      req.admin,
      'ADMIN_ACCOUNT_CREATED',
      'admin_users',
      insertRes.data.id,
      { email: insertRes.data.email, fullName: insertRes.data.full_name, accountType: 'ADMIN' }
    );

    return res.status(201).json({
      staffMember: formatAdminMember(insertRes.data),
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
      await recordAuditLog(supabaseAdmin, req.admin, 'ADMIN_ACCOUNT_UPDATED', 'admin_users', data.id, updates);
      return res.json({ staffMember: formatAdminMember(data) });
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
