import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, RefreshCw, Search, XCircle } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

const STATUS_OPTIONS = ['ALL', 'PENDING', 'COMPLETED', 'CANCELLED'];

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const targetOrderCode = searchParams.get('order');

  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');

  const selectOrder = useCallback((order) => {
    setSelectedOrder(order);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const data = await apiRequest(`/api/admin/orders?${params.toString()}`);
      const list = data.orders || [];
      setOrders(list);

      if (targetOrderCode) {
        const found = list.find((o) => o.order_code === targetOrderCode);
        if (found) {
          selectOrder(found);
        } else {
          // Fetch directly if filtered out
          apiRequest(`/api/admin/orders/${encodeURIComponent(targetOrderCode)}`)
            .then((d) => {
              if (d.order) selectOrder(d.order);
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      setActionError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, targetOrderCode, selectOrder]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSelectClick = (order) => {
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
    } catch (err) {
      setActionError(err.message || 'Status update failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management"
        subtitle="Incoming PENDING orders appear first. Mark orders COMPLETED or CANCELLED independently of payment status."
        actions={
          <Button variant="outline" size="sm" onClick={loadOrders}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {actionError && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {actionError}
        </div>
      )}

      <Card padding="p-4" className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex-1 max-w-md">
          <Input
            placeholder="Search Order ID, customer name or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={Search}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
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
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <Card padding="p-6" className="text-sm text-[#5C554E]">
              Loading orders...
            </Card>
          ) : orders.length === 0 ? (
            <Card padding="p-6" className="text-sm text-[#5C554E]">
              No matching orders found.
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
                        Payment: {order.payment_status}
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
                      variant="ghost"
                      onClick={() => handleSelectClick(order)}
                    >
                      View Details
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <div className="lg:col-span-5">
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
