import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import freshFruitsImg from '../../assets/fresh-fruits-coming-soon.jpg';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BRAND_INFO } from '../../services/mockData';
import { Badge } from './Badge';
import { Button } from './Button';

const UPCOMING_FRUITS = [
  '🍎 Apples',
  '🍌 Bananas',
  '🍇 Grapes',
  'Papaya',
  'Muskmelon',
  'Watermelon',
  'Guava',
  'Seasonal Fruits',
];

/**
 * Single category card for FRESH FRUITS (Coming Soon) + modal on click.
 * Displays no prices and no add-to-cart controls until the Owner activates it.
 */
export function FreshFruitsCard({ className = '' }) {
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#171717] text-left shadow-md ring-1 ring-[#E9B84C]/35 cursor-pointer ${className}`}
      >
        <img
          src={freshFruitsImg}
          alt="Fresh Fruits Coming Soon"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute top-3 left-3">
          <Badge tone="gold">COMING SOON</Badge>
        </div>
        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-black text-white">
              FRESH FRUITS
            </h3>
            <p className="text-xs text-[#F7F0E5]/85 line-clamp-1 mt-0.5">
              Apples, Bananas, Grapes, Papaya, Watermelon &amp; more
            </p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E9B84C] text-[#171717] transition-colors group-hover:bg-[#D71920] group-hover:text-white">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fresh-fruits-coming-soon-title"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md overflow-hidden rounded-3xl bg-[#FCF9F4] text-[#171717] shadow-2xl border border-[#171717]/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-44 bg-[#171717]">
                <img
                  src={freshFruitsImg}
                  alt="Fresh Fruits Coming Soon"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white hover:bg-[#D71920] transition-colors cursor-pointer"
                  aria-label="Close Coming Soon dialog"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-3 left-5 flex items-center gap-2.5">
                  <Badge tone="gold">COMING SOON</Badge>
                  <h3
                    id="fresh-fruits-coming-soon-title"
                    className="font-display text-xl font-black text-white"
                  >
                    FRESH FRUITS
                  </h3>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-[#5C554E] leading-relaxed">
                  Our <strong className="text-[#171717]">Fresh Fruits</strong> category is launching soon at{' '}
                  <strong className="text-[#171717]">{BRAND_INFO.pickupLocation}</strong>. Ordering will open once seasonal stock is live.
                </p>

                <div className="rounded-2xl bg-[#F7F0E5] p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#D71920] mb-2">
                    Upcoming Selection
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-xs font-semibold text-[#171717]">
                    {UPCOMING_FRUITS.map((fruit) => (
                      <span
                        key={fruit}
                        className="rounded-full bg-white px-2.5 py-1 border border-[#171717]/10"
                      >
                        {fruit}
                      </span>
                    ))}
                  </div>
                </div>

                <Button type="button" fullWidth onClick={() => setOpen(false)}>
                  Got It
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
