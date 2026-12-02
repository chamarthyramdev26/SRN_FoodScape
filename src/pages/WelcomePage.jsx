import { motion } from 'framer-motion';
import { ArrowRight, MapPin, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { BRAND_INFO } from '../services/mockData';

const PILLARS = [
  { letter: 'S', word: 'Snacks', detail: 'Hot, crisp & made to order' },
  { letter: 'R', word: 'Refresh', detail: 'Chilled coolers & cold brews' },
  { letter: 'N', word: 'Nibbles', detail: 'Quick bites between classes' },
];

export function WelcomePage() {
  const reducedMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-[#171717] text-[#F7F0E5] flex flex-col justify-between overflow-hidden relative">
      {/* Subtle Racing Red & Golden Yellow ambient glows */}
      <div
        className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-[#D71920]/30 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-[#E9B84C]/15 blur-3xl"
        aria-hidden="true"
      />

      <header className="relative z-10 mx-auto w-full max-w-6xl px-6 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D71920] font-display text-lg font-black text-white">
            SRN
          </div>
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            {BRAND_INFO.name}
          </span>
        </div>
        <Link to="/login">
          <Button variant="outline" size="sm" className="!bg-transparent !text-white !border-white/25 hover:!border-[#E9B84C] hover:!text-[#E9B84C]">
            Sign In
          </Button>
        </Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-6 py-12 md:py-16">
        <div className="grid gap-12 lg:grid-cols-12 items-center">
          <motion.div
            className="lg:col-span-7 space-y-6"
            initial={reducedMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            <Badge tone="gold" className="!px-4 !py-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Pickup Exclusive: {BRAND_INFO.pickupLocation}
            </Badge>

            <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-white leading-[1.05]">
              BIG FLAVOURS.
              <span className="block text-[#E9B84C]">BOLD REFRESHMENT.</span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-[#F7F0E5]/80 leading-relaxed">
              Welcome to <strong className="text-white">SRN FOODSCAPE</strong> — your
              campus-ready destination for freshly crafted snacks, chilled coolers, and
              quick nibbles. Order ahead and pay via UPI or Cash right when you collect.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to="/menu">
                <Button size="lg" variant="primary">
                  <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
                  Explore Menu
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/home">
                <Button
                  size="lg"
                  variant="outline"
                  className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/20"
                >
                  Enter Storefront
                </Button>
              </Link>
            </div>
          </motion.div>

          <motion.div
            className="lg:col-span-5 space-y-4"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.12 }}
          >
            {PILLARS.map((pillar) => (
              <div
                key={pillar.letter}
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#D71920] font-display text-2xl font-black text-white shadow-md">
                  {pillar.letter}
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {pillar.word}
                  </h2>
                  <p className="text-sm text-[#F7F0E5]/70">{pillar.detail}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-6 pb-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F7F0E5]/60">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#E9B84C]" aria-hidden="true" />
          Phase 1 Frontend Foundation
        </span>
        <span>No advance payment • UPI or Cash at {BRAND_INFO.pickupLocation}</span>
      </footer>
    </div>
  );
}
