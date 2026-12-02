import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Lock, MapPin, Receipt } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingState } from '../components/common/LoadingState';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { apiRequest, getApiBaseUrl } from '../services/apiClient';
import { formatCurrency } from '../utils/formatters';

export function OrderHistoryPage() {
  const { isAuthenticated } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    apiRequest('/api/orders')
      .then((data) => setOrders(data.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Card padding="p-6 sm:p-8" className="text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8E9] text-[#D71920]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#171717]">
            Sign in to View Order History
          </h1>
          <p className="text-sm text-[#5C554E]">
            Your past orders and downloadable PDF receipts are strictly private to your
            account.
          </p>
          <Link to="/login" state={{ from: '/orders/history' }}>
            <Button size="lg">Sign In</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Order History"
        subtitle="Your past and active orders at VIT-AP Main Gate."
        backTo="/dashboard"
        backLabel="Back to Dashboard"
      />

      {loading ? (
        <LoadingState label="Loading your order history..." count={2} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="You haven't placed an order yet. Explore our menu to get started!"
          actionLabel="Explore Menu"
          actionTo="/menu"
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id} padding="p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#171717]/8 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7F0E5] text-[#D71920]">
                    <Receipt className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-extrabold text-[#171717]">
                      {order.order_code}
                    </h2>
                    <p className="text-xs text-[#5C554E]">{order.istFormattedTime}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge tone={order.order_status === 'COLLECTED' ? 'veg' : 'gold'}>
                    {order.order_status}
                  </Badge>
                  <Badge tone="ivory">
                    <MapPin className="h-3 w-3 text-[#D71920]" aria-hidden="true" />
                    {order.pickup_location}
                  </Badge>
                </div>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <ul className="space-y-1 text-sm text-[#171717]">
                  {(order.order_items || []).map((item) => (
                    <li key={item.id}>
                      <strong>{item.quantity}×</strong> {item.product_name_snapshot}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                  <div className="text-right">
                    <p className="text-xs text-[#5C554E]">
                      {order.payment_preference} • {order.payment_status}
                    </p>
                    <p className="font-display text-xl font-black text-[#D71920]">
                      {formatCurrency(order.total_amount)}
                    </p>
                  </div>
                  <a
                    href={`${getApiBaseUrl()}/api/orders/${order.order_code}/receipt`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm">
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Receipt
                    </Button>
                  </a>
                  <Link to="/orders/track">
                    <Button variant="secondary" size="sm">
                      Track
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
