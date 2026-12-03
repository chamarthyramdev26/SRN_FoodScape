import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandLogo } from './BrandLogo';

const INTRO_STORAGE_KEY = 'srn_intro_seen_v1';

/**
 * Clean, non-blocking brand opening reveal using the official SRN FOODSCAPE logo
 * on a Deep Black (#171717) backdrop. Plays once per session and respects reduced motion.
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
    }, 2000);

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
            transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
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

          <div className="relative z-20 flex flex-col items-center text-center max-w-xl w-full">
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-[300px] sm:max-w-[420px]"
            >
              <BrandLogo
                variant="full"
                className="w-full h-auto mix-blend-lighten"
                alt="SRN FOODSCAPE Official Logo"
              />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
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
