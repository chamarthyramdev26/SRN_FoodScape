import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { formatCurrency } from '../../utils/formatters';

/**
 * Floating Racing Red cart button shown whenever the cart has >= 1 item
 * (hidden on /cart and /checkout so it never overlaps checkout controls).
 */
export function FloatingCartButton() {
  const { totalItems, subtotal } = useCart();
  const { pathname } = useLocation();
  const prefersReduced = useReducedMotion();

  const hiddenOnRoute = pathname === '/cart' || pathname === '/checkout';
  const visible = totalItems > 0 && !hiddenOnRoute;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="srn-floating-cart"
          initial={prefersReduced ? false : { opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            prefersReduced
              ? { opacity: 0 }
              : { opacity: 0, y: 14, scale: 0.95, transition: { duration: 0.18 } }
          }
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed z-40 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 right-4 sm:left-auto sm:right-6 md:bottom-6"
        >
          <Link
            to="/cart"
            aria-label={`View cart with ${totalItems} ${totalItems === 1 ? 'item' : 'items'}`}
            className="flex items-center justify-between gap-4 rounded-2xl bg-[#D71920] px-5 py-3.5 text-white shadow-[0_14px_34px_rgba(215,25,32,0.38)] ring-2 ring-[#E9B84C]/40 hover:bg-[#B01218] transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E9B84C] px-1 text-[11px] font-black text-[#171717]">
                  {totalItems}
                </span>
              </span>
              <div className="leading-tight">
                <p className="font-display text-sm font-extrabold">
                  {totalItems} {totalItems === 1 ? 'Item' : 'Items'} in Cart
                </p>
                <p className="text-xs text-[#F7F0E5]/90 font-semibold">
                  {formatCurrency(subtotal)}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#E9B84C]">
              View Cart
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
