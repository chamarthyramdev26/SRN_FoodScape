import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandLogo } from './BrandLogo';

const INTRO_STORAGE_KEY = 'srn_intro_seen_v1';

/**
 * Fast, crisp Deep Black opening reveal (~2.3s):
 * - Complete circular SRN FOODSCAPE logo zooms in together as one image with a subtle bounce-back
 * - Circumferential golden-white light sweep & soft red/gold glow around the circular border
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
    if (!visible) return undefined;

    if (reducedMotion) {
      finishIntro();
      return undefined;
    }

    const timer = setTimeout(() => {
      finishIntro();
    }, 2300);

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
            transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
          }}
          onClick={finishIntro}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#171717] text-[#F7F0E5] px-6 cursor-pointer"
          role="dialog"
          aria-label="SRN FOODSCAPE brand introduction"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              finishIntro();
            }}
            className="absolute top-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#F7F0E5]/20 bg-[#171717]/90 px-4 py-2 text-xs font-bold text-[#F7F0E5] hover:border-[#E9B84C] hover:text-[#E9B84C] transition-colors cursor-pointer"
          >
            Skip Intro
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="relative z-20 flex flex-col items-center text-center">
            {/* Circular Logo Stage */}
            <div className="relative flex items-center justify-center h-60 w-60 sm:h-76 sm:w-76">
              {/* Subtle golden & soft red ambient glow */}
              <motion.div
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: [0, 0.5, 0.38], scale: [0.78, 1.05, 1] }}
                transition={{ duration: 1.1, ease: 'easeOut' }}
                className="pointer-events-none absolute -inset-4 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(233,184,76,0.36) 0%, rgba(215,25,32,0.2) 58%, transparent 78%)',
                }}
                aria-hidden="true"
              />

              {/* Rotating circumferential light sweep around the yellow circular border */}
              <motion.div
                initial={{ opacity: 0, rotate: -90 }}
                animate={{ opacity: [0, 1, 0.9, 0], rotate: 270 }}
                transition={{
                  opacity: { duration: 1.9, times: [0, 0.15, 0.75, 1] },
                  rotate: { duration: 1.85, ease: [0.22, 1, 0.36, 1] },
                }}
                className="pointer-events-none absolute -inset-1 rounded-full"
                style={{
                  background:
                    'conic-gradient(from 0deg, transparent 0deg, rgba(233,184,76,0.88) 38deg, rgba(255,248,220,0.98) 56deg, rgba(215,25,32,0.45) 82deg, transparent 115deg)',
                  WebkitMask:
                    'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
                  mask: 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
                }}
                aria-hidden="true"
              />

              {/* Complete Circular Logo: fast zoom-in + subtle bounce-back as ONE image */}
              <motion.div
                initial={{ opacity: 0, scale: 0.68 }}
                animate={{ opacity: 1, scale: [0.68, 1.06, 1] }}
                transition={{
                  opacity: { duration: 0.35, ease: 'easeOut' },
                  scale: { duration: 0.85, times: [0, 0.72, 1], ease: [0.22, 1, 0.36, 1] },
                }}
                className="relative h-full w-full"
              >
                <BrandLogo
                  variant="full"
                  className="h-full w-full"
                  alt="SRN FOODSCAPE Official Logo"
                />
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 font-display text-sm sm:text-xl font-black tracking-[0.14em] text-[#F7F0E5]"
            >
              BIG FLAVOURS. <span className="text-[#E9B84C]">BOLD REFRESHMENT.</span>
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
