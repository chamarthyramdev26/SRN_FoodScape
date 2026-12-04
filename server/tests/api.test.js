import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { maskCustomerDisplayName } from '../src/routes/feedback.js';
import {
  getNextLockoutState,
  hashMpin,
  isAccountLocked,
  MAX_FAILED_MPIN_ATTEMPTS,
  verifyMpin,
} from '../src/utils/mpin.js';
import { generateOrderReceiptBuffer } from '../src/utils/receiptPdf.js';

const TEST_JWT_SECRET =
  'test-secret-key-for-srn-foodscape-phase-2-at-least-64-characters-long';

/**
 * In-memory Supabase Admin test double supporting the exact query/RPC shapes
 * used by our Express routes so we can test auth, cart, checkout, isolation,
 * idempotency, receipts, and feedback end-to-end.
 */
function createMockSupabase() {
  const prodId = '11111111-1111-4111-8111-111111111111';
  const catId = '22222222-2222-4222-8222-222222222222';

  const db = {
    customers: [],
    auth_accounts: [],
    customer_mpin: [],
    categories: [
      {
        id: catId,
        name: 'Snacks',
        slug: 'snacks',
        description: 'Crispy bites',
        sort_order: 1,
        is_active: true,
      },
    ],
    products: [
      {
        id: prodId,
        sku: 'srn-01',
        category_id: catId,
        name: 'Peri-Peri Crunch Fries',
        short_description: 'Double-fried golden fries',
        description: 'Signature fries',
        price: 99,
        prep_time_mins: 10,
        is_veg: true,
        is_available: true,
        is_featured: true,
        badge: 'Bestseller',
        spice_level: 'Medium-Hot',
        calories: '380 kcal',
        image_path: null,
        palette: { bg: '#D71920', accent: '#E9B84C', icon: 'flame' },
        tags: ['Crispy'],
        addons: [{ id: 'add-cheese', name: 'Melted Cheddar Drizzle', price: 30 }],
        rating: 4.8,
        review_count: 142,
      },
    ],
    carts: [],
    cart_items: [],
    orders: [],
    order_items: [],
    feedback: [],
    dailySeq: 0,
  };

  function makeQuery(table) {
    const state = {
      table,
      filters: [],
      orFilter: null,
      action: 'select',
      payload: null,
    };

    const builder = {
      select() {
        return builder;
      },
      insert(payload) {
        state.action = 'insert';
        state.payload = payload;
        return builder;
      },
      update(payload) {
        state.action = 'update';
        state.payload = payload;
        return builder;
      },
      upsert(payload) {
        state.action = 'upsert';
        state.payload = payload;
        return builder;
      },
      delete() {
        state.action = 'delete';
        return builder;
      },
      eq(col, val) {
        state.filters.push((row) => row[col] === val);
        return builder;
      },
      in(col, vals) {
        state.filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      or(expr) {
        state.orFilter = expr;
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      async maybeSingle() {
        const res = await builder.exec();
        return { data: res.data?.[0] || null, error: res.error };
      },
      async single() {
        const res = await builder.exec();
        const row = Array.isArray(res.data) ? res.data[0] : res.data;
        return {
          data: row || null,
          error: row ? null : { message: 'Not found' },
        };
      },
      then(resolve, reject) {
        return builder.exec().then(resolve, reject);
      },
      async exec() {
        const rows = db[state.table] || [];
        const match = (row) => {
          const andOk = state.filters.every((fn) => fn(row));
          if (!andOk) return false;
          if (!state.orFilter) return true;
          const clauses = state.orFilter.split(',').map((c) => c.trim());
          return clauses.some((clause) => {
            const [col, op, ...rest] = clause.split('.');
            const val = rest.join('.');
            if (op === 'eq') return row[col] === val;
            return false;
          });
        };

        if (state.action === 'insert') {
          const items = Array.isArray(state.payload) ? state.payload : [state.payload];
          const inserted = items.map((item) => {
            const row = {
              id: item.id || crypto.randomUUID(),
              created_at: new Date().toISOString(),
              ...item,
            };
            rows.push(row);
            return row;
          });
          return { data: inserted, error: null };
        }

        if (state.action === 'update') {
          const updated = [];
          for (const row of rows) {
            if (match(row)) {
              Object.assign(row, state.payload);
              updated.push(row);
            }
          }
          return { data: updated, error: null };
        }

        if (state.action === 'upsert') {
          const item = state.payload;
          const existing = rows.find((r) =>
            state.table === 'customer_mpin'
              ? r.customer_id === item.customer_id
              : r.provider === item.provider && r.provider_subject === item.provider_subject
          );
          if (existing) {
            Object.assign(existing, item);
            return { data: [existing], error: null };
          }
          const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item };
          rows.push(row);
          return { data: [row], error: null };
        }

        if (state.action === 'delete') {
          const remaining = rows.filter((r) => !match(r));
          db[state.table] = remaining;
          return { data: [], error: null };
        }

        let matched = rows.filter(match);
        if (state.table === 'cart_items') {
          matched = matched.map((ci) => ({
            ...ci,
            products: db.products.find((p) => p.id === ci.product_id) || null,
          }));
        }
        if (state.table === 'orders') {
          matched = matched.map((o) => ({
            ...o,
            order_items: db.order_items.filter((oi) => oi.order_id === o.id),
          }));
        }
        if (state.table === 'feedback') {
          matched = matched.map((f) => ({
            ...f,
            products: db.products.find((p) => p.id === f.product_id) || null,
          }));
        }
        return { data: matched, error: null };
      },
    };

    return builder;
  }

  return {
    db,
    prodId,
    from: (table) => makeQuery(table),
    storage: {
      from: () => ({
        getPublicUrl: (p) => ({ data: { publicUrl: `https://example.supabase.co/${p}` } }),
      }),
    },
    auth: {
      async getUser(token) {
        if (token === 'valid-google-token') {
          return {
            data: {
              user: {
                id: 'google-uid-123',
                email: 'googleuser@vitap.ac.in',
                user_metadata: { full_name: 'Google Student' },
              },
            },
            error: null,
          };
        }
        return { data: { user: null }, error: { message: 'Invalid token' } };
      },
    },
    async rpc(fnName, params) {
      if (fnName !== 'create_order_atomic') {
        return { data: null, error: { message: 'Unknown RPC' } };
      }

      if (params.p_idempotency_key) {
        const dup = db.orders.find(
          (o) =>
            o.idempotency_key === params.p_idempotency_key &&
            o.customer_id === params.p_customer_id
        );
        if (dup) {
          return { data: { ...dup, deduplicated: true }, error: null };
        }
      }

      let subtotal = 0;
      const itemsToInsert = [];
      for (const item of params.p_items) {
        const product = db.products.find((p) => p.id === item.productId && p.is_available);
        if (!product) {
          return { data: null, error: { message: 'Product unavailable' } };
        }
        const addons = (product.addons || []).filter((a) =>
          (item.selectedAddonIds || []).includes(a.id)
        );
        const addonTotal = addons.reduce((s, a) => s + a.price, 0);
        const unitFinal = product.price + addonTotal;
        const lineTotal = unitFinal * item.quantity;
        subtotal += lineTotal;
        itemsToInsert.push({
          id: crypto.randomUUID(),
          product_id: product.id,
          product_name_snapshot: product.name,
          unit_base_price: product.price,
          addons_snapshot: addons,
          unit_final_price: unitFinal,
          quantity: item.quantity,
          line_total: lineTotal,
        });
      }

      db.dailySeq += 1;
      const orderCode = `SRN-${subtotal}-02-${String(db.dailySeq).padStart(3, '0')}`;
      const order = {
        id: crypto.randomUUID(),
        order_code: orderCode,
        customer_id: params.p_customer_id,
        customer_name: params.p_customer_name,
        customer_mobile: params.p_customer_mobile,
        pickup_location: 'VIT-AP Main Gate',
        payment_preference: params.p_payment_preference,
        payment_status: 'PENDING',
        order_status: 'PENDING',
        subtotal,
        total_amount: subtotal,
        idempotency_key: params.p_idempotency_key,
        ist_order_date: '2026-12-02',
        daily_sequence: db.dailySeq,
        created_at: new Date().toISOString(),
      };
      db.orders.push(order);
      for (const oi of itemsToInsert) {
        db.order_items.push({ ...oi, order_id: order.id });
      }
      return { data: { ...order, deduplicated: false }, error: null };
    },
  };
}

test('Argon2id MPIN hashing, verification, and lockout helpers', async () => {
  const hash = await hashMpin('4829');
  assert.ok(hash.startsWith('$argon2id$'), 'Hash must use Argon2id');
  assert.equal(await verifyMpin(hash, '4829'), true);
  assert.equal(await verifyMpin(hash, '0000'), false);

  const lockedState = getNextLockoutState(MAX_FAILED_MPIN_ATTEMPTS - 1);
  assert.equal(lockedState.isLocked, true);
  assert.equal(isAccountLocked({ locked_until: lockedState.locked_until }), true);
});

test('Full customer auth, cart, checkout, isolation, PDF receipt & feedback flow', async () => {
  const mockSupabase = createMockSupabase();
  const app = createApp({
    supabaseAdmin: mockSupabase,
    jwtSecret: TEST_JWT_SECRET,
  });

  // 0. Health check
  const healthRes = await request(app).get('/api/health');
  assert.equal(healthRes.status, 200);
  assert.deepEqual(healthRes.body, { ok: true, service: 'srn-foodscape-api' });

  // 1. Unauthorized access prevention
  const unauthOrders = await request(app).get('/api/orders');
  assert.equal(unauthOrders.status, 401);

  // 2. Registration validation (MPIN mismatch)
  const badReg = await request(app).post('/api/auth/register').send({
    name: 'Aarav Kumar',
    identifier: '9876543210',
    mpin: '1234',
    confirmMpin: '4321',
  });
  assert.equal(badReg.status, 400);

  // 3. Valid registration + Argon2id storage
  const agentA = request.agent(app);
  const regA = await agentA.post('/api/auth/register').send({
    name: 'Aarav Kumar',
    identifier: '9876543210',
    mpin: '1234',
    confirmMpin: '1234',
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.body.customer.name, 'Aarav Kumar');
  assert.ok(mockSupabase.db.customer_mpin[0].mpin_hash.startsWith('$argon2id$'));

  // 4. Lockout after 5 wrong MPIN attempts
  for (let i = 0; i < MAX_FAILED_MPIN_ATTEMPTS - 1; i += 1) {
    const fail = await request(app).post('/api/auth/login').send({
      identifier: '9876543210',
      mpin: '9999',
    });
    assert.equal(fail.status, 401);
  }
  const lockedRes = await request(app).post('/api/auth/login').send({
    identifier: '9876543210',
    mpin: '9999',
  });
  assert.equal(lockedRes.status, 423);

  // 5. Google OAuth session exchange
  const googleRes = await request(app)
    .post('/api/auth/google-session')
    .send({ accessToken: 'valid-google-token' });
  assert.equal(googleRes.status, 200);
  assert.equal(googleRes.body.customer.email, 'googleuser@vitap.ac.in');

  // 6. Cart persistence & server-side price calculation
  const addCart = await agentA.post('/api/cart/items').send({
    productId: mockSupabase.prodId,
    quantity: 2,
    selectedAddonIds: ['add-cheese'],
  });
  assert.equal(addCart.status, 201);
  // 99 base + 30 cheese = 129 * 2 = 258
  assert.equal(addCart.body.total, 258);

  // 7. Checkout validation (reject invalid payment preference)
  const badCheckout = await agentA.post('/api/orders').send({
    customerName: 'Aarav Kumar',
    customerMobile: '9876543210',
    paymentPreference: 'CARD',
    items: [{ productId: mockSupabase.prodId, quantity: 1 }],
  });
  assert.equal(badCheckout.status, 400);

  // 8. Atomic order creation + idempotency duplicate prevention
  const idempKey = 'order-key-12345678';
  const order1 = await agentA.post('/api/orders').send({
    customerName: 'Aarav Kumar',
    customerMobile: '9876543210',
    paymentPreference: 'UPI',
    idempotencyKey: idempKey,
    items: [
      {
        productId: mockSupabase.prodId,
        quantity: 2,
        selectedAddonIds: ['add-cheese'],
        clientTamperedPrice: 1, // ignored by server
      },
    ],
  });
  assert.equal(order1.status, 201);
  assert.equal(order1.body.order.total_amount, 258);
  assert.equal(order1.body.order.pickup_location, 'VIT-AP Main Gate');
  assert.equal(order1.body.order.payment_status, 'PENDING');

  const duplicateOrder = await agentA.post('/api/orders').send({
    customerName: 'Aarav Kumar',
    customerMobile: '9876543210',
    paymentPreference: 'UPI',
    idempotencyKey: idempKey,
    items: [{ productId: mockSupabase.prodId, quantity: 2, selectedAddonIds: ['add-cheese'] }],
  });
  assert.equal(duplicateOrder.status, 200);
  assert.equal(duplicateOrder.body.order.order_code, order1.body.order.order_code);

  // 9. Customer isolation: Customer B cannot read Customer A's order or receipt
  const agentB = request.agent(app);
  await agentB.post('/api/auth/register').send({
    name: 'Sneha Reddy',
    identifier: '9123456789',
    mpin: '5678',
    confirmMpin: '5678',
  });
  const stolenOrder = await agentB.get(`/api/orders/${order1.body.order.order_code}`);
  assert.equal(stolenOrder.status, 404);
  const stolenReceipt = await agentB.get(
    `/api/orders/${order1.body.order.order_code}/receipt`
  );
  assert.equal(stolenReceipt.status, 404);

  // 10. PDF Receipt generation for owning customer
  const receiptRes = await agentA.get(
    `/api/orders/${order1.body.order.order_code}/receipt`
  );
  assert.equal(receiptRes.status, 200);
  assert.equal(receiptRes.headers['content-type'], 'application/pdf');
  assert.ok(receiptRes.body.subarray(0, 4).toString('utf8') === '%PDF');

  // 11. Order-linked feedback & privacy masking
  assert.equal(maskCustomerDisplayName('Aarav Kumar'), 'Aarav K.');
  const fbRes = await agentA.post('/api/feedback').send({
    orderId: order1.body.order.id,
    rating: 5,
    reviewText: 'Hot and crispy at the Main Gate!',
  });
  assert.equal(fbRes.status, 201);
  assert.equal(fbRes.body.feedback.author, 'Aarav K.');
});

test('Direct PDF receipt buffer generator works', async () => {
  const buf = await generateOrderReceiptBuffer(
    {
      order_code: 'SRN-20261202-0001',
      created_at: new Date().toISOString(),
      customer_name: 'Test User',
      customer_mobile: '9876543210',
      payment_preference: 'Cash',
      payment_status: 'PENDING',
      total_amount: 99,
    },
    [
      {
        product_name_snapshot: 'Peri-Peri Crunch Fries',
        quantity: 1,
        unit_final_price: 99,
        line_total: 99,
        addons_snapshot: [],
      },
    ]
  );
  assert.ok(Buffer.isBuffer(buf));
  assert.equal(buf.subarray(0, 4).toString('utf8'), '%PDF');
});
