import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandLogo } from './BrandLogo';

const INTRO_STORAGE_KEY = 'srn_intro_seen_v1';

/**
 * Full-screen Deep Black opening reveal centered on the official circular
 * SRN FOODSCAPE logo, with a glowing circumferential light travelling around
 * the yellow circular border and soft golden/red illumination.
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
    }, 3400);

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
            transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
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
              {/* Subtle golden & soft red ambient glow behind the circular logo */}
              <motion.div
                initial={{ opacity: 0, scale: 0.82 }}
                animate={{
                  opacity: [0, 0.48, 0.28, 0.42],
                  scale: [0.82, 1.04, 1, 1.02],
                }}
                transition={{ duration: 2.8, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-4 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(233,184,76,0.34) 0%, rgba(215,25,32,0.18) 58%, transparent 78%)',
                }}
                aria-hidden="true"
              />

              {/* Rotating circumferential light travelling around the yellow circular border */}
              <motion.div
                initial={{ opacity: 0, rotate: -90 }}
                animate={{ opacity: [0, 0.95, 0.85, 0], rotate: 270 }}
                transition={{
                  opacity: { duration: 2.8, times: [0, 0.15, 0.8, 1] },
                  rotate: { duration: 2.6, ease: [0.22, 1, 0.36, 1] },
                }}
                className="pointer-events-none absolute -inset-1 rounded-full"
                style={{
                  background:
                    'conic-gradient(from 0deg, transparent 0deg, rgba(233,184,76,0.85) 36deg, rgba(255,248,220,0.95) 54deg, rgba(215,25,32,0.45) 78deg, transparent 110deg)',
                  WebkitMask:
                    'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
                  mask: 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
                }}
                aria-hidden="true"
              />

              {/* Official Circular Logo (stationary and undistorted) */}
              <motion.div
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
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
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 font-display text-sm sm:text-xl font-black tracking-[0.14em] text-[#F7F0E5]"
            >
              BIG FLAVOURS. <span className="text-[#E9B84C]">BOLD REFRESHMENT.</span>
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
