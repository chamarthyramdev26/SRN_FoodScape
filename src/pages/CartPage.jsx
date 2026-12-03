import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, MapPin, Minus, Plus, Trash2 } from 'lucide-react';
import { VegIndicator } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { FoodArtwork } from '../components/common/FoodArtwork';
import { EmptyCartFoodIllustration } from '../components/common/FoodGraphics';
import { PageHeader } from '../components/layout/PageHeader';
import { useCart } from '../context/CartContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency } from '../utils/formatters';

export function CartPage() {
  const { items, subtotal, totalItems, estimatedPrepMins, updateQuantity, removeItem, clearCart } =
    useCart();
  const prefersReduced = useReducedMotion();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Your Cart"
        subtitle="Review your selected items before entering your pickup contact details."
        backTo="/menu"
        backLabel="Continue Browsing"
        actions={
          items.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearCart}>
              <Trash2 className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
              Clear Cart
            </Button>
          )
        }
      />

      {items.length === 0 ? (
        <Card className="flex flex-col items-center justify-center text-center py-12 px-6">
          <EmptyCartFoodIllustration />
          <h2 className="mt-4 font-display text-2xl font-extrabold text-[#171717]">
            Your cart is empty
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#5C554E]">
            Add freshly made snacks, chilled coolers, or quick nibbles from the menu to get started.
          </p>
          <Link to="/menu" className="mt-6 inline-block">
            <Button>Explore Menu</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-4">
            <AnimatePresence mode="popLayout">
              {items.map((item) => (
                <motion.div
                  key={item.cartItemId}
                  layout={!prefersReduced}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, transition: { duration: 0.18 } }
                  }
                  transition={{ duration: 0.25 }}
                >
                  <Card padding="p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl">
                          <FoodArtwork
                            imageUrl={item.imageUrl}
                            palette={item.palette}
                            label={item.name}
                            size="sm"
                            className="h-full w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <VegIndicator isVeg={item.isVeg} />
                            <h2 className="font-display text-lg font-bold text-[#171717]">
                              {item.name}
                            </h2>
                          </div>
                          {item.selectedAddons?.length > 0 && (
                            <p className="text-xs text-[#5C554E]">
                              Add-ons: {item.selectedAddons.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          <p className="text-sm font-semibold text-[#D71920]">
                            {formatCurrency(item.unitPrice)} each
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="inline-flex items-center rounded-full border border-[#171717]/15 bg-[#FCF9F4] p-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white cursor-pointer"
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white cursor-pointer"
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="text-right min-w-[72px]">
                          <p className="font-display text-lg font-extrabold text-[#171717]">
                            {formatCurrency(item.unitPrice * item.quantity)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.cartItemId)}
                          className="rounded-lg p-2 text-[#5C554E] hover:bg-[#FDE8E9] hover:text-[#D71920] transition-colors cursor-pointer"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="lg:col-span-4">
            <Card padding="p-6" className="sticky top-28 space-y-5">
              <h2 className="font-display text-xl font-extrabold text-[#171717]">
                Order Summary
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#5C554E]">
                  <span>Items ({totalItems})</span>
                  <span className="font-semibold text-[#171717]">
                    {formatCurrency(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C554E]">
                  <span>Estimated Prep</span>
                  <span className="font-semibold text-[#171717]">
                    ~{estimatedPrepMins} mins
                  </span>
                </div>
                <div className="flex justify-between text-[#5C554E]">
                  <span>Advance Payment</span>
                  <span className="font-semibold text-emerald-700">₹0 (Pay on Pickup)</span>
                </div>
              </div>

              <div className="border-t border-[#171717]/10 pt-4 flex items-center justify-between">
                <span className="font-display text-base font-bold text-[#171717]">
                  Payable at Pickup
                </span>
                <motion.span
                  key={subtotal}
                  initial={prefersReduced ? false : { scale: 1.08 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.2 }}
                  className="font-display text-2xl font-black text-[#D71920]"
                >
                  {formatCurrency(subtotal)}
                </motion.span>
              </div>

              <div className="rounded-xl bg-[#F7F0E5] p-3.5 text-xs text-[#5C554E] flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Collect at <strong className="text-[#171717]">{BRAND_INFO.pickupLocation}</strong>.
                  Choose UPI or Cash at the next step.
                </span>
              </div>

              <Link to="/checkout" className="block">
                <Button fullWidth size="lg">
                  Proceed to Checkout
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
