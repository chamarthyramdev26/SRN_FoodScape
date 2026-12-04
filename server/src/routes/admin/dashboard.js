import { Router } from 'express';
import {
  requireAdminAuth,
  resolveAdminRestaurantScope,
} from '../../middleware/adminAuth.js';
import { getIstNowParts } from '../../utils/businessHours.js';
import { computePrepTiming } from '../../utils/prepTiming.js';

export function createAdminDashboardRouter({ supabaseAdmin, jwtSecret }) {
  const router = Router();
  const auth = requireAdminAuth(supabaseAdmin, jwtSecret);

  router.get('/', auth, async (req, res) => {
    try {
      const range = ['daily', 'weekly', 'monthly'].includes(req.query.range)
        ? req.query.range
        : 'daily';

      const scope = resolveAdminRestaurantScope(req.admin, req.query.restaurantId);
      if (scope.errorStatus) return res.status(scope.errorStatus).json({ error: scope.error });

      const { isoDate: todayIst } = getIstNowParts();

      let ordQuery = supabaseAdmin
        .from('orders')
        .select('id, order_code, restaurant_id, customer_name, customer_mobile, total_amount, order_status, payment_status, payment_preference, ist_order_date, preparation_started_at, ready_at, actual_prep_seconds, estimated_prep_min_minutes, estimated_prep_max_minutes, created_at')
        .order('created_at', { ascending: false });
      let prodQuery = supabaseAdmin
        .from('products')
        .select('id, name, restaurant_id, is_available, is_archived');
      let payQuery = supabaseAdmin
        .from('payments')
        .select('id, restaurant_id, status, method, amount');

      if (scope.mode === 'ONE') {
        ordQuery = ordQuery.eq('restaurant_id', scope.restaurantId);
        prodQuery = prodQuery.eq('restaurant_id', scope.restaurantId);
        payQuery = payQuery.eq('restaurant_id', scope.restaurantId);
      } else if (scope.mode === 'MANY') {
        if (scope.restaurantIds.length === 0) {
          return res.json({
            kpis: {
              todayOrders: 0,
              totalOrders: 0,
              todayRevenue: 0,
              totalRevenue: 0,
              pendingPaymentsCount: 0,
              pendingPaymentsAmount: 0,
              completedOrders: 0,
              cancelledOrders: 0,
              activeProducts: 0,
            },
            bestSellingProducts: [],
            popularProducts: [],
            recentOrders: [],
            statusSummary: {},
            paymentSummary: { UPI: { count: 0, amount: 0 }, Cash: { count: 0, amount: 0 }, PENDING: 0, PAID: 0 },
            salesChart: [],
            restaurantComparison: [],
            range,
          });
        }
        ordQuery = ordQuery.in('restaurant_id', scope.restaurantIds);
        prodQuery = prodQuery.in('restaurant_id', scope.restaurantIds);
        payQuery = payQuery.in('restaurant_id', scope.restaurantIds);
      }

      const [
        { data: orders, error: ordErr },
        { data: orderItems, error: itemErr },
        { data: products, error: prodErr },
        { data: payments, error: payErr },
        { data: restaurants },
      ] = await Promise.all([
        ordQuery,
        supabaseAdmin
          .from('order_items')
          .select('order_id, product_id, product_name_snapshot, quantity, line_total'),
        prodQuery,
        payQuery,
        supabaseAdmin.from('restaurants').select('id, name, slug, is_active'),
      ]);

      if (ordErr || itemErr || prodErr || payErr) {
        const detail =
          ordErr?.message || itemErr?.message || prodErr?.message || payErr?.message || '';
        console.error('[admin/dashboard] query error:', {
          ordErr: ordErr?.message,
          itemErr: itemErr?.message,
          prodErr: prodErr?.message,
          payErr: payErr?.message,
        });
        return res.status(500).json({
          error: detail
            ? `Failed to load dashboard metrics: ${detail}`
            : 'Failed to load dashboard metrics',
        });
      }

      const allOrders = orders || [];
      const scopedOrderIds = new Set(allOrders.map((o) => o.id));
      const scopedOrderItems = (orderItems || []).filter((oi) => scopedOrderIds.has(oi.order_id));
      const nonCancelled = allOrders.filter((o) => o.order_status !== 'CANCELLED');
      const todayOrders = allOrders.filter((o) => o.ist_order_date === todayIst);
      const todayNonCancelled = todayOrders.filter((o) => o.order_status !== 'CANCELLED');

      const totalRevenue = nonCancelled.reduce(
        (sum, o) => sum + Number(o.total_amount || 0),
        0
      );
      const todayRevenue = todayNonCancelled.reduce(
        (sum, o) => sum + Number(o.total_amount || 0),
        0
      );

      const completedOrders = allOrders.filter(
        (o) => o.order_status === 'COMPLETED' || o.order_status === 'COLLECTED'
      ).length;
      const cancelledOrders = allOrders.filter(
        (o) => o.order_status === 'CANCELLED'
      ).length;

      const pendingPaymentsList = (payments || []).filter((p) => p.status === 'PENDING');
      const pendingPaymentsCount = pendingPaymentsList.length;
      const pendingPaymentsAmount = pendingPaymentsList.reduce(
        (sum, p) => sum + Number(p.amount || 0),
        0
      );

      const activeProducts = (products || []).filter(
        (p) => p.is_available && !p.is_archived
      ).length;

      // Real preparation-time metrics from DB
      const preparingOrders = allOrders.filter((o) => o.order_status === 'PREPARING');
      let withinTargetCount = 0;
      let approaching15MinCount = 0;
      let exceeding15MinCount = 0;
      for (const o of preparingOrders) {
        const timing = computePrepTiming(o);
        if (timing.warningLevel === 'DELAYED') {
          exceeding15MinCount += 1;
        } else {
          withinTargetCount += 1;
          if (timing.warningLevel === 'APPROACHING') {
            approaching15MinCount += 1;
          }
        }
      }

      const prepDurationsSec = allOrders
        .map((o) => o.actual_prep_seconds)
        .filter((s) => s !== null && s !== undefined && Number(s) >= 0)
        .map(Number);
      const avgPrepMinutes =
        prepDurationsSec.length > 0
          ? Number(
              (
                prepDurationsSec.reduce((a, b) => a + b, 0) /
                prepDurationsSec.length /
                60
              ).toFixed(1)
            )
          : null;
      const fastestPrepMinutes =
        prepDurationsSec.length > 0
          ? Number((Math.min(...prepDurationsSec) / 60).toFixed(1))
          : null;
      const slowestPrepMinutes =
        prepDurationsSec.length > 0
          ? Number((Math.max(...prepDurationsSec) / 60).toFixed(1))
          : null;

      // Best-selling products from real order_items
      const cancelledIds = new Set(
        allOrders.filter((o) => o.order_status === 'CANCELLED').map((o) => o.id)
      );
      const productSalesMap = {};
      for (const item of scopedOrderItems) {
        if (cancelledIds.has(item.order_id)) continue;
        const key = item.product_id || item.product_name_snapshot;
        if (!productSalesMap[key]) {
          productSalesMap[key] = {
            productId: item.product_id,
            name: item.product_name_snapshot,
            quantitySold: 0,
            revenue: 0,
          };
        }
        productSalesMap[key].quantitySold += Number(item.quantity || 0);
        productSalesMap[key].revenue += Number(item.line_total || 0);
      }

      const bestSellingProducts = Object.values(productSalesMap)
        .sort((a, b) => b.quantitySold - a.quantitySold)
        .slice(0, 5);

      // Order status summary
      const statusSummary = {};
      for (const o of allOrders) {
        statusSummary[o.order_status] = (statusSummary[o.order_status] || 0) + 1;
      }

      // Payment summary
      const paymentSummary = {
        UPI: { count: 0, amount: 0 },
        Cash: { count: 0, amount: 0 },
        PENDING: 0,
        PAID: 0,
      };
      for (const p of payments || []) {
        if (paymentSummary[p.method]) {
          paymentSummary[p.method].count += 1;
          paymentSummary[p.method].amount += Number(p.amount || 0);
        }
        if (p.status === 'PENDING') paymentSummary.PENDING += 1;
        if (p.status === 'PAID' || p.status === 'COLLECTED') paymentSummary.PAID += 1;
      }

      // Sales chart grouped by daily / weekly / monthly using ist_order_date
      const chartBuckets = {};
      for (const o of nonCancelled) {
        const d = o.ist_order_date || String(o.created_at).slice(0, 10);
        let bucket = d;
        if (range === 'monthly') {
          bucket = d.slice(0, 7); // YYYY-MM
        } else if (range === 'weekly') {
          const dt = new Date(`${d}T00:00:00Z`);
          const day = dt.getUTCDay();
          const diff = dt.getUTCDate() - day + (day === 0 ? -6 : 1);
          const weekStart = new Date(dt.setUTCDate(diff)).toISOString().slice(0, 10);
          bucket = `Wk ${weekStart}`;
        }
        if (!chartBuckets[bucket]) {
          chartBuckets[bucket] = { label: bucket, orders: 0, revenue: 0 };
        }
        chartBuckets[bucket].orders += 1;
        chartBuckets[bucket].revenue += Number(o.total_amount || 0);
      }

      const salesChart = Object.values(chartBuckets)
        .sort((a, b) => a.label.localeCompare(b.label))
        .slice(-14);

      const restaurantComparison = req.admin.isOwner
        ? (restaurants || []).map((r) => {
            const rOrders = allOrders.filter((o) => o.restaurant_id === r.id);
            const rRev = rOrders
              .filter((o) => o.order_status !== 'CANCELLED')
              .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
            return {
              id: r.id,
              name: r.name,
              slug: r.slug,
              isActive: r.is_active,
              totalOrders: rOrders.length,
              revenue: Number(rRev.toFixed(2)),
            };
          })
        : [];

      return res.json({
        kpis: {
          todayOrders: todayOrders.length,
          totalOrders: allOrders.length,
          todayRevenue,
          totalRevenue,
          pendingPaymentsCount,
          pendingPaymentsAmount,
          completedOrders,
          cancelledOrders,
          activeProducts,
          currentlyPreparing: preparingOrders.length,
          withinTargetCount,
          approaching15MinCount,
          exceeding15MinCount,
          avgPrepMinutes,
          fastestPrepMinutes,
          slowestPrepMinutes,
        },
        bestSellingProducts,
        popularProducts: bestSellingProducts,
        recentOrders: allOrders.slice(0, 8),
        statusSummary,
        paymentSummary,
        salesChart,
        restaurantComparison,
        range,
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Dashboard fetch failed' });
    }
  });

  return router;
}
