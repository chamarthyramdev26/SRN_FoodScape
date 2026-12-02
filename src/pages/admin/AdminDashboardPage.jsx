import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Card } from '../../components/common/Card';
import { LoadingState } from '../../components/common/LoadingState';
import { PageHeader } from '../../components/layout/PageHeader';
import { apiRequest } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

export function AdminDashboardPage() {
  const [range, setRange] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/admin/dashboard?range=${range}`)
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => setError(err.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [range]);

  if (loading && !data) {
    return <LoadingState label="Loading live dashboard KPIs..." count={4} />;
  }

  const kpis = data?.kpis || {};
  const maxRev = Math.max(
    1,
    ...(data?.salesChart || []).map((b) => Number(b.revenue || 0))
  );

  const kpiCards = [
    { label: "Today's Orders", value: kpis.todayOrders ?? 0, icon: ShoppingBag },
    { label: 'Total Orders', value: kpis.totalOrders ?? 0, icon: TrendingUp },
    {
      label: "Today's Revenue",
      value: formatCurrency(kpis.todayRevenue ?? 0),
      icon: IndianRupee,
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(kpis.totalRevenue ?? 0),
      icon: IndianRupee,
    },
    {
      label: 'Pending Payments',
      value: `${kpis.pendingPaymentsCount ?? 0} (${formatCurrency(kpis.pendingPaymentsAmount ?? 0)})`,
      icon: Clock,
    },
    { label: 'Completed Orders', value: kpis.completedOrders ?? 0, icon: CheckCircle2 },
    { label: 'Cancelled Orders', value: kpis.cancelledOrders ?? 0, icon: XCircle },
    { label: 'Active Products', value: kpis.activeProducts ?? 0, icon: UtensilsCrossed },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Operations Dashboard"
        subtitle="Real-time metrics computed directly from Supabase orders, payments, and catalog."
        actions={
          <div className="flex gap-1.5 rounded-full bg-white p-1 border border-[#171717]/10">
            {['daily', 'weekly', 'monthly'].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={[
                  'rounded-full px-3.5 py-1.5 text-xs font-bold capitalize cursor-pointer transition-colors',
                  range === r ? 'bg-[#D71920] text-white' : 'text-[#5C554E]',
                ].join(' ')}
              >
                {r}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-4 text-sm font-semibold text-[#D71920]">
          {error}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="p-5" className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
                  {item.label}
                </span>
                <Icon className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
              </div>
              <p className="font-display text-2xl font-black text-[#171717]">
                {item.value}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Live 10–15 Min Preparation Performance KPIs */}
      <Card padding="p-6" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-[#171717]">
            Kitchen Preparation Performance (10–15 Min Target)
          </h2>
          <Badge tone="gold">Live Server Timers</Badge>
        </div>
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <p className="text-xs text-[#5C554E]">Currently Preparing</p>
            <p className="font-display text-xl font-black">{kpis.currentlyPreparing ?? 0}</p>
          </div>
          <div>
            <p className="text-xs text-[#5C554E]">Within Target (≤15m)</p>
            <p className="font-display text-xl font-black text-emerald-700">
              {kpis.withinTargetCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C554E]">Approaching 15m (10–15m)</p>
            <p className="font-display text-xl font-black text-[#C9962B]">
              {kpis.approaching15MinCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C554E]">Exceeding 15m</p>
            <p className="font-display text-xl font-black text-[#D71920]">
              {kpis.exceeding15MinCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C554E]">Avg Prep Time</p>
            <p className="font-display text-xl font-black">
              {kpis.avgPrepMinutes !== null && kpis.avgPrepMinutes !== undefined
                ? `${kpis.avgPrepMinutes}m`
                : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5C554E]">Fastest / Slowest</p>
            <p className="font-display text-sm font-black mt-1">
              {kpis.fastestPrepMinutes !== null && kpis.fastestPrepMinutes !== undefined
                ? `${kpis.fastestPrepMinutes}m / ${kpis.slowestPrepMinutes}m`
                : '—'}
            </p>
          </div>
        </div>
      </Card>

      {/* Sales Chart & Best Selling Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-6" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#171717]">
              Sales Chart ({range})
            </h2>
            <Badge tone="ivory">IST Dates</Badge>
          </div>
          {(data?.salesChart || []).length === 0 ? (
            <p className="text-sm text-[#5C554E] py-8 text-center">
              No completed or active orders in this period yet.
            </p>
          ) : (
            <div className="space-y-3">
              {data.salesChart.map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span>{bar.label}</span>
                    <span>
                      {bar.orders} orders • {formatCurrency(bar.revenue)}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-[#F7F0E5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D71920]"
                      style={{
                        width: `${Math.max(4, Math.round((bar.revenue / maxRev) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="p-6" className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-extrabold text-[#171717]">
            Best-Selling Products
          </h2>
          {(data?.bestSellingProducts || []).length === 0 ? (
            <p className="text-sm text-[#5C554E] py-8 text-center">No product sales yet.</p>
          ) : (
            <ul className="divide-y divide-[#171717]/8 text-sm">
              {data.bestSellingProducts.map((p) => (
                <li key={p.name} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#171717]">{p.name}</p>
                    <p className="text-xs text-[#5C554E]">{p.quantitySold} sold</p>
                  </div>
                  <span className="font-display font-bold text-[#D71920]">
                    {formatCurrency(p.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Payment Summary, Status Summary & Recent Orders */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-6" className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-lg font-extrabold text-[#171717]">
            Payment & Status Summary
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5C554E]">UPI Orders</span>
              <span className="font-bold">
                {data?.paymentSummary?.UPI?.count || 0} (
                {formatCurrency(data?.paymentSummary?.UPI?.amount || 0)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C554E]">Cash Orders</span>
              <span className="font-bold">
                {data?.paymentSummary?.Cash?.count || 0} (
                {formatCurrency(data?.paymentSummary?.Cash?.amount || 0)})
              </span>
            </div>
          </div>
          <div className="border-t border-[#171717]/10 pt-3 flex flex-wrap gap-2">
            {Object.entries(data?.statusSummary || {}).map(([st, cnt]) => (
              <Badge key={st} tone="ivory">
                {st}: {cnt}
              </Badge>
            ))}
          </div>
        </Card>

        <Card padding="p-6" className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-[#171717]">
              Recent Orders
            </h2>
            <Link to="/admin/orders" className="text-xs font-bold text-[#D71920] hover:underline">
              Manage All Orders →
            </Link>
          </div>
          {(data?.recentOrders || []).length === 0 ? (
            <p className="text-sm text-[#5C554E]">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-[#5C554E] border-b border-[#171717]/10">
                  <tr>
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Payment</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171717]/8">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-xs">
                        {o.order_code}
                      </td>
                      <td className="py-2.5 pr-3">{o.customer_name}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone="gold">{o.order_status}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        {o.payment_preference} ({o.payment_status})
                      </td>
                      <td className="py-2.5 text-right font-bold">
                        {formatCurrency(o.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
