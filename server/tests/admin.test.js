import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import argon2 from 'argon2';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { evaluateBusinessStatus } from '../src/utils/businessHours.js';
import { formatOrderCode, getIstDateKey, getOrderBusinessDate } from '../src/utils/istTime.js';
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
  const defaultRestaurantId = '99999999-9999-4999-8999-999999999999';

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
    admin_restaurant_assignments: [
      {
        id: '77777777-7777-4777-8777-777777777777',
        admin_id: staffId,
        restaurant_id: defaultRestaurantId,
      },
    ],
    orders: [
      {
        id: orderId,
        restaurant_id: defaultRestaurantId,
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
        restaurant_id: defaultRestaurantId,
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
    restaurants: [
      {
        id: defaultRestaurantId,
        name: 'SRN FOODSCAPE',
        slug: 'srn-foodscape',
        contact_number: '9000000000',
        address: 'VIT-AP Main Gate',
        is_default: true,
        is_active: true,
      },
    ],
    daily_order_counters: [
      { restaurant_id: defaultRestaurantId, order_date: '2026-12-02', last_seq: 1, reset_generation: 0 },
    ],
    business_hours: [],
    business_settings: [],
    offers: [],
    announcements: [],
    feedback: [],
    admin_audit_logs: [],
    admin_notifications: [
      {
        id: '12345678-1234-4123-8123-123456789012',
        restaurant_id: defaultRestaurantId,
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
      neq(col, val) { state.filters.push((r) => r[col] !== val); return builder; },
      in(col, vals) { state.filters.push((r) => vals.includes(r[col])); return builder; },
      or() { return builder; },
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
        if (state.action === 'delete') {
          const kept = [];
          const removed = [];
          for (const r of rows) {
            if (match(r)) removed.push(r);
            else kept.push(r);
          }
          db[state.table] = kept;
          return { data: removed, error: null };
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
        if (state.table === 'admin_restaurant_assignments') {
          matched = matched.map((a) => ({
            ...a,
            restaurants: db.restaurants.find((r) => r.id === a.restaurant_id) || null,
          }));
        }
        return { data: matched, error: null };
      },
    };
    return builder;
  }

  const storageFiles = [];

  return {
    db,
    paymentId,
    storageFiles,
    from: (table) => makeQuery(table),
    storage: {
      from: (_bucket) => ({
        list: async (prefix) => ({
          data: storageFiles
            .filter((f) => f.startsWith(`${prefix}/`))
            .map((f) => ({ name: f.slice(prefix.length + 1) })),
          error: null,
        }),
        upload: async (filePath) => {
          storageFiles.push(filePath);
          return { data: { path: filePath }, error: null };
        },
        remove: async (paths) => {
          for (const p of paths) {
            const idx = storageFiles.indexOf(p);
            if (idx >= 0) storageFiles.splice(idx, 1);
          }
          return { data: paths, error: null };
        },
        getPublicUrl: (filePath) => ({
          data: { publicUrl: `https://mock-storage.local/${filePath}` },
        }),
      }),
    },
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

  // 3. Admin login & equal operational module access check
  const staffAgent = request.agent(app);
  const staffLogin = await staffAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  assert.equal(staffLogin.status, 200);
  assert.equal(staffLogin.body.admin.role, 'admin');
  assert.equal(staffLogin.body.admin.accountType, 'ADMIN');
  assert.equal(staffLogin.body.admin.isOwner, false);

  // Admin cannot create, modify, deactivate, delete, or promote to Owner
  const nonOwnerCreate = await staffAgent.post('/api/admin/settings/staff').send({
    fullName: 'Another Admin',
    email: 'other@srnfoodscape.in',
    password: 'AnotherStrongPass123!',
  });
  assert.equal(nonOwnerCreate.status, 403);

  const ownerId = mockSupabase.db.admin_users[0].id;
  const staffId = staffLogin.body.admin.id;

  const nonOwnerModifyOwner = await staffAgent
    .patch(`/api/admin/settings/staff/${ownerId}`)
    .send({ fullName: 'Hacked Owner' });
  assert.equal(nonOwnerModifyOwner.status, 403);

  const nonOwnerPromoteSelf = await staffAgent
    .patch(`/api/admin/settings/staff/${staffId}`)
    .send({ role: 'owner' });
  assert.equal(nonOwnerPromoteSelf.status, 403);

  const nonOwnerDelete = await staffAgent.delete(`/api/admin/settings/staff/${ownerId}`);
  assert.equal(nonOwnerDelete.status, 403);

  // Every Admin has equal access to operational modules (including counter reset)
  const staffReset = await staffAgent.post('/api/admin/counter/reset').send({ confirm: true });
  assert.equal(staffReset.status, 200);

  // 4. Owner login & KPI dashboard + Admin Team management
  const ownerAgent = request.agent(app);
  const ownerLogin = await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });
  assert.equal(ownerLogin.status, 200);
  assert.equal(ownerLogin.body.admin.role, 'owner');
  assert.equal(ownerLogin.body.admin.accountType, 'OWNER');
  assert.equal(ownerLogin.body.admin.isOwner, true);

  // Owner cannot create a second Owner or remove/deactivate Owner
  const secondOwnerAttempt = await ownerAgent.post('/api/admin/settings/staff').send({
    fullName: 'Second Owner',
    email: 'owner2@srnfoodscape.in',
    role: 'owner',
    password: 'SecondOwnerPass123!',
  });
  assert.equal(secondOwnerAttempt.status, 403);

  const deactivateOwnerAttempt = await ownerAgent
    .patch(`/api/admin/settings/staff/${ownerId}`)
    .send({ isActive: false });
  assert.equal(deactivateOwnerAttempt.status, 403);

  const deleteOwnerAttempt = await ownerAgent.delete(`/api/admin/settings/staff/${ownerId}`);
  assert.equal(deleteOwnerAttempt.status, 403);

  // Owner creates a new Admin with separate credentials
  const createAdminRes = await ownerAgent.post('/api/admin/settings/staff').send({
    fullName: 'New Team Admin',
    email: 'newadmin@srnfoodscape.in',
    mobile: '9876543211',
    password: 'NewAdminPass123!',
  });
  assert.equal(createAdminRes.status, 201);
  assert.equal(createAdminRes.body.staffMember.accountType, 'ADMIN');
  assert.equal(createAdminRes.body.staffMember.isOwner, false);
  const createdAdminId = createAdminRes.body.staffMember.id;

  // New Admin logs in with their own credentials
  const newAdminAgent = request.agent(app);
  const newAdminLogin = await newAdminAgent.post('/api/admin/auth/login').send({
    email: 'newadmin@srnfoodscape.in',
    password: 'NewAdminPass123!',
  });
  assert.equal(newAdminLogin.status, 200);
  assert.equal(newAdminLogin.body.admin.email, 'newadmin@srnfoodscape.in');
  assert.equal(newAdminLogin.body.admin.accountType, 'ADMIN');
  assert.equal(newAdminLogin.body.admin.isOwner, false);

  // Admin cannot deactivate another Admin
  const adminDeactivateOther = await staffAgent
    .patch(`/api/admin/settings/staff/${createdAdminId}`)
    .send({ isActive: false });
  assert.equal(adminDeactivateOther.status, 403);

  // Owner edits, deactivates, reactivates, and removes the Admin
  const editAdminRes = await ownerAgent
    .patch(`/api/admin/settings/staff/${createdAdminId}`)
    .send({ fullName: 'Updated Team Admin' });
  assert.equal(editAdminRes.status, 200);
  assert.equal(editAdminRes.body.staffMember.full_name, 'Updated Team Admin');

  const deactivateRes = await ownerAgent
    .patch(`/api/admin/settings/staff/${createdAdminId}`)
    .send({ isActive: false });
  assert.equal(deactivateRes.status, 200);
  assert.equal(deactivateRes.body.staffMember.is_active, false);

  // Deactivated Admin cannot use session or log in
  const blockedAfterDeactivate = await newAdminAgent.get('/api/admin/dashboard');
  assert.equal(blockedAfterDeactivate.status, 403);

  const deactivatedLogin = await request(app).post('/api/admin/auth/login').send({
    email: 'newadmin@srnfoodscape.in',
    password: 'NewAdminPass123!',
  });
  assert.equal(deactivatedLogin.status, 401);

  const reactivateRes = await ownerAgent
    .patch(`/api/admin/settings/staff/${createdAdminId}`)
    .send({ isActive: true });
  assert.equal(reactivateRes.status, 200);
  assert.equal(reactivateRes.body.staffMember.is_active, true);

  const removeRes = await ownerAgent.delete(`/api/admin/settings/staff/${createdAdminId}`);
  assert.equal(removeRes.status, 200);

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
  assert.equal(okReset.body.resetGeneration, 2);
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

  // All admins can update contact settings
  const staffAgent = request.agent(app);
  await staffAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  const staffAttempt = await staffAgent
    .put('/api/admin/settings/contact')
    .send({ primary: '9876543210' });
  assert.equal(staffAttempt.status, 200);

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

test('Category photo upload, replacement, removal & customer menu display', async () => {
  const mockSupabase = await createAdminMockSupabase();
  mockSupabase.db.categories = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Sugarcane Juice',
      slug: 'sugarcane-juice',
      description: 'Cold-pressed sugarcane',
      sort_order: 1,
      is_active: true,
      image_path: null,
    },
  ];
  mockSupabase.db.products = [];

  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });
  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  const catId = '11111111-1111-4111-8111-111111111111';
  const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

  // 1. Upload category image
  const upload1 = await ownerAgent
    .post(`/api/admin/categories/${catId}/image`)
    .attach('image', tinyPng, { filename: 'cat1.png', contentType: 'image/png' });
  assert.equal(upload1.status, 200);
  assert.ok(upload1.body.imageUrl.includes(`categories/${catId}-`));

  // 2. Customer /api/menu returns uploaded category imageUrl
  const menuRes1 = await request(app).get('/api/menu');
  assert.equal(menuRes1.status, 200);
  const catInMenu1 = menuRes1.body.categories.find((c) => c.id === catId);
  assert.equal(catInMenu1.imageUrl, upload1.body.imageUrl);

  // 3. Replace category image (old file cleaned up)
  const upload2 = await ownerAgent
    .post(`/api/admin/categories/${catId}/image`)
    .attach('image', tinyPng, { filename: 'cat2.png', contentType: 'image/png' });
  assert.equal(upload2.status, 200);
  assert.equal(mockSupabase.storageFiles.length, 1);

  // 4. Remove category image
  const delRes = await ownerAgent.delete(`/api/admin/categories/${catId}/image`);
  assert.equal(delRes.status, 200);
  assert.equal(mockSupabase.storageFiles.length, 0);

  const menuRes2 = await request(app).get('/api/menu');
  const catInMenu2 = menuRes2.body.categories.find((c) => c.id === catId);
  assert.equal(catInMenu2.imageUrl, null);
});

test('Date-wise Orders grouping (midnight IST boundary), daily summary, and Daily Orders PDF', async () => {
  const mockSupabase = await createAdminMockSupabase();

  // 1. Midnight IST boundary checks:
  // 2026-12-01 23:59:59 IST == 2026-12-01T18:29:59Z
  assert.equal(getIstDateKey('2026-12-01T18:29:59.000Z'), '2026-12-01');
  // 2026-12-02 00:00:01 IST == 2026-12-01T18:30:01Z
  assert.equal(getIstDateKey('2026-12-01T18:30:01.000Z'), '2026-12-02');
  // Legacy order without ist_order_date falls back to created_at in Asia/Kolkata
  assert.equal(
    getOrderBusinessDate({ created_at: '2026-12-01T18:30:01.000Z' }),
    '2026-12-02'
  );

  // Seed multi-day orders (Dec 1 & Dec 2)
  mockSupabase.db.orders = [
    {
      id: '11111111-1111-4111-8111-000000000001',
      order_code: 'SRN-20261201-0001',
      customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      customer_name: 'Aarav',
      customer_mobile: '9876543210',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PAID',
      order_status: 'COMPLETED',
      subtotal: 120,
      total_amount: 120,
      ist_order_date: '2026-12-01',
      created_at: '2026-12-01T18:29:59.000Z',
    },
    {
      id: '11111111-1111-4111-8111-000000000002',
      order_code: 'SRN-20261202-0001',
      customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      customer_name: 'Bhavya',
      customer_mobile: '9876543211',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'Cash',
      payment_status: 'PENDING',
      order_status: 'PENDING',
      subtotal: 80,
      total_amount: 80,
      ist_order_date: null, // legacy fallback
      created_at: '2026-12-01T18:30:01.000Z',
    },
    {
      id: '11111111-1111-4111-8111-000000000003',
      order_code: 'SRN-20261202-0002',
      customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      customer_name: 'Charan',
      customer_mobile: '9876543212',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PAID',
      order_status: 'COMPLETED',
      subtotal: 150,
      total_amount: 150,
      ist_order_date: '2026-12-02',
      created_at: '2026-12-02T09:15:00.000Z',
    },
  ];
  mockSupabase.db.order_items = [
    {
      id: 'oi-1',
      order_id: '11111111-1111-4111-8111-000000000001',
      product_name_snapshot: 'Sugarcane Juice',
      quantity: 2,
      line_total: 120,
    },
    {
      id: 'oi-2',
      order_id: '11111111-1111-4111-8111-000000000002',
      product_name_snapshot: 'Egg Masala',
      quantity: 1,
      line_total: 80,
    },
    {
      id: 'oi-3',
      order_id: '11111111-1111-4111-8111-000000000003',
      product_name_snapshot: 'Salt Soda',
      quantity: 3,
      line_total: 150,
    },
  ];

  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });
  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  // 2. Date-scoped query for 2026-12-02 returns only Dec 2 orders & accurate daily summary
  const dec2Res = await ownerAgent.get('/api/admin/orders?date=2026-12-02');
  assert.equal(dec2Res.status, 200);
  assert.equal(dec2Res.body.orders.length, 2);
  assert.equal(dec2Res.body.summary.totalOrders, 2);
  assert.equal(dec2Res.body.summary.completedOrders, 1);
  assert.equal(dec2Res.body.summary.pendingOrders, 1);
  assert.equal(dec2Res.body.summary.cancelledOrders, 0);
  assert.equal(dec2Res.body.summary.totalOrderValue, 230);
  assert.equal(dec2Res.body.summary.paidAmount, 150);
  assert.equal(dec2Res.body.summary.pendingPaymentAmount, 80);

  // 3. Date-scoped query for 2026-12-01 returns only Dec 1 order
  const dec1Res = await ownerAgent.get('/api/admin/orders?date=2026-12-01');
  assert.equal(dec1Res.status, 200);
  assert.equal(dec1Res.body.orders.length, 1);
  assert.equal(dec1Res.body.orders[0].order_code, 'SRN-20261201-0001');

  // 4. Daily PDF returns 404 when no orders exist for a date
  const emptyPdf = await ownerAgent.get('/api/admin/orders/daily-pdf?date=2026-11-30');
  assert.equal(emptyPdf.status, 404);

  // 5. Daily PDF returns valid PDF for 2026-12-02 without modifying orders
  const dec2Pdf = await ownerAgent
    .get('/api/admin/orders/daily-pdf?date=2026-12-02')
    .buffer(true)
    .parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
  assert.equal(dec2Pdf.status, 200);
  assert.equal(dec2Pdf.headers['content-type'], 'application/pdf');
  assert.ok(dec2Pdf.body.toString('ascii', 0, 5) === '%PDF-');
  assert.equal(mockSupabase.db.orders.length, 3);
});

test('Order ID format SRN-[TOTAL]-[DD]-[SEQ] and daily sequence reset', () => {
  // Exact spec examples:
  assert.equal(
    formatOrderCode({ totalAmount: 109, istDateKey: '2026-12-03', sequence: 1 }),
    'SRN-109-03-001'
  );
  assert.equal(
    formatOrderCode({ totalAmount: 250, istDateKey: '2026-12-03', sequence: 2 }),
    'SRN-250-03-002'
  );
  assert.equal(
    formatOrderCode({ totalAmount: 80, istDateKey: '2026-12-04', sequence: 1 }),
    'SRN-80-04-001'
  );
  assert.equal(
    formatOrderCode({ totalAmount: 150, istDateKey: '2026-12-04', sequence: 2 }),
    'SRN-150-04-002'
  );
  // Whole rupee without decimals, 2-digit day only, 3-digit sequence last
  assert.equal(
    formatOrderCode({ totalAmount: 99.0, istDateKey: '2026-01-09', sequence: 12 }),
    'SRN-99-09-012'
  );
  assert.equal(
    formatOrderCode({ totalAmount: 99.5, istDateKey: '2026-01-09', sequence: 100 }),
    'SRN-99.5-09-100'
  );
});

test('RECEIVED -> COMPLETED and RECEIVED -> CANCELLED transitions preserve payment status & update summary', async () => {
  const mockSupabase = await createAdminMockSupabase();
  mockSupabase.db.orders = [
    {
      id: '22222222-2222-4222-8222-000000000001',
      order_code: 'SRN-109-03-001',
      customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      customer_name: 'Order One',
      customer_mobile: '9876543210',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'Cash',
      payment_status: 'PENDING',
      order_status: 'RECEIVED',
      subtotal: 109,
      total_amount: 109,
      ist_order_date: '2026-12-03',
      created_at: '2026-12-03T06:00:00.000Z',
    },
    {
      id: '22222222-2222-4222-8222-000000000002',
      order_code: 'SRN-250-03-002',
      customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      customer_name: 'Order Two',
      customer_mobile: '9876543211',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PENDING',
      order_status: 'RECEIVED',
      subtotal: 250,
      total_amount: 250,
      ist_order_date: '2026-12-03',
      created_at: '2026-12-03T06:05:00.000Z',
    },
  ];
  mockSupabase.db.order_items = [];

  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });

  // Unauthenticated caller cannot update status
  const unauthAttempt = await request(app)
    .patch('/api/admin/orders/SRN-109-03-001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(unauthAttempt.status, 401);

  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  // Both RECEIVED orders appear in PENDING filter
  const initialPending = await ownerAgent.get('/api/admin/orders?date=2026-12-03&status=PENDING');
  assert.equal(initialPending.status, 200);
  assert.equal(initialPending.body.orders.length, 2);

  // 1. RECEIVED -> COMPLETED (payment_status stays PENDING)
  const completeRes = await ownerAgent
    .patch('/api/admin/orders/SRN-109-03-001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.order.order_status, 'COMPLETED');
  assert.equal(completeRes.body.order.payment_status, 'PENDING');

  // Cannot complete an already COMPLETED order again
  const reComplete = await ownerAgent
    .patch('/api/admin/orders/SRN-109-03-001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(reComplete.status, 400);

  // 2. RECEIVED -> CANCELLED (payment_status stays PENDING)
  const cancelRes = await ownerAgent
    .patch('/api/admin/orders/SRN-250-03-002/status')
    .send({ status: 'CANCELLED' });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.order.order_status, 'CANCELLED');
  assert.equal(cancelRes.body.order.payment_status, 'PENDING');

  // Cannot cancel an already CANCELLED order again
  const reCancel = await ownerAgent
    .patch('/api/admin/orders/SRN-250-03-002/status')
    .send({ status: 'CANCELLED' });
  assert.equal(reCancel.status, 400);

  // Pending filter is now empty and daily summary reflects 1 completed, 1 cancelled, 0 pending
  const afterPending = await ownerAgent.get('/api/admin/orders?date=2026-12-03&status=PENDING');
  assert.equal(afterPending.status, 200);
  assert.equal(afterPending.body.orders.length, 0);
  assert.equal(afterPending.body.summary.totalOrders, 2);
  assert.equal(afterPending.body.summary.completedOrders, 1);
  assert.equal(afterPending.body.summary.cancelledOrders, 1);
  assert.equal(afterPending.body.summary.pendingOrders, 0);
  assert.equal(afterPending.body.summary.paidAmount, 0);
  assert.equal(afterPending.body.summary.pendingPaymentAmount, 359);
});

test('Owner-only Reset All Orders clears orders/counters while enforcing RBAC & confirmation', async () => {
  const mockSupabase = await createAdminMockSupabase();
  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });

  // Non-owner Admin cannot reset all orders (403)
  const adminAgent = request.agent(app);
  await adminAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  const nonOwnerAttempt = await adminAgent
    .post('/api/admin/orders/reset-all')
    .send({ confirm: true, confirmText: 'RESET ALL ORDERS' });
  assert.equal(nonOwnerAttempt.status, 403);

  // Owner without confirmation text gets 400
  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });
  const badConfirm = await ownerAgent
    .post('/api/admin/orders/reset-all')
    .send({ confirm: true, confirmText: 'wrong' });
  assert.equal(badConfirm.status, 400);

  // Owner with explicit confirmation resets all orders, items, payments, counters
  const okReset = await ownerAgent
    .post('/api/admin/orders/reset-all')
    .send({ confirm: true, confirmText: 'RESET ALL ORDERS' });
  assert.equal(okReset.status, 200);
  assert.equal(okReset.body.reset, true);
  assert.equal(okReset.body.deletedOrdersCount, 1);
  assert.equal(mockSupabase.db.orders.length, 0);
  assert.equal(mockSupabase.db.order_items.length, 0);
  assert.equal(mockSupabase.db.payments.length, 0);
  assert.equal(mockSupabase.db.daily_order_counters.length, 0);
  assert.ok(
    mockSupabase.db.admin_audit_logs.some((l) => l.action === 'ALL_ORDERS_RESET')
  );
});

test('Multi-restaurant management, Admin isolation (403 enforcement), and storefront scoping', async () => {
  const mockSupabase = await createAdminMockSupabase();
  const app = createApp({ supabaseAdmin: mockSupabase, jwtSecret: TEST_JWT_SECRET });

  const ownerAgent = request.agent(app);
  await ownerAgent.post('/api/admin/auth/login').send({
    email: 'owner@srnfoodscape.in',
    password: 'OwnerStrongPass123!',
  });

  // 1. Owner creates a second restaurant manually
  const createRestRes = await ownerAgent.post('/api/admin/restaurants').send({
    name: 'SRN Express Bowl',
    description: 'Bowls and snacks',
    contactNumber: '9876543210',
    address: 'VIT-AP Food Street',
    openingTime: '10:00',
    closingTime: '21:00',
    workingDays: [1, 2, 3, 4, 5],
    isActive: true,
  });
  assert.equal(createRestRes.status, 201);
  const restBId = createRestRes.body.restaurant.id;
  const restAId = mockSupabase.db.restaurants[0].id;
  assert.ok(restBId);
  assert.equal(createRestRes.body.restaurant.name, 'SRN Express Bowl');

  // 2. Non-owner Admin cannot create or edit restaurants (403)
  const adminAAgent = request.agent(app);
  await adminAAgent.post('/api/admin/auth/login').send({
    email: 'staff@srnfoodscape.in',
    password: 'StaffStrongPass123!',
  });
  const adminCreateRest = await adminAAgent.post('/api/admin/restaurants').send({
    name: 'Unauthorized Rest',
    contactNumber: '9876543211',
    address: 'Somewhere',
  });
  assert.equal(adminCreateRest.status, 403);

  // 3. Owner creates Admin B assigned ONLY to Restaurant B
  const createAdminB = await ownerAgent.post('/api/admin/settings/staff').send({
    fullName: 'Admin B',
    email: 'adminb@srnfoodscape.in',
    password: 'AdminBStrongPass123!',
    assignedRestaurantIds: [restBId],
  });
  assert.equal(createAdminB.status, 201);
  assert.deepEqual(createAdminB.body.staffMember.assignedRestaurantIds, [restBId]);

  const adminBAgent = request.agent(app);
  const adminBLogin = await adminBAgent.post('/api/admin/auth/login').send({
    email: 'adminb@srnfoodscape.in',
    password: 'AdminBStrongPass123!',
  });
  assert.equal(adminBLogin.status, 200);
  assert.deepEqual(adminBLogin.body.admin.assignedRestaurantIds, [restBId]);

  // 4. Add an order in Restaurant B
  const orderBId = '22222222-2222-4222-8222-222222222222';
  mockSupabase.db.orders.push({
    id: orderBId,
    restaurant_id: restBId,
    order_code: 'SRN-150-04-001',
    customer_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    customer_name: 'Rest B Customer',
    customer_mobile: '9876500000',
    pickup_location: 'VIT-AP Food Street',
    payment_preference: 'Cash',
    payment_status: 'PENDING',
    order_status: 'RECEIVED',
    subtotal: 150,
    total_amount: 150,
    ist_order_date: '2026-12-02',
    created_at: new Date().toISOString(),
  });

  // 5. Admin A (assigned to Rest A) cannot view or mutate Rest B (403)
  const adminAFetchB = await adminAAgent.get(`/api/admin/orders?date=2026-12-02&restaurantId=${restBId}`);
  assert.equal(adminAFetchB.status, 403);

  const adminAMutateB = await adminAAgent
    .patch('/api/admin/orders/SRN-150-04-001/status')
    .send({ status: 'COMPLETED' });
  assert.equal(adminAMutateB.status, 403);

  // 6. Admin B sees ONLY Restaurant B's order, NOT Restaurant A's order
  const adminBOrders = await adminBAgent.get('/api/admin/orders?date=2026-12-02');
  assert.equal(adminBOrders.status, 200);
  assert.equal(adminBOrders.body.orders.length, 1);
  assert.equal(adminBOrders.body.orders[0].order_code, 'SRN-150-04-001');

  // Admin B cannot access Restaurant A (403)
  const adminBFetchA = await adminBAgent.get(`/api/admin/orders?date=2026-12-02&restaurantId=${restAId}`);
  assert.equal(adminBFetchA.status, 403);

  // 7. Owner sees BOTH restaurants and can filter by either
  const ownerAll = await ownerAgent.get('/api/admin/orders?date=2026-12-02');
  assert.equal(ownerAll.status, 200);
  assert.equal(ownerAll.body.orders.length, 2);

  // 8. Customer storefront lists active restaurants & filters menu by restaurantId
  const storeRes = await request(app).get('/api/store/restaurants');
  assert.equal(storeRes.status, 200);
  assert.equal(storeRes.body.restaurants.length, 2);

  const statusB = await request(app).get(`/api/store/status?restaurantId=${restBId}`);
  assert.equal(statusB.status, 200);
  assert.equal(statusB.body.restaurant.name, 'SRN Express Bowl');
  assert.equal(statusB.body.contact.primary, '9876543210');

  // 9. Daily PDF for Restaurant B succeeds
  const pdfB = await adminBAgent.get(`/api/admin/orders/daily-pdf?date=2026-12-02&restaurantId=${restBId}`);
  assert.equal(pdfB.status, 200);
  assert.equal(pdfB.headers['content-type'], 'application/pdf');
});
