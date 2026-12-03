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

/**
 * Rich, appetizing Fresh Fruits collage SVG for the Coming Soon category card.
 * Features Watermelon, Apple, Banana, Grapes, Papaya, Muskmelon, and Guava.
 */
export function FreshFruitsCollage({ className = '' }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="fruitBackdrop" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#2A1F18" />
          <stop offset="65%" stopColor="#171717" />
          <stop offset="100%" stopColor="#0E0E0E" />
        </radialGradient>
        <linearGradient id="watermelonRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F02E36" />
          <stop offset="100%" stopColor="#B81219" />
        </linearGradient>
        <linearGradient id="papayaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF9B3D" />
          <stop offset="100%" stopColor="#E65C1C" />
        </linearGradient>
        <linearGradient id="appleGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EB2D34" />
          <stop offset="100%" stopColor="#A60F15" />
        </linearGradient>
        <linearGradient id="bananaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCE166" />
          <stop offset="100%" stopColor="#E3A924" />
        </linearGradient>
      </defs>

      <rect width="320" height="200" fill="url(#fruitBackdrop)" />
      {/* Subtle warm glow */}
      <circle cx="160" cy="96" r="78" fill="#E9B84C" fillOpacity="0.09" />

      {/* Muskmelon (back-left) */}
      <circle cx="76" cy="92" r="30" fill="#D9A84E" />
      <circle cx="76" cy="92" r="24" fill="#F2C879" />
      <path d="M54 84 Q76 74 98 84 M56 102 Q76 112 96 102" stroke="#C78E2E" strokeWidth="1.5" strokeOpacity="0.5" />

      {/* Papaya slice (back-right) */}
      <g transform="rotate(14 236 86)">
        <ellipse cx="236" cy="86" rx="34" ry="20" fill="#709A27" />
        <ellipse cx="236" cy="86" rx="29" ry="15" fill="url(#papayaGrad)" />
        <ellipse cx="236" cy="86" rx="14" ry="6" fill="#4A2B18" />
        <circle cx="230" cy="85" r="2" fill="#171717" />
        <circle cx="236" cy="87" r="2" fill="#171717" />
        <circle cx="242" cy="85" r="2" fill="#171717" />
      </g>

      {/* Watermelon wedge (center-top) */}
      <g transform="translate(108, 42)">
        <path d="M8 52 C24 88, 80 88, 96 52 Z" fill="#4E9424" />
        <path d="M13 52 C27 81, 77 81, 91 52 Z" fill="#E8F0D8" />
        <path d="M16 52 C29 76, 75 76, 88 52 Z" fill="url(#watermelonRed)" />
        <circle cx="38" cy="60" r="1.8" fill="#171717" />
        <circle cx="52" cy="64" r="1.8" fill="#171717" />
        <circle cx="66" cy="60" r="1.8" fill="#171717" />
      </g>

      {/* Banana (left-foreground) */}
      <path
        d="M42 128 C58 148, 98 150, 120 124 C106 135, 72 136, 48 122 Z"
        fill="url(#bananaGrad)"
      />
      <path d="M42 128 L46 121" stroke="#6E4E1B" strokeWidth="3" strokeLinecap="round" />

      {/* Red Apple (center-left) */}
      <g transform="translate(114, 92)">
        <path
          d="M28 14 C16 6, 4 16, 6 32 C8 48, 20 56, 28 52 C36 56, 48 48, 50 32 C52 16, 40 6, 28 14 Z"
          fill="url(#appleGrad)"
        />
        <path d="M28 14 Q30 4 36 2" stroke="#5A3921" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M31 8 C38 2, 46 4, 46 10 C40 12, 34 12, 31 8 Z" fill="#68A82B" />
        <ellipse cx="18" cy="24" rx="4" ry="8" transform="rotate(-18 18 24)" fill="#FFFFFF" fillOpacity="0.22" />
      </g>

      {/* Guava (center-right) */}
      <g transform="translate(168, 96)">
        <circle cx="24" cy="26" r="22" fill="#77B832" />
        <circle cx="24" cy="26" r="17" fill="#F29CA3" fillOpacity="0.35" />
        <path d="M24 4 L26 -2" stroke="#4D6E1B" strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* Grapes cluster (right-foreground) */}
      <g transform="translate(216, 98)">
        <circle cx="16" cy="14" r="8" fill="#7B3FA0" />
        <circle cx="30" cy="14" r="8" fill="#8C4DB5" />
        <circle cx="23" cy="24" r="8" fill="#6A328E" />
        <circle cx="36" cy="24" r="8" fill="#7B3FA0" />
        <circle cx="29" cy="35" r="8" fill="#8C4DB5" />
        <path d="M23 6 L25 -2" stroke="#5EA324" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
