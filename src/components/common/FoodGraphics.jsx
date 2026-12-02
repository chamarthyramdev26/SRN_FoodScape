import { motion } from 'framer-motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * Minimalist sugarcane stalk & lime splash SVG accent.
 */
export function SugarcaneStalkGraphic({ className = 'h-20 w-20', opacity = 0.18 }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      style={{ opacity }}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="28" y="18" width="16" height="36" rx="4" />
      <rect x="28" y="58" width="16" height="38" rx="4" />
      <path d="M44 48 C62 38, 76 42, 86 52 C72 56, 58 56, 44 52 Z" />
      <path d="M44 64 C60 60, 74 66, 82 76 C68 78, 56 74, 44 68 Z" />
      <circle cx="88" cy="30" r="3" fill="#E9B84C" stroke="none" />
      <circle cx="96" cy="40" r="2" fill="#D71920" stroke="none" />
    </svg>
  );
}

/**
 * Minimalist rising soda fizz bubbles SVG accent.
 */
export function SodaFizzGraphic({ className = 'h-16 w-16', opacity = 0.2 }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ opacity }}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="34" cy="72" r="6" />
      <circle cx="56" cy="54" r="9" stroke="#E9B84C" />
      <circle cx="42" cy="34" r="4.5" fill="#E9B84C" stroke="none" />
      <circle cx="68" cy="26" r="5.5" />
      <circle cx="28" cy="22" r="3" fill="#D71920" stroke="none" />
    </svg>
  );
}

/**
 * Minimalist masala bowl & herb leaf SVG accent.
 */
export function MasalaBowlGraphic({ className = 'h-16 w-16', opacity = 0.16 }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      style={{ opacity }}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M24 64 H96 C92 86, 78 98, 60 98 C42 98, 28 86, 24 64 Z" />
      <path d="M36 58 Q48 44 60 56 Q72 44 84 58" stroke="#E9B84C" />
      <path d="M56 42 C56 30, 68 24, 78 24 C78 34, 70 42, 56 42 Z" stroke="#D71920" />
    </svg>
  );
}

/**
 * Bespoke illustrated empty-cart food graphic (sugarcane cup + masala bowl).
 */
export function EmptyCartFoodIllustration() {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={reducedMotion ? false : { scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-[#F7F0E5] border border-[#D71920]/20"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 96 96"
        className="h-16 w-16"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Sugarcane Cup */}
        <path
          d="M24 32 L30 74 H50 L56 32 Z"
          fill="#E9B84C"
          fillOpacity="0.28"
          stroke="#171717"
          strokeWidth="2.5"
        />
        <path d="M38 32 L44 16 L52 14" stroke="#D71920" strokeWidth="2.5" />
        {/* Snack Bowl */}
        <path
          d="M48 56 H80 C78 68, 70 74, 64 74 C58 74, 50 68, 48 56 Z"
          fill="#D71920"
          fillOpacity="0.18"
          stroke="#171717"
          strokeWidth="2.5"
        />
        <circle cx="60" cy="50" r="2.5" fill="#D71920" />
        <circle cx="68" cy="48" r="2.5" fill="#E9B84C" />
      </svg>
    </motion.div>
  );
}
