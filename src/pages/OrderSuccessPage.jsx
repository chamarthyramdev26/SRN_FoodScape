import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  History,
  MapPin,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { ContactNumberLink } from '../components/common/ContactNumberLink';
import { Input } from '../components/common/Input';
import { OrderPrepProgress } from '../components/common/OrderPrepProgress';
import { OrderSuccessCelebration } from '../components/common/OrderSuccessCelebration';
import { useCart } from '../context/CartContext';
import { useStoreStatus } from '../hooks/useStoreStatus';
import { apiRequest, getApiBaseUrl } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

export function OrderSuccessPage() {
  const location = useLocation();
  const { lastOrder } = useCart();
  const { contact } = useStoreStatus();

  const [liveOrder, setLiveOrder] = useState(lastOrder);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const celebrateCode = location.state?.celebrateOrderCode;
  const [showCelebration, setShowCelebration] = useState(() => {
    if (!celebrateCode || typeof window === 'undefined') return false;
    return sessionStorage.getItem(`srn_celebrated_${celebrateCode}`) !== '1';
  });

  const handleCelebrationDone = () => {
    if (celebrateCode) {
      try {
        sessionStorage.setItem(`srn_celebrated_${celebrateCode}`, '1');
      } catch {
        // Ignore storage errors
      }
    }
    setShowCelebration(false);
  };

  useEffect(() => {
    setLiveOrder(lastOrder);
    if (!lastOrder?.order_code) return undefined;
    const timer = setInterval(() => {
      apiRequest(`/api/orders/${lastOrder.order_code}`)
        .then((d) => {
          if (d.order) setLiveOrder(d.order);
        })
        .catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [lastOrder]);

  const activeOrder = liveOrder || lastOrder;
  const estimatedMinutes = Number(
    activeOrder?.prepTiming?.estimatedMinutes ||
      activeOrder?.estimated_prep_max_minutes ||
      activeOrder?.calculated_prep_minutes ||
      10
  );

  const handleSubmitFeedback = async (isSkipped = false) => {
    if (!activeOrder?.id) return;
    setFeedbackError('');
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: {
          orderId: activeOrder.id,
          rating,
          reviewText: isSkipped ? null : reviewText.trim() || null,
          isSkipped,
        },
      });
      setFeedbackDone(true);
    } catch (err) {
      setFeedbackError(err.message || 'Could not save feedback.');
    }
  };

  return (
    <>
      <OrderSuccessCelebration
        visible={Boolean(showCelebration && activeOrder?.order_code)}
        orderCode={activeOrder?.order_code}
        estimatedMinutes={estimatedMinutes}
        onDone={handleCelebrationDone}
      />

      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 space-y-6">
        <Card padding="p-6 sm:p-10" className="text-center space-y-6">
          <div className="flex justify-center">
            <BrandLogo variant="compact" className="h-12 w-auto rounded-xl shadow-sm" />
          </div>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <Badge tone="gold">
              {activeOrder ? `Order ${activeOrder.order_code}` : 'Order Confirmed'}
            </Badge>
            <h1 className="font-display text-3xl font-black text-[#171717]">
              ORDER PLACED SUCCESSFULLY! 🎉
            </h1>
            <p className="text-sm text-[#5C554E]">
              Your order has been received successfully. We&apos;re getting it ready fresh
              for pickup at {BRAND_INFO.pickupLocation}.
            </p>
          </div>

          {activeOrder && (
            <div className="space-y-4 text-left">
              <div className="rounded-2xl border border-[#D71920]/20 bg-[#FDE8E9]/45 p-4 text-center">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#D71920]">
                  ESTIMATED PREPARATION TIME
                </p>
                <p className="font-display text-xl font-black text-[#171717] mt-0.5">
                  Approximately {estimatedMinutes} minutes
                </p>
              </div>

              <OrderPrepProgress order={activeOrder} />

              <div className="rounded-2xl bg-[#F7F0E5] p-5 space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C554E]">Order ID</span>
                  <span className="font-mono font-bold text-[#171717]">
                    {activeOrder.order_code}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C554E]">Date & Time (IST)</span>
                  <span className="font-semibold text-[#171717]">
                    {activeOrder.istFormattedTime}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C554E]">Customer</span>
                  <span className="font-bold text-[#171717]">
                    {activeOrder.customer_name} ({activeOrder.customer_mobile})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C554E]">Collection Location</span>
                  <span className="font-bold text-[#171717] inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                    {activeOrder.pickup_location}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#5C554E]">Payment</span>
                  <span className="font-bold text-[#D71920]">
                    Pay on Delivery ({activeOrder.payment_status})
                  </span>
                </div>
                <div className="border-t border-[#171717]/10 pt-2.5 flex justify-between gap-2">
                  <span className="font-bold text-[#171717]">Total Payable</span>
                  <span className="font-display text-lg font-black text-[#D71920]">
                    {formatCurrency(activeOrder.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Customer Contact Number from Backend */}
          <div className="rounded-2xl border border-[#171717]/10 bg-[#FCF9F4] p-4 space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#5C554E]">
              FOR MORE DETAILS, CONTACT US
            </p>
            <div className="flex justify-center">
              <ContactNumberLink
                number={contact.primary}
                isDemoContact={contact.isDemoContact}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-3 pt-1">
            {activeOrder?.order_code && (
              <a
                href={`${getApiBaseUrl()}/api/orders/${activeOrder.order_code}/receipt`}
                target="_blank"
                rel="noreferrer"
              >
                <Button size="lg" variant="gold" fullWidth>
                  <Download className="h-5 w-5" aria-hidden="true" />
                  Download PDF Receipt
                </Button>
              </a>
            )}
            <Link to="/orders/history">
              <Button size="lg" fullWidth>
                <History className="h-5 w-5" aria-hidden="true" />
                Order History
              </Button>
            </Link>
            <Link to="/menu">
              <Button size="lg" variant="outline" fullWidth>
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                Back to Menu
              </Button>
            </Link>
          </div>
        </Card>

        {activeOrder?.id && !feedbackDone && (
          <Card padding="p-6" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-[#171717]">
                Rate Your Ordering Experience
              </h2>
              <button
                type="button"
                onClick={() => handleSubmitFeedback(true)}
                className="text-xs font-bold text-[#5C554E] hover:text-[#D71920] cursor-pointer"
              >
                Skip for now
              </button>
            </div>

            {feedbackError && (
              <p className="text-xs font-semibold text-[#D71920]">{feedbackError}</p>
            )}

            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  className={[
                    'flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer transition-colors',
                    value <= rating
                      ? 'border-[#E9B84C] bg-[#FDF6E3] text-[#C9962B]'
                      : 'border-[#171717]/15 bg-white text-[#5C554E]',
                  ].join(' ')}
                  aria-label={`Rate ${value} stars`}
                >
                  <Star className="h-5 w-5 fill-current" />
                </button>
              ))}
            </div>

            <Input
              label="Optional Review"
              placeholder="Share quick feedback (optional)..."
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
            />

            <div className="flex gap-3">
              <Button onClick={() => handleSubmitFeedback(false)}>Submit Feedback</Button>
              <Button variant="ghost" onClick={() => handleSubmitFeedback(true)}>
                Skip
              </Button>
            </div>
          </Card>
        )}

        {feedbackDone && (
          <Card padding="p-4" className="text-center text-sm font-semibold text-emerald-700">
            Thank you for your feedback!
          </Card>
        )}
      </div>
    </>
  );
}
