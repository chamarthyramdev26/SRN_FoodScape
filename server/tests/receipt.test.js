import assert from 'node:assert/strict';
import test from 'node:test';
import { generateOrderReceiptBuffer } from '../src/utils/receiptPdf.js';

function countPdfPages(buf) {
  const raw = buf.toString('latin1');
  const matches = raw.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}

test('PDF Receipt: 1. Single-item order', async () => {
  const buf = await generateOrderReceiptBuffer(
    {
      order_code: 'SRN-20261202-0001',
      created_at: new Date().toISOString(),
      customer_name: 'Aarav Kumar',
      customer_mobile: '9876543210',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PENDING',
      subtotal: 40,
      discount_amount: 0,
      total_amount: 40,
    },
    [
      {
        product_name_snapshot: 'Sugarcane Juice — 300 ml',
        quantity: 1,
        unit_final_price: 40,
        line_total: 40,
        addons_snapshot: [],
      },
    ]
  );
  assert.equal(buf.subarray(0, 4).toString('utf8'), '%PDF');
  assert.equal(countPdfPages(buf), 1);
});

test('PDF Receipt: 2 & 3. Multiple items with different quantities', async () => {
  const buf = await generateOrderReceiptBuffer(
    {
      order_code: 'SRN-20261202-0002',
      created_at: new Date().toISOString(),
      customer_name: 'Sneha Reddy',
      customer_mobile: '9123456789',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'Cash',
      payment_status: 'PENDING',
      subtotal: 210,
      discount_amount: 0,
      total_amount: 210,
    },
    [
      {
        product_name_snapshot: 'Sugarcane Juice — 1 Litre Bottle',
        quantity: 1,
        unit_final_price: 100,
        line_total: 100,
        addons_snapshot: [],
      },
      {
        product_name_snapshot: 'Egg Masala',
        quantity: 2,
        unit_final_price: 50,
        line_total: 100,
        addons_snapshot: [{ name: 'Extra Spice', price: 0 }],
      },
      {
        product_name_snapshot: 'Salt Soda',
        quantity: 1,
        unit_final_price: 25,
        line_total: 25,
        addons_snapshot: [],
      },
    ]
  );
  assert.equal(buf.subarray(0, 4).toString('utf8'), '%PDF');
});

test('PDF Receipt: 4. Order with applied discount', async () => {
  const buf = await generateOrderReceiptBuffer(
    {
      order_code: 'SRN-20261202-0003',
      created_at: new Date().toISOString(),
      customer_name: 'Rohan M',
      customer_mobile: '9988776655',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PAID',
      subtotal: 140,
      discount_amount: 25,
      applied_offer_code: 'GATE25',
      total_amount: 115,
    },
    [
      {
        product_name_snapshot: 'Sugarcane Juice — 1 Litre Bottle',
        quantity: 1,
        unit_final_price: 100,
        line_total: 100,
      },
      {
        product_name_snapshot: 'Sugarcane Juice — 300 ml',
        quantity: 1,
        unit_final_price: 40,
        line_total: 40,
      },
    ]
  );
  assert.equal(buf.subarray(0, 4).toString('utf8'), '%PDF');
});

test('PDF Receipt: 5. Long order spans multiple pages cleanly', async () => {
  const longItems = Array.from({ length: 32 }, (_, idx) => ({
    product_name_snapshot: `Menu Item #${idx + 1}`,
    quantity: 1 + (idx % 3),
    unit_final_price: 30,
    line_total: 30 * (1 + (idx % 3)),
    addons_snapshot: idx % 2 === 0 ? [{ name: 'Lime Twist', price: 5 }] : [],
  }));
  const total = longItems.reduce((s, i) => s + i.line_total, 0);

  const buf = await generateOrderReceiptBuffer(
    {
      order_code: 'SRN-20261202-0004',
      created_at: new Date().toISOString(),
      customer_name: 'Group Order',
      customer_mobile: '9876501234',
      pickup_location: 'VIT-AP Main Gate',
      payment_preference: 'UPI',
      payment_status: 'PENDING',
      subtotal: total,
      discount_amount: 0,
      total_amount: total,
    },
    longItems
  );
  assert.equal(buf.subarray(0, 4).toString('utf8'), '%PDF');
  assert.ok(countPdfPages(buf) >= 2, 'Long order should span 2+ pages');
});
