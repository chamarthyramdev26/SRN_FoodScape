import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Button } from './Button';

const CONFETTI_PIECES = [
  { id: 1, x: -240, y: -180, rotate: 140, color: '#D71920', size: 12, delay: 0.05 },
  { id: 2, x: 240, y: -190, rotate: -160, color: '#E9B84C', size: 14, delay: 0.08 },
  { id: 3, x: -200, y: 160, rotate: 210, color: '#F7F0E5', size: 10, delay: 0.1 },
  { id: 4, x: 210, y: 170, rotate: -190, color: '#D71920', size: 12, delay: 0.12 },
  { id: 5, x: -120, y: -230, rotate: 95, color: '#E9B84C', size: 11, delay: 0.07 },
  { id: 6, x: 130, y: -220, rotate: -110, color: '#F7F0E5', size: 13, delay: 0.11 },
  { id: 7, x: -270, y: -20, rotate: 180, color: '#E9B84C', size: 10, delay: 0.14 },
  { id: 8, x: 270, y: 10, rotate: -145, color: '#D71920', size: 13, delay: 0.09 },
  { id: 9, x: -90, y: 210, rotate: 120, color: '#D71920', size: 11, delay: 0.15 },
  { id: 10, x: 95, y: 220, rotate: -125, color: '#E9B84C', size: 12, delay: 0.13 },
  { id: 11, x: 0, y: -250, rotate: 240, color: '#F7F0E5', size: 14, delay: 0.06 },
  { id: 12, x: -165, y: -115, rotate: 75, color: '#D71920', size: 9, delay: 0.16 },
  { id: 13, x: 165, y: -115, rotate: -75, color: '#E9B84C', size: 9, delay: 0.17 },
  { id: 14, x: -150, y: 110, rotate: 155, color: '#E9B84C', size: 10, delay: 0.18 },
  { id: 15, x: 150, y: 110, rotate: -155, color: '#F7F0E5', size: 10, delay: 0.19 },
];

export function OrderSuccessCelebration({
  visible,
  orderCode,
  estimatedMinutes,
  onDone,
}) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!visible) return undefined;
    if (reducedMotion) {
      onDone?.();
      return undefined;
    }
    const timer = setTimeout(() => {
      onDone?.();
    }, 3400);
    return () => clearTimeout(timer);
  }, [visible, reducedMotion, onDone]);

  return (
    <AnimatePresence>
      {visible && !reducedMotion && (
        <motion.div
          key="order-success-celebration"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03, transition: { duration: 0.45 } }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#171717] text-[#F7F0E5] px-6"
          role="dialog"
          aria-label="Order placed celebration"
        >
          {/* Ambient radial glow */}
          <div
            className="pointer-events-none absolute h-96 w-96 rounded-full bg-[#D71920]/30 blur-3xl"
            aria-hidden="true"
          />

          {/* Confetti & particle burst */}
          {CONFETTI_PIECES.map((piece) => (
            <motion.span
              key={piece.id}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
              animate={{
                x: piece.x,
                y: piece.y,
                scale: [0, 1.2, 0.9],
                opacity: [1, 1, 0],
                rotate: piece.rotate,
              }}
              transition={{ duration: 1.8, delay: piece.delay, ease: 'easeOut' }}
              style={{
                width: piece.size,
                height: piece.size,
                backgroundColor: piece.color,
              }}
              className="pointer-events-none absolute rounded-sm"
              aria-hidden="true"
            />
          ))}

          <div className="relative z-10 max-w-lg w-full text-center space-y-5">
            {/* Animated Large Success Checkmark */}
            <motion.div
              initial={{ scale: 0, rotate: -25 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
              className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#D71920] text-white shadow-2xl ring-8 ring-[#E9B84C]/30"
            >
              <Check className="h-12 w-12" strokeWidth={3} aria-hidden="true" />
            </motion.div>

            {/* Heading */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.35 }}
              className="space-y-2"
            >
              <h2 className="font-display text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                ORDER PLACED
                <span className="block text-[#E9B84C]">SUCCESSFULLY! 🎉</span>
              </h2>
              <p className="text-sm sm:text-base text-[#F7F0E5]/85">
                Your order has been received successfully. We&apos;re getting it ready fresh!
              </p>
            </motion.div>

            {/* Prominent Order ID & Dynamic Preparation ETA */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.55 }}
              className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm space-y-3"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E9B84C]">
                  Order ID
                </p>
                <p className="font-mono text-xl sm:text-2xl font-black text-white mt-0.5">
                  {orderCode}
                </p>
              </div>
              <div className="border-t border-white/15 pt-3.5 space-y-1.5 text-center">
                <p className="font-display text-base sm:text-lg font-extrabold text-white leading-snug">
                  🎉 Your order will be ready in just{' '}
                  <span className="text-[#E9B84C]">{estimatedMinutes} minutes</span>! ⏱️
                </p>
                <p className="font-display text-sm sm:text-base font-bold text-[#F7F0E5]/90 leading-snug">
                  😊 Come and collect your order! 🛍️
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
            >
              <Button size="md" variant="gold" onClick={onDone}>
                View Order Details
              </Button>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
