const TONE_CLASSES = {
  red: 'bg-[#D71920] text-white',
  redSoft: 'bg-[#D71920]/10 text-[#D71920] border border-[#D71920]/20',
  gold: 'bg-[#E9B84C] text-[#171717]',
  goldSoft: 'bg-[#E9B84C]/25 text-[#171717] border border-[#E9B84C]/40',
  dark: 'bg-[#171717] text-white',
  ivory: 'bg-[#F7F0E5] text-[#171717] border border-[#171717]/10',
  veg: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  nonVeg: 'bg-rose-50 text-rose-800 border border-rose-200',
};

export function Badge({ children, tone = 'redSoft', className = '' }) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide',
        TONE_CLASSES[tone] || TONE_CLASSES.redSoft,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}

export function VegIndicator({ isVeg }) {
  return (
    <span
      className={[
        'inline-flex h-4 w-4 items-center justify-center rounded-sm border',
        isVeg ? 'border-emerald-700' : 'border-[#D71920]',
      ].join(' ')}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={[
          'h-2 w-2 rounded-full',
          isVeg ? 'bg-emerald-700' : 'bg-[#D71920]',
        ].join(' ')}
      />
    </span>
  );
}
