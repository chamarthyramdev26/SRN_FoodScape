import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandLogo } from './BrandLogo';

const INTRO_STORAGE_KEY = 'srn_intro_seen_v1';

function SugarcaneJuicePop({ className = '' }) {
  return (
    <svg viewBox="0 0 120 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="introJuiceGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8E94A" />
          <stop offset="55%" stopColor="#86C427" />
          <stop offset="100%" stopColor="#568A14" />
        </linearGradient>
        <linearGradient id="introGlassSheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      {/* Juice splash droplets */}
      <path d="M24 38 C16 28, 12 20, 18 16 C24 12, 28 24, 24 38 Z" fill="#A3DC39" />
      <circle cx="96" cy="28" r="4.5" fill="#B8E94A" />
      <circle cx="104" cy="42" r="3" fill="#E9B84C" />
      {/* Glass body */}
      <path
        d="M32 34 L88 34 L80 124 C79.5 128, 76 131, 71 131 L49 131 C44 131, 40.5 128, 40 124 Z"
        fill="rgba(255,255,255,0.12)"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="2"
      />
      {/* Sugarcane juice liquid */}
      <path
        d="M35 48 L85 48 L78 122 C77.5 125, 75 127, 71 127 L49 127 C45 127, 42.5 125, 42 122 Z"
        fill="url(#introJuiceGrad)"
      />
      {/* Foam top */}
      <ellipse cx="60" cy="48" rx="25" ry="5" fill="#D9F58C" />
      {/* Ice cubes */}
      <rect x="44" y="54" width="14" height="14" rx="3" transform="rotate(-12 44 54)" fill="#FFFFFF" fillOpacity="0.45" />
      <rect x="62" y="58" width="13" height="13" rx="3" transform="rotate(14 62 58)" fill="#FFFFFF" fillOpacity="0.38" />
      {/* Glass highlight */}
      <path d="M38 40 L44 122 L52 122 L47 40 Z" fill="url(#introGlassSheen)" />
      {/* Straw */}
      <path d="M68 48 L78 14 L88 11" stroke="#D71920" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SugarcanePiecesPop({ className = '' }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="introCaneGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E9B84C" />
          <stop offset="50%" stopColor="#93B834" />
          <stop offset="100%" stopColor="#5D841B" />
        </linearGradient>
      </defs>
      {/* Leaf */}
      <path d="M62 46 C78 24, 98 22, 108 30 C92 40, 78 46, 62 46 Z" fill="#5EA324" />
      {/* Stalk 1 */}
      <g transform="rotate(-18 46 66)">
        <rect x="34" y="24" width="18" height="36" rx="4" fill="url(#introCaneGrad)" stroke="#426111" strokeWidth="1.5" />
        <rect x="34" y="62" width="18" height="38" rx="4" fill="url(#introCaneGrad)" stroke="#426111" strokeWidth="1.5" />
        <ellipse cx="43" cy="24" rx="9" ry="3" fill="#F2DC88" />
      </g>
      {/* Stalk 2 */}
      <g transform="rotate(12 72 72)">
        <rect x="62" y="38" width="16" height="32" rx="4" fill="url(#introCaneGrad)" stroke="#426111" strokeWidth="1.5" />
        <rect x="62" y="72" width="16" height="32" rx="4" fill="url(#introCaneGrad)" stroke="#426111" strokeWidth="1.5" />
        <ellipse cx="70" cy="38" rx="8" ry="2.8" fill="#F2DC88" />
      </g>
    </svg>
  );
}

function SodaBottlePop({ className = '' }) {
  return (
    <svg viewBox="0 0 100 140" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="introSodaGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#9B0F14" />
          <stop offset="45%" stopColor="#E62229" />
          <stop offset="80%" stopColor="#D71920" />
          <stop offset="100%" stopColor="#7A0A0E" />
        </linearGradient>
      </defs>
      {/* Bottle cap */}
      <rect x="41" y="12" width="18" height="7" rx="2" fill="#E9B84C" />
      {/* Bottle neck & body */}
      <path
        d="M42 19 L58 19 L60 44 C68 54, 72 64, 72 78 L72 120 C72 126, 67 130, 61 130 L39 130 C33 130, 28 126, 28 120 L28 78 C28 64, 32 54, 40 44 Z"
        fill="url(#introSodaGrad)"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.8"
      />
      {/* Label */}
      <rect x="30" y="76" width="40" height="24" rx="3" fill="#F7F0E5" />
      <rect x="34" y="82" width="32" height="5" rx="2" fill="#D71920" />
      <rect x="39" y="90" width="22" height="4" rx="2" fill="#E9B84C" />
      {/* Glossy highlight & fizz bubbles */}
      <path d="M35 56 C33 66, 33 102, 35 118" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
      <circle cx="58" cy="58" r="2" fill="#FFFFFF" fillOpacity="0.7" />
      <circle cx="62" cy="66" r="1.5" fill="#FFFFFF" fillOpacity="0.6" />
      <circle cx="54" cy="112" r="2" fill="#FFFFFF" fillOpacity="0.5" />
    </svg>
  );
}

function SnackBowlPop({ className = '' }) {
  return (
    <svg viewBox="0 0 130 110" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="introBowlGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2B2623" />
          <stop offset="100%" stopColor="#12100E" />
        </linearGradient>
      </defs>
      {/* Golden crispy snacks */}
      <ellipse cx="48" cy="54" rx="14" ry="9" transform="rotate(-14 48 54)" fill="#E9B84C" />
      <ellipse cx="76" cy="52" rx="15" ry="9" transform="rotate(12 76 52)" fill="#D9982B" />
      <ellipse cx="62" cy="46" rx="16" ry="10" fill="#F2C963" />
      <ellipse cx="40" cy="60" rx="12" ry="7" fill="#D71920" fillOpacity="0.85" />
      <ellipse cx="86" cy="60" rx="12" ry="7" fill="#E59E34" />
      {/* Fresh garnish */}
      <path d="M56 36 C60 28, 68 28, 70 36 C64 40, 58 39, 56 36 Z" fill="#5EA324" />
      {/* Ceramic bowl */}
      <path
        d="M20 58 H110 C106 84, 88 96, 65 96 C42 96, 24 84, 20 58 Z"
        fill="url(#introBowlGrad)"
        stroke="#E9B84C"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <ellipse cx="65" cy="58" rx="45" ry="7" stroke="#E9B84C" strokeOpacity="0.35" strokeWidth="1.5" />
    </svg>
  );
}

const POP_UP_FOOD_ITEMS = [
  {
    id: 'sugarcane-juice',
    Component: SugarcaneJuicePop,
    delay: 1.05,
    positionClass: 'left-[4%] bottom-[11%] sm:left-[7%] sm:bottom-auto sm:top-[34%]',
    sizeClass: 'h-20 w-20 sm:h-28 sm:w-28 md:h-32 md:w-32',
    finalRotate: -6,
  },
  {
    id: 'sugarcane-pieces',
    Component: SugarcanePiecesPop,
    delay: 1.4,
    positionClass: 'hidden sm:block left-[12%] bottom-[12%] md:left-[15%]',
    sizeClass: 'h-24 w-24 md:h-28 md:w-28',
    finalRotate: 8,
  },
  {
    id: 'soda-bottle',
    Component: SodaBottlePop,
    delay: 1.75,
    positionClass: 'right-[4%] bottom-[11%] sm:right-[7%] sm:bottom-auto sm:top-[32%]',
    sizeClass: 'h-20 w-20 sm:h-28 sm:w-28 md:h-32 md:w-32',
    finalRotate: 8,
  },
  {
    id: 'snack-bowl',
    Component: SnackBowlPop,
    delay: 2.1,
    positionClass: 'hidden sm:block right-[11%] bottom-[12%] md:right-[14%]',
    sizeClass: 'h-24 w-28 md:h-28 md:w-32',
    finalRotate: -5,
  },
];

/**
 * Full-screen cinematic opening animation:
 * - Clean Deep Black (#171717) background with zero background clutter
 * - Exact original SRN FOODSCAPE logo without any rectangular border/frame
 * - Coordinated food items rising smoothly from below the screen around the logo
 * - Tagline: BIG FLAVOURS. BOLD REFRESHMENT.
 */
export function CinematicIntro({ onComplete }) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  });

  const finishIntro = () => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
    setVisible(false);
    onComplete?.();
  };

  useEffect(() => {
    if (!visible) {
      onComplete?.();
      return undefined;
    }

    if (reducedMotion) {
      finishIntro();
      return undefined;
    }

    const timer = setTimeout(() => {
      finishIntro();
    }, 4300);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reducedMotion]);

  return (
    <AnimatePresence>
      {visible && !reducedMotion && (
        <motion.div
          key="srn-cinematic-intro"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#171717] text-[#F7F0E5] px-6"
          role="dialog"
          aria-label="SRN FOODSCAPE brand introduction"
        >
          <button
            type="button"
            onClick={finishIntro}
            className="absolute top-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#F7F0E5]/20 bg-[#171717]/90 px-4 py-2 text-xs font-bold text-[#F7F0E5] hover:border-[#E9B84C] hover:text-[#E9B84C] transition-colors cursor-pointer"
          >
            Skip Intro
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Coordinated Food Items Rising from Below Screen Around the Logo */}
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
            {POP_UP_FOOD_ITEMS.map(({ id, Component, delay, positionClass, sizeClass, finalRotate }) => (
              <motion.div
                key={id}
                initial={{ y: '60vh', opacity: 0, scale: 0.72, rotate: 0 }}
                animate={{
                  y: [null, -10, 0],
                  opacity: [0, 1, 1],
                  scale: [0.72, 1.06, 1],
                  rotate: finalRotate,
                }}
                exit={{ y: -24, opacity: 0, scale: 0.9 }}
                transition={{
                  duration: 0.85,
                  delay,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`absolute ${positionClass}`}
              >
                <Component
                  className={`${sizeClass} drop-shadow-[0_14px_24px_rgba(0,0,0,0.6)]`}
                />
              </motion.div>
            ))}
          </div>

          {/* Main Logo Focal Stage (No rectangular border, box, card, or outline) */}
          <div className="relative z-20 flex flex-col items-center text-center max-w-xl w-full">
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 16 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: [16, 0, -5, 0],
              }}
              transition={{
                opacity: { duration: 0.75, delay: 0.2, ease: [0.22, 1, 0.36, 1] },
                scale: { duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] },
                y: { duration: 3.4, delay: 0.2, ease: 'easeInOut' },
              }}
              className="relative w-full max-w-[300px] sm:max-w-[440px] md:max-w-[480px]"
            >
              <BrandLogo
                variant="full"
                className="w-full h-auto mix-blend-lighten drop-shadow-[0_0_32px_rgba(233,184,76,0.22)]"
                alt="SRN FOODSCAPE Official Logo"
              />

              {/* Subtle Light Sweep Across Logo */}
              <motion.div
                initial={{ x: '-110%', opacity: 0 }}
                animate={{ x: '130%', opacity: [0, 0.6, 0] }}
                transition={{ duration: 1.2, delay: 1.0, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 mix-blend-screen"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(247,240,229,0.22) 50%, transparent 100%)',
                }}
                aria-hidden="true"
              />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 2.35, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 font-display text-sm sm:text-xl font-black tracking-[0.14em] text-[#F7F0E5]"
            >
              BIG FLAVOURS. <span className="text-[#E9B84C]">BOLD REFRESHMENT.</span>
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
