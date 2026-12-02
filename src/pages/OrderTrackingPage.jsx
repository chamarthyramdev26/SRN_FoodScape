import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Download,
  Lock,
  MapPin,
  PackageCheck,
  Search,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { Input } from '../components/common/Input';
import { LoadingState } from '../components/common/LoadingState';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiRequest, getApiBaseUrl } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

const STATUS_SEQUENCE = ['RECEIVED', 'PREPARING', 'READY', 'COLLECTED'];

export function OrderTrackingPage() {
  const { isAuthenticated } = useAuth();
  const { lastOrder } = useCart();

  const [orderLookup, setOrderLookup] = useState(lastOrder?.order_code || '');
  const [activeOrder, setActiveOrder] = useState(lastOrder || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    if (lastOrder) {
      setActiveOrder(lastOrder);
      setOrderLookup(lastOrder.order_code);
      return;
    }

    setLoading(true);
    apiRequest('/api/orders')
      .then((data) => {
        const latest = data.orders?.[0] || null;
        setActiveOrder(latest);
        if (latest) setOrderLookup(latest.order_code);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated, lastOrder]);

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!orderLookup.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(
        `/api/orders/${encodeURIComponent(orderLookup.trim())}`
      );
      setActiveOrder(data.order);
    } catch (err) {
      setError(err.message || 'Order not found for your account.');
      setActiveOrder(null);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Card padding="p-6 sm:p-8" className="text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8E9] text-[#D71920]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#171717]">
            Sign in to Track Your Orders
          </h1>
          <p className="text-sm text-[#5C554E]">
            For your privacy, order tracking is restricted to the signed-in customer.
          </p>
          <Link to="/login" state={{ from: '/orders/track' }}>
            <Button size="lg">Sign In</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const currentIdx = Math.max(
    0,
    STATUS_SEQUENCE.indexOf(activeOrder?.order_status || 'RECEIVED')
  );

  const steps = [
    { label: 'Order Received', icon: CheckCircle2, done: currentIdx >= 0 },
    { label: 'Freshly Preparing', icon: ChefHat, done: currentIdx >= 1 },
    { label: 'Ready at VIT-AP Main Gate', icon: PackageCheck, done: currentIdx >= 2 },
    { label: 'Collected & Paid', icon: Clock, done: currentIdx >= 3 },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Track Order"
        subtitle="Check live preparation status for your VIT-AP Main Gate pickup."
      />

      <Card padding="p-6" className="mb-6 space-y-3">
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Enter Order ID (e.g., SRN-20261202-0001)"
              value={orderLookup}
              onChange={(e) => setOrderLookup(e.target.value)}
              leftIcon={Search}
              aria-label="Order ID"
            />
          </div>
          <Button type="submit">Check Status</Button>
        </form>
        {error && <p className="text-xs font-semibold text-[#D71920]">{error}</p>}
      </Card>

      {loading ? (
        <LoadingState label="Fetching your order status..." count={1} />
      ) : !activeOrder ? (
        <EmptyState
          title="No order selected"
          description="Place an order from our menu or enter your Order ID above to track it."
          actionLabel="Explore Menu"
          actionTo="/menu"
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card padding="p-6" className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
                    Order Reference
                  </p>
                  <h2 className="font-display text-2xl font-extrabold text-[#171717]">
                    {activeOrder.order_code}
                  </h2>
                </div>
                <Badge tone="gold">{activeOrder.order_status}</Badge>
              </div>

              <ol className="space-y-4">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <li key={step.label} className="flex items-center gap-4">
                      <div
                        className={[
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                          step.done
                            ? 'bg-[#D71920] text-white'
                            : 'bg-[#F7F0E5] text-[#5C554E]',
                        ].join(' ')}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <p
                        className={[
                          'text-sm font-bold',
                          step.done ? 'text-[#171717]' : 'text-[#5C554E]',
                        ].join(' ')}
                      >
                        {index + 1}. {step.label}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card padding="p-6" className="space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#171717]">
                Pickup Summary
              </h2>
              <div className="rounded-xl bg-[#F7F0E5] p-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-bold text-[#171717]">
                  <MapPin className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
                  {BRAND_INFO.pickupLocation}
                </div>
                <p className="text-xs text-[#5C554E]">
                  Placed (IST): {activeOrder.istFormattedTime}
                </p>
                <p className="text-xs text-[#5C554E]">
                  Payment: <strong>{activeOrder.payment_preference}</strong> (
                  {activeOrder.payment_status})
                </p>
              </div>

              <ul className="divide-y divide-[#171717]/8 text-sm">
                {(activeOrder.order_items || activeOrder.items || []).map((item) => (
                  <li key={item.id} className="py-2.5 flex justify-between">
                    <span>
                      <strong>{item.quantity}×</strong>{' '}
                      {item.product_name_snapshot || item.name}
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(item.line_total ?? item.unit_final_price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[#171717]/10 pt-3 flex justify-between items-center">
                <span className="font-bold text-[#171717]">Total on Collection</span>
                <span className="font-display text-xl font-black text-[#D71920]">
                  {formatCurrency(activeOrder.total_amount)}
                </span>
              </div>

              <a
                href={`${getApiBaseUrl()}/api/orders/${activeOrder.order_code}/receipt`}
                target="_blank"
                rel="noreferrer"
                className="block"
              >
                <Button variant="outline" fullWidth>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download PDF Receipt
                </Button>
              </a>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
