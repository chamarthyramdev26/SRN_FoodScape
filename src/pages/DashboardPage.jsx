import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  History,
  LogOut,
  MapPin,
  Settings,
  ShoppingBag,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

const QUICK_LINKS = [
  {
    to: '/menu',
    title: 'Browse Menu',
    desc: 'Order snacks, coolers & nibbles',
    icon: UtensilsCrossed,
  },
  {
    to: '/orders/track',
    title: 'Track Active Order',
    desc: 'Check VIT-AP Main Gate readiness',
    icon: Compass,
  },
  {
    to: '/orders/history',
    title: 'Order History',
    desc: 'View past orders & PDF receipts',
    icon: History,
  },
  {
    to: '/reviews',
    title: 'Reviews',
    desc: 'Read & share food feedback',
    icon: Star,
  },
  {
    to: '/settings',
    title: 'Account Settings',
    desc: 'MPIN, profile & payment preference',
    icon: Settings,
  },
];

export function DashboardPage() {
  const { customer, isAuthenticated, logout } = useAuth();
  const { totalItems, subtotal } = useCart();
  const [recentOrder, setRecentOrder] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    apiRequest('/api/orders')
      .then((data) => setRecentOrder(data.orders?.[0] || null))
      .catch(() => setRecentOrder(null));
  }, [isAuthenticated]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <PageHeader
        title={isAuthenticated ? `Hello, ${customer.name}` : 'Customer Dashboard'}
        subtitle="Manage your orders, pickup preferences, and account settings from one place."
        actions={
          <div className="flex flex-wrap gap-2.5">
            <Link to="/menu">
              <Button>Order Now</Button>
            </Link>
            {isAuthenticated ? (
              <Button variant="outline" onClick={logout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out
              </Button>
            ) : (
              <Link to="/login">
                <Button variant="secondary">Sign In</Button>
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card padding="p-5" className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
            Collection Point
          </p>
          <p className="font-display text-lg font-extrabold text-[#171717] flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
            {BRAND_INFO.pickupLocation}
          </p>
          <p className="text-xs text-[#5C554E]">
            Preferred Payment: {customer?.preferredPayment || 'UPI'} on pickup
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
            Current Cart
          </p>
          <p className="font-display text-2xl font-extrabold text-[#171717] flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            {totalItems} {totalItems === 1 ? 'item' : 'items'}
          </p>
          <p className="text-xs text-[#5C554E]">
            Subtotal: {formatCurrency(subtotal)}
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
            Recent Order
          </p>
          {recentOrder ? (
            <>
              <div className="flex items-center justify-between">
                <p className="font-display text-lg font-extrabold text-[#171717]">
                  {recentOrder.order_code}
                </p>
                <Badge tone="gold">{recentOrder.order_status}</Badge>
              </div>
              <p className="text-xs text-[#5C554E]">
                {formatCurrency(recentOrder.total_amount)} • {recentOrder.payment_preference}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#5C554E] pt-1">
              {isAuthenticated ? 'No orders placed yet.' : 'Sign in to view your orders.'}
            </p>
          )}
        </Card>
      </div>

      <div>
        <h2 className="font-display text-xl font-extrabold text-[#171717] mb-4">
          Customer Shortcuts
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to}>
                <Card hover padding="p-5" className="h-full flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F7F0E5] text-[#D71920]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#171717]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#5C554E]">{item.desc}</p>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
