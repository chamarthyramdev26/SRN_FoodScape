import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MessageSquarePlus, Star } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { SodaFizzGraphic } from '../components/common/FoodGraphics';
import { Input } from '../components/common/Input';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { useMenu } from '../hooks/useMenu';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { apiRequest } from '../services/apiClient';

export function ReviewsPage() {
  const { isAuthenticated } = useAuth();
  const { products } = useMenu();
  const prefersReduced = useReducedMotion();

  const [reviews, setReviews] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const loadReviews = () => {
    apiRequest('/api/feedback')
      .then((data) => setReviews(data.reviews || []))
      .catch(() => setReviews([]));
  };

  useEffect(() => {
    loadReviews();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    apiRequest('/api/orders')
      .then((data) => {
        const list = data.orders || [];
        setOrders(list);
        if (list[0]) setSelectedOrderId(list[0].id);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleSubmit = async (isSkipped = false) => {
    setStatusNote('');
    try {
      await apiRequest('/api/feedback', {
        method: 'POST',
        body: {
          orderId: selectedOrderId || null,
          productId: selectedProductId || null,
          rating,
          reviewText: isSkipped ? null : comment.trim() || null,
          isSkipped,
        },
      });
      setComment('');
      setStatusNote(isSkipped ? 'Feedback skipped.' : 'Thank you! Your review has been saved.');
      loadReviews();
    } catch (err) {
      setStatusNote(err.message || 'Could not submit feedback.');
    }
  };

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 overflow-hidden">
      <div className="pointer-events-none absolute -top-6 right-4 hidden lg:block">
        <SodaFizzGraphic opacity={0.14} className="h-32 w-24" />
      </div>
      <PageHeader
        title="Customer Reviews"
        subtitle="Verified feedback with customer privacy protection (first name & initial only)."
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <EmptyState
              title="No reviews yet"
              description="Be the first to share feedback on your SRN FOODSCAPE order!"
              actionLabel="Browse Menu"
              actionTo="/menu"
            />
          ) : (
            reviews.map((review, index) => (
              <motion.div
                key={review.id}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.05, 0.25) }}
              >
                <Card padding="p-6" className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1 text-[#E9B84C]">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                    <Badge tone="ivory">{review.item}</Badge>
                  </div>
                  <p className="text-sm sm:text-base text-[#171717] leading-relaxed">
                    “{review.comment}”
                  </p>
                  <div className="flex items-center justify-between text-xs text-[#5C554E] pt-2 border-t border-[#171717]/8">
                    <span className="font-bold text-[#171717]">{review.author}</span>
                    <span>{review.date}</span>
                  </div>
                </Card>
              </motion.div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <Card padding="p-6" className="space-y-5">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
              <h2 className="font-display text-xl font-extrabold text-[#171717]">
                Leave Feedback
              </h2>
            </div>

            {!isAuthenticated ? (
              <div className="space-y-3 text-sm text-[#5C554E]">
                <p>Sign in to submit order-linked feedback.</p>
                <Link to="/login" state={{ from: '/reviews' }}>
                  <Button fullWidth>Sign In to Review</Button>
                </Link>
              </div>
            ) : (
              <>
                {statusNote && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#D71920]/20 bg-[#FDE8E9] p-3 text-xs font-medium text-[#171717]"
                  >
                    {statusNote}
                  </div>
                )}

                <div className="space-y-4">
                  {orders.length > 0 && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="feedback-order"
                        className="block text-sm font-semibold text-[#171717]"
                      >
                        Link to Order (Optional)
                      </label>
                      <select
                        id="feedback-order"
                        value={selectedOrderId}
                        onChange={(e) => setSelectedOrderId(e.target.value)}
                        className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm text-[#171717]"
                      >
                        <option value="">General Feedback</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.order_code} ({o.istFormattedTime})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {products.length > 0 && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="review-item"
                        className="block text-sm font-semibold text-[#171717]"
                      >
                        Menu Item (Optional)
                      </label>
                      <select
                        id="review-item"
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm text-[#171717]"
                      >
                        <option value="">Overall Order</option>
                        {products.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="block text-sm font-semibold text-[#171717]">
                      Rating
                    </span>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <motion.button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          whileTap={prefersReduced ? undefined : { scale: 0.9 }}
                          whileHover={prefersReduced ? undefined : { scale: 1.08 }}
                          className={[
                            'flex h-9 w-9 items-center justify-center rounded-xl border cursor-pointer transition-colors',
                            value <= rating
                              ? 'border-[#E9B84C] bg-[#FDF6E3] text-[#C9962B]'
                              : 'border-[#171717]/15 bg-white text-[#5C554E]',
                          ].join(' ')}
                          aria-label={`Rate ${value} stars`}
                        >
                          <Star className="h-4 w-4 fill-current" />
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <Input
                    label="Review Comment (Optional)"
                    placeholder="How was the taste and pickup experience?"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />

                  <div className="flex gap-2">
                    <Button onClick={() => handleSubmit(false)} fullWidth>
                      Submit Feedback
                    </Button>
                    <Button variant="ghost" onClick={() => handleSubmit(true)}>
                      Skip
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
