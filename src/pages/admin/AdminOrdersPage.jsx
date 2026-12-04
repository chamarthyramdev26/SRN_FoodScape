import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Download,
  FileDown,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

const STATUS_OPTIONS = ['ALL', 'PENDING', 'COMPLETED', 'CANCELLED'];

function getTodayIstKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function AdminOrdersPage() {
  const { admin, activeRestaurantParam } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetOrderCode = searchParams.get('order');

  const [selectedDate, setSelectedDate] = useState(() => getTodayIstKey());
  const [availableDates, setAvailableDates] = useState([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    pendingOrders: 0,
    totalOrderValue: 0,
    paidAmount: 0,
    pendingPaymentAmount: 0,
  });

  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [resettingDay, setResettingDay] = useState(false);
  const [resettingAll, setResettingAll] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const selectOrder = useCallback((order) => {
    setSelectedOrder(order);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedDate) params.set('date', selectedDate);
      if (activeRestaurantParam) params.set('restaurantId', activeRestaurantParam);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (paymentStatusFilter !== 'ALL') params.set('paymentStatus', paymentStatusFilter);
      if (paymentMethodFilter !== 'ALL') params.set('paymentMethod', paymentMethodFilter);
      if (sortBy && sortBy !== 'newest') params.set('sort', sortBy);
      if (search.trim()) params.set('search', search.trim());

      const data = await apiRequest(`/api/admin/orders?${params.toString()}`);
      const list = data.orders || [];
      setOrders(list);
      if (Array.isArray(data.availableDates)) {
        setAvailableDates(data.availableDates);
      }
      if (data.summary) {
        setSummary(data.summary);
      }

      if (targetOrderCode) {
        const found = list.find((o) => o.order_code === targetOrderCode);
        if (found) {
          selectOrder(found);
        } else {
          apiRequest(`/api/admin/orders/${encodeURIComponent(targetOrderCode)}`)
            .then((d) => {
              if (d.order) {
                selectOrder(d.order);
                if (d.order.businessDate && d.order.businessDate !== selectedDate) {
                  setSelectedDate(d.order.businessDate);
                }
              }
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      setActionError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [
    selectedDate,
    activeRestaurantParam,
    statusFilter,
    paymentStatusFilter,
    paymentMethodFilter,
    sortBy,
    search,
    targetOrderCode,
    selectOrder,
  ]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSelectClick = (order) => {
    if (selectedOrder?.order_code === order.order_code) {
      selectOrder(null);
      setSearchParams({}, { replace: true });
      return;
    }
    selectOrder(order);
    setSearchParams({ order: order.order_code }, { replace: true });
  };

  const handleStatusChange = async (orderCode, nextStatus) => {
    if (nextStatus === 'CANCELLED') {
      const ok = window.confirm(
        `Cancel order ${orderCode}? This action cannot be undone.`
      );
      if (!ok) return;
    }

    setActionError('');
    setActionNotice('');
    try {
      const data = await apiRequest(`/api/admin/orders/${orderCode}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setOrders((prev) =>
        prev.map((o) => (o.order_code === orderCode ? data.order : o))
      );
      if (selectedOrder?.order_code === orderCode) {
        selectOrder(data.order);
      }
      await loadOrders();
    } catch (err) {
      setActionError(err.message || 'Status update failed');
    }
  };

  const handleDownloadDailyPdf = async () => {
    setActionError('');
    setActionNotice('');
    setDownloadingPdf(true);
    try {
      const pdfParams = new URLSearchParams({ date: selectedDate });
      if (activeRestaurantParam) pdfParams.set('restaurantId', activeRestaurantParam);
      const res = await fetch(
        `${getApiBaseUrl()}/api/admin/orders/daily-pdf?${pdfParams.toString()}`,
        { credentials: 'include' }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'No orders found for the selected date.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `SRN-Orders-${selectedDate}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setActionNotice(`Downloaded daily orders PDF for ${selectedDate}.`);
    } catch (err) {
      setActionError(err.message || 'Could not download daily orders PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleResetDayOrders = async () => {
    const ok = window.confirm(
      `Reset all orders for ${selectedDate}? This will delete ${selectedDate}'s orders and reset that day's sequence to 001.`
    );
    if (!ok) return;

    setActionError('');
    setActionNotice('');
    setResettingDay(true);
    try {
      const data = await apiRequest('/api/admin/orders/reset-day', {
        method: 'POST',
        body: {
          date: selectedDate,
          confirm: true,
          ...(activeRestaurantParam ? { restaurantId: activeRestaurantParam } : {}),
        },
      });
      setSelectedOrder(null);
      setSearchParams({}, { replace: true });
      await loadOrders();
      setActionNotice(
        `Reset ${selectedDate} orders (${data.deletedOrdersCount || 0} orders cleared). Next order for ${selectedDate} starts at 001.`
      );
    } catch (err) {
      setActionError(err.message || 'Failed to reset day orders');
    } finally {
      setResettingDay(false);
    }
  };

  const handleResetAllOrders = async () => {
    const typed = window.prompt(
      'WARNING: This will permanently delete ALL orders, order items, payments, and reset the order sequence to 0.\n\nType RESET ALL ORDERS to confirm:'
    );
    if (typed !== 'RESET ALL ORDERS') return;

    setActionError('');
    setActionNotice('');
    setResettingAll(true);
    try {
      const data = await apiRequest('/api/admin/orders/reset-all', {
        method: 'POST',
        body: { confirm: true, confirmText: 'RESET ALL ORDERS' },
      });
      setSelectedOrder(null);
      setSearchParams({}, { replace: true });
      await loadOrders();
      setActionNotice(
        `All orders reset (${data.deletedOrdersCount || 0} orders cleared). Next order starts at 001.`
      );
    } catch (err) {
      setActionError(err.message || 'Failed to reset all orders');
    } finally {
      setResettingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management"
        subtitle="Date-wise orders grouped by Asia/Kolkata (IST). Order sequences automatically reset to 001 at 12:00 AM IST."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownloadDailyPdf}
              disabled={downloadingPdf}
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              {downloadingPdf ? 'Generating PDF...' : 'DOWNLOAD ORDERS PDF'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetDayOrders}
              disabled={resettingDay}
              className="!border-[#D71920]/40 !text-[#D71920] hover:!bg-[#FDE8E9]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {resettingDay ? 'Resetting Day...' : 'Reset Day Orders'}
            </Button>
            {admin?.isOwner && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetAllOrders}
                disabled={resettingAll}
                className="!border-[#D71920]/40 !text-[#D71920] hover:!bg-[#FDE8E9]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {resettingAll ? 'Resetting...' : 'Reset All Orders'}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={loadOrders}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]"
        >
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800"
        >
          {actionNotice}
        </div>
      )}

      {/* Horizontally Scrollable Date Selector */}
      <Card padding="p-4" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#5C554E] flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
            Select Business Date (IST)
          </p>
          <span className="text-xs font-bold text-[#171717]">
            {summary.totalOrders} {summary.totalOrders === 1 ? 'order' : 'orders'} on {selectedDate}
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {availableDates.map((d) => {
            const isSelected = d.dateKey === selectedDate;
            return (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => {
                  setSelectedDate(d.dateKey);
                  setSelectedOrder(null);
                  setSearchParams({}, { replace: true });
                }}
                className={[
                  'shrink-0 min-w-[116px] rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'border-[#D71920] bg-[#D71920] text-white shadow-sm'
                    : 'border-[#171717]/12 bg-[#FCF9F4] text-[#171717] hover:border-[#D71920]/50',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={[
                      'text-[11px] font-bold uppercase tracking-wider',
                      isSelected ? 'text-[#F7F0E5]' : 'text-[#5C554E]',
                    ].join(' ')}
                  >
                    {d.isToday ? 'Today' : d.weekday}
                  </span>
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold',
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F7F0E5] text-[#D71920]',
                    ].join(' ')}
                  >
                    {d.orderCount}
                  </span>
                </div>
                <p className="mt-1 font-display text-sm font-black">
                  {d.dayNum} {d.monthShort}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Daily Summary Cards */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Total Orders</p>
          <p className="font-display text-xl font-black text-[#171717] mt-0.5">
            {summary.totalOrders}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Completed</p>
          <p className="font-display text-xl font-black text-emerald-700 mt-0.5">
            {summary.completedOrders}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Pending</p>
          <p className="font-display text-xl font-black text-[#C9962B] mt-0.5">
            {summary.pendingOrders}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Cancelled</p>
          <p className="font-display text-xl font-black text-[#D71920] mt-0.5">
            {summary.cancelledOrders}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Order Value</p>
          <p className="font-display text-xl font-black text-[#171717] mt-0.5">
            {formatCurrency(summary.totalOrderValue)}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Paid Amount</p>
          <p className="font-display text-xl font-black text-emerald-700 mt-0.5">
            {formatCurrency(summary.paidAmount)}
          </p>
        </Card>
        <Card padding="p-3.5">
          <p className="text-[11px] font-bold uppercase text-[#5C554E]">Pending Pay</p>
          <p className="font-display text-xl font-black text-[#D71920] mt-0.5">
            {formatCurrency(summary.pendingPaymentAmount)}
          </p>
        </Card>
      </div>

      {/* Search, Status, Payment Filters & Sort */}
      <Card padding="p-4" className="space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search Order ID, customer name or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={Search}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={[
                  'rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer',
                  statusFilter === st
                    ? 'bg-[#D71920] text-white'
                    : 'bg-[#F7F0E5] text-[#171717]',
                ].join(' ')}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#171717]/8 text-xs">
          <select
            value={paymentStatusFilter}
            onChange={(e) => setPaymentStatusFilter(e.target.value)}
            aria-label="Filter by payment status"
            className="rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 font-semibold text-[#171717]"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="PENDING">Payment: PENDING</option>
            <option value="PAID">Payment: PAID</option>
          </select>

          <select
            value={paymentMethodFilter}
            onChange={(e) => setPaymentMethodFilter(e.target.value)}
            aria-label="Filter by payment method"
            className="rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 font-semibold text-[#171717]"
          >
            <option value="ALL">All Payment Methods</option>
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort orders"
            className="rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 font-semibold text-[#171717]"
          >
            <option value="newest">Sort: Pending First / Newest</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="highest">Sort: Highest Amount</option>
            <option value="lowest">Sort: Lowest Amount</option>
          </select>
        </div>
      </Card>

      {/* Orders List & Detail Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <Card padding="p-6" className="text-sm text-[#5C554E]">
              Loading orders for {selectedDate}...
            </Card>
          ) : orders.length === 0 ? (
            <Card padding="p-6" className="text-sm text-[#5C554E]">
              No matching orders found for {selectedDate}.
            </Card>
          ) : (
            orders.map((order) => {
              const isSelected = selectedOrder?.order_code === order.order_code;
              const isHighlighted = targetOrderCode === order.order_code;
              const isActionable =
                order.order_status !== 'COMPLETED' && order.order_status !== 'CANCELLED';

              return (
                <Card
                  key={order.id}
                  padding="p-4 sm:p-5"
                  className={[
                    isSelected || isHighlighted
                      ? '!border-2 !border-[#D71920] ring-2 ring-[#D71920]/20'
                      : '',
                    isActionable ? '!bg-[#FDF6E3]/55' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => handleSelectClick(order)}
                        className="font-mono text-sm font-extrabold text-[#D71920] hover:underline cursor-pointer"
                      >
                        {order.order_code}
                      </button>
                      <p className="text-sm font-bold text-[#171717] mt-0.5">
                        {order.customer_name} • {order.customer_mobile}
                      </p>
                      <p className="text-xs text-[#5C554E]">{order.istFormattedTime}</p>
                    </div>

                    <div className="text-right space-y-1">
                      <Badge
                        tone={
                          order.order_status === 'COMPLETED'
                            ? 'veg'
                            : order.order_status === 'CANCELLED'
                              ? 'nonVeg'
                              : 'gold'
                        }
                      >
                        {order.order_status}
                      </Badge>
                      <p className="font-display text-lg font-black text-[#171717]">
                        {formatCurrency(order.total_amount)}
                      </p>
                      <p className="text-[11px] font-semibold text-[#5C554E]">
                        {order.payment_preference} • {order.payment_status}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#171717]/8 flex flex-wrap gap-2">
                    {isActionable && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleStatusChange(order.order_code, 'COMPLETED')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ORDER COMPLETED
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(order.order_code, 'CANCELLED')}
                        >
                          <XCircle className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                          ORDER CANCELLED
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant={isSelected ? 'primary' : 'ghost'}
                      onClick={() => handleSelectClick(order)}
                    >
                      {isSelected ? 'Hide Details' : 'View Details'}
                    </Button>
                  </div>

                  {/* Inline Order Details right inside the clicked card on mobile/tablet */}
                  {isSelected && (
                    <div className="lg:hidden mt-4 pt-4 border-t border-[#171717]/10 space-y-4">
                      <div className="rounded-xl bg-[#F7F0E5] p-3.5 text-xs space-y-1">
                        <p>
                          <strong>Customer:</strong> {order.customer_name} ({order.customer_mobile})
                        </p>
                        <p>
                          <strong>Pickup:</strong> {order.pickup_location}
                        </p>
                        <p>
                          <strong>Payment Status:</strong> {order.payment_status} ({order.payment_preference})
                        </p>
                      </div>

                      <ul className="divide-y divide-[#171717]/8 text-sm">
                        {(order.order_items || []).map((item) => (
                          <li key={item.id} className="py-2 flex justify-between gap-3">
                            <div>
                              <span className="font-bold">{item.quantity}×</span>{' '}
                              {item.product_name_snapshot}
                              {Array.isArray(item.addons_snapshot) &&
                                item.addons_snapshot.length > 0 && (
                                  <p className="text-xs text-[#5C554E]">
                                    + {item.addons_snapshot.map((a) => a.name).join(', ')}
                                  </p>
                                )}
                            </div>
                            <span className="font-bold">{formatCurrency(item.line_total)}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="border-t border-[#171717]/10 pt-3 flex justify-between font-display text-base font-black">
                        <span>Total</span>
                        <span className="text-[#D71920]">{formatCurrency(order.total_amount)}</span>
                      </div>

                      <a
                        href={`${getApiBaseUrl()}/api/admin/orders/${order.order_code}/receipt`}
                        target="_blank"
                        rel="noreferrer"
                        className="block"
                      >
                        <Button variant="outline" fullWidth size="sm">
                          <Download className="h-4 w-4" aria-hidden="true" />
                          Download Receipt PDF
                        </Button>
                      </a>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>

        <div className="hidden lg:block lg:col-span-5">
          {selectedOrder ? (
            <Card padding="p-6" className="sticky top-20 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-extrabold text-[#171717]">
                  {selectedOrder.order_code}
                </h2>
                <Badge
                  tone={
                    selectedOrder.order_status === 'COMPLETED'
                      ? 'veg'
                      : selectedOrder.order_status === 'CANCELLED'
                        ? 'nonVeg'
                        : 'gold'
                  }
                >
                  {selectedOrder.order_status}
                </Badge>
              </div>
              <div className="rounded-xl bg-[#F7F0E5] p-3.5 text-xs space-y-1">
                <p>
                  <strong>Customer:</strong> {selectedOrder.customer_name} (
                  {selectedOrder.customer_mobile})
                </p>
                <p>
                  <strong>Pickup:</strong> {selectedOrder.pickup_location}
                </p>
                <p>
                  <strong>Payment Status:</strong> {selectedOrder.payment_status} (
                  {selectedOrder.payment_preference})
                </p>
              </div>

              {selectedOrder.order_status !== 'COMPLETED' &&
                selectedOrder.order_status !== 'CANCELLED' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() =>
                        handleStatusChange(selectedOrder.order_code, 'COMPLETED')
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ORDER COMPLETED
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() =>
                        handleStatusChange(selectedOrder.order_code, 'CANCELLED')
                      }
                    >
                      <XCircle className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                      ORDER CANCELLED
                    </Button>
                  </div>
                )}

              <ul className="divide-y divide-[#171717]/8 text-sm">
                {(selectedOrder.order_items || []).map((item) => (
                  <li key={item.id} className="py-2 flex justify-between gap-3">
                    <div>
                      <span className="font-bold">{item.quantity}×</span>{' '}
                      {item.product_name_snapshot}
                      {Array.isArray(item.addons_snapshot) &&
                        item.addons_snapshot.length > 0 && (
                          <p className="text-xs text-[#5C554E]">
                            + {item.addons_snapshot.map((a) => a.name).join(', ')}
                          </p>
                        )}
                    </div>
                    <span className="font-bold">{formatCurrency(item.line_total)}</span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[#171717]/10 pt-3 flex justify-between font-display text-lg font-black">
                <span>Total</span>
                <span className="text-[#D71920]">
                  {formatCurrency(selectedOrder.total_amount)}
                </span>
              </div>

              <a
                href={`${getApiBaseUrl()}/api/admin/orders/${selectedOrder.order_code}/receipt`}
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                <Button variant="outline" fullWidth>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Receipt PDF
                </Button>
              </a>
            </Card>
          ) : (
            <Card padding="p-6" className="text-sm text-[#5C554E] text-center">
              Select an order or click a notification to inspect full order details.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
