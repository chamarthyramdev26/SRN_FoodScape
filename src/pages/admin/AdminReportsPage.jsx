import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

export function AdminReportsPage() {
  const { activeRestaurantParam } = useAdminAuth();
  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);

  const rq = activeRestaurantParam
    ? `&restaurantId=${encodeURIComponent(activeRestaurantParam)}`
    : '';

  useEffect(() => {
    apiRequest(`/api/admin/reports?period=${period}${rq}`)
      .then(setReport)
      .catch(() => {});
  }, [period, rq]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Real database revenue, average order value, category popularity, and CSV export."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-full bg-white p-1 border border-[#171717]/10">
              {['daily', 'weekly', 'monthly'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={[
                    'rounded-full px-3 py-1.5 text-xs font-bold capitalize cursor-pointer',
                    period === p ? 'bg-[#D71920] text-white' : 'text-[#5C554E]',
                  ].join(' ')}
                >
                  {p}
                </button>
              ))}
            </div>
            <a
              href={`${getApiBaseUrl()}/api/admin/reports/export.csv?period=${period}${rq}`}
              target="_blank"
              rel="noreferrer"
            >
              <Button size="sm" variant="secondary">
                <Download className="h-4 w-4" aria-hidden="true" />
                Export CSV
              </Button>
            </a>
          </div>
        }
      />

      {report && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="p-5">
              <p className="text-xs font-bold uppercase text-[#5C554E]">Revenue</p>
              <p className="font-display text-2xl font-black mt-1">
                {formatCurrency(report.revenue)}
              </p>
            </Card>
            <Card padding="p-5">
              <p className="text-xs font-bold uppercase text-[#5C554E]">Total Orders</p>
              <p className="font-display text-2xl font-black mt-1">
                {report.totalOrders}
              </p>
            </Card>
            <Card padding="p-5">
              <p className="text-xs font-bold uppercase text-[#5C554E]">
                Avg Order Value
              </p>
              <p className="font-display text-2xl font-black mt-1">
                {formatCurrency(report.avgOrderValue)}
              </p>
            </Card>
            <Card padding="p-5">
              <p className="text-xs font-bold uppercase text-[#5C554E]">
                Cancellation Rate
              </p>
              <p className="font-display text-2xl font-black mt-1">
                {report.cancellationRate}% ({report.cancelledCount})
              </p>
            </Card>
          </div>

          {report.prepPerformance && (
            <Card padding="p-6" className="space-y-3">
              <h2 className="font-display text-lg font-extrabold">
                Preparation Time Performance ({period})
              </h2>
              <div className="grid gap-4 sm:grid-cols-4 text-sm">
                <div>
                  <p className="text-xs text-[#5C554E]">Measured Orders</p>
                  <p className="font-display text-xl font-black">
                    {report.prepPerformance.measuredOrders}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5C554E]">Average Prep Duration</p>
                  <p className="font-display text-xl font-black">
                    {report.prepPerformance.avgPrepMinutes !== null
                      ? `${report.prepPerformance.avgPrepMinutes} mins`
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5C554E]">Completed Within 15m</p>
                  <p className="font-display text-xl font-black text-emerald-700">
                    {report.prepPerformance.completedWithin15Min}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#5C554E]">Exceeding 15m</p>
                  <p className="font-display text-xl font-black text-[#D71920]">
                    {report.prepPerformance.exceeding15Min}
                  </p>
                </div>
              </div>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card padding="p-6" className="space-y-3">
              <h2 className="font-display text-lg font-extrabold">
                Best-Selling Products
              </h2>
              {report.bestSellingProducts.length === 0 ? (
                <p className="text-sm text-[#5C554E]">No sales in this period.</p>
              ) : (
                <ul className="divide-y divide-[#171717]/8 text-sm">
                  {report.bestSellingProducts.map((p) => (
                    <li key={p.name} className="py-2 flex justify-between">
                      <span>
                        {p.name} ({p.quantity})
                      </span>
                      <span className="font-bold">{formatCurrency(p.revenue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="p-6" className="space-y-3">
              <h2 className="font-display text-lg font-extrabold">
                Category Popularity & Payments
              </h2>
              <ul className="divide-y divide-[#171717]/8 text-sm">
                {report.categoryPopularity.map((c) => (
                  <li key={c.category} className="py-2 flex justify-between">
                    <span>
                      {c.category} ({c.quantity} items)
                    </span>
                    <span className="font-bold">{formatCurrency(c.revenue)}</span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-[#171717]/10 pt-3 text-xs text-[#5C554E] flex justify-between">
                <span>UPI: {formatCurrency(report.paymentSummary?.UPI || 0)}</span>
                <span>Cash: {formatCurrency(report.paymentSummary?.Cash || 0)}</span>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
