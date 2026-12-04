import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Banknote, CheckCircle2, Lock, MapPin, Phone, User } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { Input } from '../components/common/Input';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useRestaurant } from '../context/RestaurantContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useStoreStatus } from '../hooks/useStoreStatus';
import { apiRequest } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';
import { isValidMobile, isValidName } from '../utils/validators';

export function CheckoutPage() {
  const navigate = useNavigate();
  const { customer, isAuthenticated } = useAuth();
  const { items, subtotal, setLastOrder, hydrateFromServer } = useCart();
  const { selectedRestaurant } = useRestaurant();
  const cartRestaurantId = items.find((i) => i.restaurantId)?.restaurantId || selectedRestaurant?.id || null;
  const { businessStatus } = useStoreStatus(cartRestaurantId);
  const prefersReduced = useReducedMotion();

  const [customerName, setCustomerName] = useState(customer?.name || '');
  const [customerMobile, setCustomerMobile] = useState(customer?.mobile || '');
  const paymentPreference = customer?.preferredPayment || 'Cash';
  const [offerCode, setOfferCode] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKey = useMemo(() => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `srn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, []);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <EmptyState
          title="No items to checkout"
          description="Your cart is currently empty. Add items from our menu before proceeding to checkout."
          actionLabel="Browse Menu"
          actionTo="/menu"
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Card padding="p-6 sm:p-8" className="text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDE8E9] text-[#D71920]">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#171717]">
            Sign in to Place Your Order
          </h1>
          <p className="text-sm text-[#5C554E]">
            Sign in with your 4-digit MPIN or Google account to place your order and
            download your PDF receipt. Your cart items will be saved.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link to="/login" state={{ from: '/checkout' }}>
              <Button size="lg" fullWidth>
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button size="lg" variant="outline" fullWidth>
                Create Account
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidName(customerName)) {
      nextErrors.customerName = 'Please enter your name (at least 2 characters).';
    }
    if (!isValidMobile(customerMobile)) {
      nextErrors.customerMobile = 'Enter a valid 10-digit Indian mobile number.';
    }
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        customerMobile: customerMobile.trim(),
        paymentPreference,
        idempotencyKey,
        ...(cartRestaurantId ? { restaurantId: cartRestaurantId } : {}),
        ...(offerCode.trim() ? { offerCode: offerCode.trim().toUpperCase() } : {}),
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          selectedAddonIds: (i.selectedAddons || []).map((a) => a.id),
        })),
      };

      const data = await apiRequest('/api/orders', {
        method: 'POST',
        body: payload,
      });

      setLastOrder(data.order);
      await hydrateFromServer();
      navigate('/order-success', {
        replace: true,
        state: { celebrateOrderCode: data.order.order_code },
      });
    } catch (err) {
      setServerError(err.message || 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Checkout"
        subtitle="Only your name and mobile number are required. Pay when you collect your order."
        backTo="/cart"
        backLabel="Back to Cart"
      />

      <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#171717]/8 bg-[#FCF9F4] px-4 py-3 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5 text-[#D71920]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          1. Contact Details
        </span>
        <span className="h-px flex-1 bg-[#171717]/15" aria-hidden="true" />
        <span className="inline-flex items-center gap-1.5 text-[#5C554E]">
          2. Confirm &amp; Collect at {BRAND_INFO.pickupLocation}
        </span>
      </div>

      {businessStatus && !businessStatus.isOpen && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#D71920]/40 bg-[#FDE8E9] p-4 text-sm font-semibold text-[#D71920]"
        >
          Store is currently closed ({businessStatus.reason}) — {businessStatus.nextOpeningText}. Ordering is disabled while closed.
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#D71920]/30 bg-[#FDE8E9] p-4 text-sm font-semibold text-[#D71920]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid gap-8 lg:grid-cols-12" noValidate>
        <div className="lg:col-span-7 space-y-6">
          <Card padding="p-6" className="space-y-5">
            <h2 className="font-display text-xl font-extrabold text-[#171717]">
              Customer Details
            </h2>

            <Input
              label="Full Name"
              placeholder="Enter your name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              error={errors.customerName}
              leftIcon={User}
              autoComplete="name"
            />

            <Input
              label="Mobile Number"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={customerMobile}
              onChange={(e) =>
                setCustomerMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              error={errors.customerMobile}
              leftIcon={Phone}
              autoComplete="tel"
            />
          </Card>

          <Card padding="p-6" className="space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#171717]">
              Collection & Payment
            </h2>

            <div className="rounded-xl bg-[#F7F0E5] p-4 flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
                  Fixed Collection Location
                </p>
                <p className="font-display text-base font-bold text-[#171717]">
                  {BRAND_INFO.pickupLocation}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#171717]/12 bg-[#FCF9F4] p-4 flex items-start gap-3">
              <Banknote className="h-5 w-5 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-base font-bold text-[#171717]">
                  Pay on Delivery
                </p>
                <p className="text-xs text-[#5C554E] mt-0.5">
                  Pay as you wish on delivery (UPI or Cash). No online or advance payment is collected here.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <motion.div
          className="lg:col-span-5"
          initial={prefersReduced ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Card padding="p-6" className="space-y-4 sticky top-28">
            <h2 className="font-display text-xl font-extrabold text-[#171717]">
              Items Summary
            </h2>
            <ul className="divide-y divide-[#171717]/8 text-sm">
              {items.map((item) => (
                <li key={item.cartItemId} className="py-2.5 flex justify-between gap-3">
                  <span className="text-[#171717]">
                    <strong>{item.quantity}×</strong> {item.name}
                  </span>
                  <span className="font-semibold text-[#171717]">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="border-t border-[#171717]/10 pt-4 space-y-3">
              <Input
                label="Offer Code (Optional)"
                placeholder="Enter promo code"
                value={offerCode}
                onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
              />
            </div>

            <div className="border-t border-[#171717]/10 pt-4 flex items-center justify-between">
              <span className="font-display text-base font-bold text-[#171717]">
                Payable on Collection
              </span>
              <span className="font-display text-2xl font-black text-[#D71920]">
                {formatCurrency(subtotal)}
              </span>
            </div>

            <Button
              type="submit"
              fullWidth
              size="lg"
              disabled={submitting || (businessStatus && !businessStatus.isOpen)}
            >
              {businessStatus && !businessStatus.isOpen
                ? 'Store Closed'
                : submitting
                  ? 'Confirming Order...'
                  : 'PLACE ORDER'}
            </Button>
          </Card>
        </motion.div>
      </form>
    </div>
  );
}
