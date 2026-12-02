import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Compass,
  Download,
  MapPin,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { useCart } from '../context/CartContext';
import { apiRequest, getApiBaseUrl } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

export function OrderSuccessPage() {
  const { lastOrder } = useCart();
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const handleSubmitFeedback = async (isSkipped = false) => {
    if (!lastOrder?.id) return;
    setFeedbackError('');
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: {
          orderId: lastOrder.id,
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
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 space-y-6">
      <Card padding="p-6 sm:p-10" className="text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <Badge tone="gold">
            {lastOrder ? `Order ${lastOrder.order_code}` : 'Order Confirmed'}
          </Badge>
          <h1 className="font-display text-3xl font-extrabold text-[#171717]">
            Order Placed Successfully!
          </h1>
          <p className="text-sm text-[#5C554E]">
            Show your Order ID at {BRAND_INFO.pickupLocation} and pay via{' '}
            <strong>{lastOrder?.payment_preference || 'UPI / Cash'}</strong> when you
            collect.
          </p>
        </div>

        {lastOrder && (
          <div className="rounded-2xl bg-[#F7F0E5] p-5 text-left space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-[#5C554E]">Order ID</span>
              <span className="font-mono font-bold text-[#171717]">
                {lastOrder.order_code}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#5C554E]">Date & Time (IST)</span>
              <span className="font-semibold text-[#171717]">
                {lastOrder.istFormattedTime}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#5C554E]">Customer</span>
              <span className="font-bold text-[#171717]">
                {lastOrder.customer_name} ({lastOrder.customer_mobile})
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#5C554E]">Collection Location</span>
              <span className="font-bold text-[#171717] inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                {lastOrder.pickup_location}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#5C554E]">Payment Status</span>
              <span className="font-bold text-[#D71920]">
                {lastOrder.payment_status} ({lastOrder.payment_preference} on collection)
              </span>
            </div>
            <div className="border-t border-[#171717]/10 pt-2.5 flex justify-between gap-2">
              <span className="font-bold text-[#171717]">Total Payable</span>
              <span className="font-display text-lg font-black text-[#D71920]">
                {formatCurrency(lastOrder.total_amount)}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-3 pt-2">
          {lastOrder?.order_code && (
            <a
              href={`${getApiBaseUrl()}/api/orders/${lastOrder.order_code}/receipt`}
              target="_blank"
              rel="noreferrer"
            >
              <Button size="lg" variant="gold" fullWidth>
                <Download className="h-5 w-5" aria-hidden="true" />
                Download PDF Receipt
              </Button>
            </a>
          )}
          <Link to="/orders/track">
            <Button size="lg" fullWidth>
              <Compass className="h-5 w-5" aria-hidden="true" />
              Track Order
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

      {/* Order-Linked Optional Feedback */}
      {lastOrder?.id && !feedbackDone && (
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
  );
}
