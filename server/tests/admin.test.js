import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import argon2 from 'argon2';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { evaluateBusinessStatus } from '../src/utils/businessHours.js';
import { calculateOrderPrepEstimateMinutes } from '../src/utils/prepEstimate.js';
import { computePrepTiming, sanitizeOrderForCustomer } from '../src/utils/prepTiming.js';
import { signSessionToken } from '../src/utils/session.js';

const TEST_JWT_SECRET =
  'test-secret-key-for-srn-foodscape-phase-3-at-least-64-characters-long';

async function createAdminMockSupabase() {
  const ownerHash = await argon2.hash('OwnerStrongPass123!', { type: argon2.argon2id });
  const staffHash = await argon2.hash('StaffStrongPass123!', { type: argon2.argon2id });

  const ownerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const staffId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const orderId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const paymentId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  const db = {
    admin_users: [
      {
        id: ownerId,
        email: 'owner@srnfoodscape.in',
        full_name: 'Owner Admin',
        role: 'owner',
        is_active: true,
        password_hash: ownerHash,
      },
      {
        id: staffId,
        email: 'staff@srnfoodscape.in',
        full_name: 'Kitchen Staff',
        role: 'staff',
        is_active: true,
        password_hash: staffHash,
      },
    ],
    orders: [
      {
        id: orderId,
        order_code: 'SRN-20261202-0001',
        customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        customer_name: 'Test Customer',
        customer_mobile: '9876543210',
        pickup_location: 'VIT-AP Main Gate',
        payment_preference: 'UPI',
        payment_status: 'PENDING',
        order_status: 'PENDING',
        subtotal: 198,
        total_amount: 198,
        ist_order_date: '2026-12-02',
        created_at: new Date().toISOString(),
      },
    ],
    order_items: [
      {
        id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        order_id: orderId,
        product_id: '11111111-1111-4111-8111-111111111111',
        product_name_snapshot: 'Peri-Peri Crunch Fries',
        unit_base_price: 99,
        addons_snapshot: [],
        unit_final_price: 99,
        quantity: 2,
        line_total: 198,
      },
    ],
    payments: [
      {
        id: paymentId,
        order_id: orderId,
        customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        method: 'UPI',
        status: 'PENDING',
        amount: 198,
        created_at: new Date().toISOString(),
      },
    ],
    products: [],
    categories: [],
    restaurants: [{ id: '99999999-9999-4999-8999-999999999999', name: 'SRN FOODSCAPE', slug: 'srn-foodscape', is_default: true, is_active: true }],
    daily_order_counters: [{ order_date: '2026-12-02', last_seq: 1, reset_generation: 0 }],
    admin_audit_logs: [],
    admin_notifications: [
      {
        id: '12345678-1234-4123-8123-123456789012',
        order_id: orderId,
        order_code: 'SRN-20261202-0001',
        customer_name: 'Test Customer',
        total_amount: 198,
        notification_type: 'NEW_ORDER',
        title: 'New Order SRN-20261202-0001',
        message: 'Test Customer placed an order for INR 198',
        is_read: false,
        created_at: new Date().toISOString(),
      },
    ],
  };

  function makeQuery(table) {
    const state = { table, filters: [], action: 'select', payload: null };
    const builder = {
      select() { return builder; },
      insert(payload) { state.action = 'insert'; state.payload = payload; return builder; },
      update(payload) { state.action = 'update'; state.payload = payload; return builder; },
      upsert(payload) { state.action = 'upsert'; state.payload = payload; return builder; },
      delete() { state.action = 'delete'; return builder; },
      eq(col, val) { state.filters.push((r) => r[col] === val); return builder; },
      in(col, vals) { state.filters.push((r) => vals.includes(r[col])); return builder; },
      gte() { return builder; },
      lte() { return builder; },
      order() { return builder; },
      limit() { return builder; },
      async maybeSingle() {
        const res = await builder.exec();
        return { data: res.data?.[0] || null, error: res.error };
      },
      async single() {
        const res = await builder.exec();
        return { data: res.data?.[0] || null, error: res.data?.[0] ? null : { message: 'Not found' } };
      },
      then(resolve, reject) { return builder.exec().then(resolve, reject); },
      async exec() {
        const rows = db[state.table] || [];
        const match = (r) => state.filters.every((fn) => fn(r));
        if (state.action === 'insert') {
          const arr = Array.isArray(state.payload) ? state.payload : [state.payload];
          const inserted = arr.map((item) => {
            const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item };
            rows.push(row);
            return row;
          });
          return { data: inserted, error: null };
        }
        if (state.action === 'update') {
          const updated = [];
          for (const r of rows) {
            if (match(r)) {
              Object.assign(r, state.payload);
              updated.push(r);
            }
          }
          return { data: updated, error: null };
        }
        if (state.action === 'upsert') {
          const item = state.payload;
          const existing = rows.find(
            (r) =>
              (r.order_date && r.order_date === item.order_date) ||
              (r.id && r.id === item.id)
          );
          if (existing) {
            Object.assign(existing, item);
            return { data: [existing], error: null };
          }
          rows.push(item);
          return { data: [item], error: null };
        }
        let matched = rows.filter(match);
        if (state.table === 'orders') {
          matched = matched.map((o) => ({
            ...o,
            order_items: db.order_items.filter((oi) => oi.order_id === o.id),
          }));
        }
        if (state.table === 'payments') {
          matched = matched.map((p) => ({
            ...p,
            orders: db.orders.find((o) => o.id === p.order_id) || null,
          }));
        }
        return { data: matched, error: null };
      },
    };
    return builder;
  }

  return {
    db,
    paymentId,
    from: (table) => makeQuery(table),
  };
}

test('Admin authentication, RBAC, order transitions, payment verification & counter reset', async () => {
  const mockSupabase = await createAdminMockSupabase();
  const app = createApp({
    supabaseAdmin: mockSupabase,
    jwtSecret: TEST_JWT_SECRET,
  });

  // 1. Unauthenticated admin endpoints blocked
  const unauth = await request(app).get('/api/admin/dashboard');
  assert.equal(unauth.status, 401);

  // 2. Customer JWT cannot access admin endpoints
  const customerToken = signSessionToken(
    { customerId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', name: 'Customer' },
    TEST_JWT_SECRET
  );
  const custAttempt = await request(app)
    .get('/api/admin/dashboard')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(custAttempt.status, 401);

  // 3. Staff login & RBAC check
  const staffAgent = request.agent(app);
  const staffLogin = await staffAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  assert.equal(staffLogin.status, 200);
  assert.equal(staffLogin.body.admin.role, 'staff');

  // Staff cannot reset daily counter (requires owner/manager)
  const staffReset = await staffAgent.post('/api/admin/counter/reset').send({ confirm: true });
  assert.equal(staffReset.status, 403);

  // 4. Owner login & KPI dashboard
  const ownerAgent = request.agent(app);
  const ownerLogin = await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });
  assert.equal(ownerLogin.status, 200);

  const dash = await ownerAgent.get('/api/admin/dashboard');
  assert.equal(dash.status, 200);
  assert.equal(dash.body.kpis.totalOrders, 1);

  // 5. Simplified order status transitions (reject PREPARING, allow COMPLETED, payment stays PENDING)
  const invalidJump = await ownerAgent
    .patch('/api/admin/orders/SRN-20261202-0001/status')
    .send({ status: 'PREPARING' });
  assert.equal(invalidJump.status, 400);

  const completeOrder = await ownerAgent
    .patch('/api/admin/orders/SRN-20261202-0001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(completeOrder.status, 200);
  assert.equal(completeOrder.body.order.order_status, 'COMPLETED');
  // Payment status remains independent!
  assert.equal(completeOrder.body.order.payment_status, 'PENDING');

  // Cannot transition after COMPLETED
  const secondTransition = await ownerAgent
    .patch('/api/admin/orders/SRN-20261202-0001/status')
    .send({ status: 'CANCELLED' });
  assert.equal(secondTransition.status, 400);

  // Admin notifications: customer blocked (401), admin reads & marks as read
  const custNotifAttempt = await request(app)
    .get('/api/admin/notifications')
    .set('Authorization', `Bearer ${customerToken}`);
  assert.equal(custNotifAttempt.status, 401);

  const notifList = await ownerAgent.get('/api/admin/notifications');
  assert.equal(notifList.status, 200);
  assert.equal(notifList.body.unreadCount, 1);

  const markRead = await ownerAgent.patch(
    `/api/admin/notifications/${notifList.body.notifications[0].id}/read`
  );
  assert.equal(markRead.status, 200);
  assert.equal(markRead.body.notification.is_read, true);

  // 6. Payment verification (PENDING -> PAID)
  const verifyPay = await ownerAgent
    .post(`/api/admin/payments/${mockSupabase.paymentId}/verify`)
    .send({ note: 'UPI verified at gate' });
  assert.equal(verifyPay.status, 200);
  assert.equal(verifyPay.body.payment.status, 'PAID');
  assert.ok(mockSupabase.db.admin_audit_logs.length >= 2);

  // 7. Daily counter reset requires confirmation
  const badReset = await ownerAgent.post('/api/admin/counter/reset').send({});
  assert.equal(badReset.status, 400);
  const okReset = await ownerAgent.post('/api/admin/counter/reset').send({ confirm: true });
  assert.equal(okReset.status, 200);
  assert.equal(okReset.body.lastSeq, 0);
  assert.equal(okReset.body.resetGeneration, 1);
  assert.equal(mockSupabase.db.orders.length, 1); // historical order preserved
});

test('Business hours evaluation in Asia/Kolkata', () => {
  const closedStatus = evaluateBusinessStatus([], {
    manual_override: 'FORCE_CLOSED',
    closure_reason: 'Maintenance',
  });
  assert.equal(closedStatus.isOpen, false);
  assert.equal(closedStatus.reason, 'Maintenance');

  const openStatus = evaluateBusinessStatus([], { manual_override: 'FORCE_OPEN' });
  assert.equal(openStatus.isOpen, true);
});

test('Preparation timer, 10m/15m warnings, actual duration & internal note isolation', async () => {
  const now = new Date('2026-12-02T12:20:00Z');
  const start8mAgo = new Date(now.getTime() - 8 * 60 * 1000).toISOString();
  const start11mAgo = new Date(now.getTime() - 11 * 60 * 1000).toISOString();
  const start17mAgo = new Date(now.getTime() - 17 * 60 * 1000).toISOString();

  assert.equal(
    computePrepTiming({ order_status: 'PREPARING', preparation_started_at: start8mAgo }, now).warningLevel,
    'NORMAL'
  );
  assert.equal(
    computePrepTiming({ order_status: 'PREPARING', preparation_started_at: start11mAgo }, now).warningLevel,
    'APPROACHING'
  );
  const delayed = computePrepTiming(
    { order_status: 'PREPARING', preparation_started_at: start17mAgo },
    now
  );
  assert.equal(delayed.warningLevel, 'DELAYED');
  assert.equal(delayed.isOverTarget, true);

  // Customer sanitization strips internal_delay_reason
  const sanitized = sanitizeOrderForCustomer({
    id: 'ord-1',
    order_status: 'COMPLETED',
    delay_notice: 'Ready at counter',
    internal_delay_reason: 'Staff shortage in kitchen',
    created_at: now.toISOString(),
  });
  assert.equal(sanitized.internal_delay_reason, undefined);
  assert.equal(sanitized.delay_notice, 'Ready at counter');
  assert.equal(sanitized.customerStatusLabel, 'ORDER COMPLETED');

  // Admin estimate update & simplified COMPLETED transition
  const mockSupabase = await createAdminMockSupabase();
  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });
  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  const estRes = await ownerAgent
    .patch('/api/admin/orders/SRN-20261202-0001/estimate')
    .send({
      estimatedMinMinutes: 12,
      estimatedMaxMinutes: 18,
      delayNotice: 'Fresh batch pressing',
      internalDelayReason: 'Cane machine cleaning',
    });
  assert.equal(estRes.status, 200);
  assert.equal(estRes.body.order.estimated_prep_max_minutes, 18);

  const completeRes = await ownerAgent
    .patch('/api/admin/orders/SRN-20261202-0001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.order.order_status, 'COMPLETED');
  assert.equal(completeRes.body.order.payment_status, 'PENDING');
});

test('Item-wise order preparation estimate calculation (parallel + batch quantities)', () => {
  // Parallel items: Salt Soda (2m) + Egg Masala (10m) => 10m
  assert.equal(
    calculateOrderPrepEstimateMinutes([
      { prepTimeMins: 2, quantity: 1 },
      { prepTimeMins: 10, quantity: 1 },
    ]),
    10
  );

  // Multiple quantities: 3x Egg Masala (10m) => 10 + ceil(2 * 10 * 0.25) = 15m
  assert.equal(
    calculateOrderPrepEstimateMinutes([{ prepTimeMins: 10, quantity: 3 }]),
    15
  );

  // Configurable buffer
  assert.equal(
    calculateOrderPrepEstimateMinutes(
      [{ prepTimeMins: 3, quantity: 1 }],
      { quantityIncrementRatio: 0.25, additionalBufferMinutes: 2, minMinutes: 1, maxMinutes: 120 }
    ),
    5
  );
});

test('Admin business contact settings update & public storefront sync', async () => {
  const mockSupabase = await createAdminMockSupabase();
  mockSupabase.db.business_settings = [
    { id: 'default', contact_number: '9000000000', secondary_contact_number: null, is_demo_contact: true },
  ];
  mockSupabase.db.business_hours = [];
  mockSupabase.db.offers = [];
  mockSupabase.db.announcements = [];

  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });

  // Staff cannot update contact settings
  const staffAgent = request.agent(app);
  await staffAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  const staffAttempt = await staffAgent
    .put('/api/admin/settings/contact')
    .send({ primary: '9876543210' });
  assert.equal(staffAttempt.status, 403);

  // Owner updates & normalizes Indian mobile
  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  const badPhone = await ownerAgent
    .put('/api/admin/settings/contact')
    .send({ primary: '12345' });
  assert.equal(badPhone.status, 400);

  const okPhone = await ownerAgent
    .put('/api/admin/settings/contact')
    .send({ primary: '+91 98765 43210', secondary: '9123456789' });
  assert.equal(okPhone.status, 200);
  assert.equal(okPhone.body.contact.primary, '9876543210');
  assert.equal(okPhone.body.contact.isDemoContact, false);

  // Storefront status reflects updated number immediately
  const storeRes = await request(app).get('/api/store/status');
  assert.equal(storeRes.status, 200);
  assert.equal(storeRes.body.contact.primary, '9876543210');
  assert.equal(storeRes.body.contact.isDemoContact, false);
});
