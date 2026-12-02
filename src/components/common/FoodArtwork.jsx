import { useState } from 'react';
import {
  Coffee,
  CupSoda,
  Flame,
  Layers,
  Package,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';

const ICON_MAP = {
  flame: Flame,
  utensils: UtensilsCrossed,
  cup: CupSoda,
  coffee: Coffee,
  sparkles: Sparkles,
  layers: Layers,
  package: Package,
};

/**
 * Renders Supabase Storage product photography when available,
 * or falls back to the SRN FOODSCAPE branded vector placeholder.
 */
export function FoodArtwork({
  imageUrl = null,
  palette = { bg: '#D71920', accent: '#E9B84C', icon: 'utensils' },
  label = 'SRN Signature',
  className = '',
  size = 'md',
}) {
  const [imgError, setImgError] = useState(false);

  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={label}
        onError={() => setImgError(true)}
        className={['object-cover w-full h-full', className].filter(Boolean).join(' ')}
        loading="lazy"
      />
    );
  }

  const Icon = ICON_MAP[palette?.icon] || UtensilsCrossed;
  const bg = palette?.bg || '#D71920';
  const accent = palette?.accent || '#E9B84C';

  const iconSizes = {
    sm: 'h-7 w-7',
    md: 'h-12 w-12',
    lg: 'h-16 w-16',
  };

  return (
    <div
      className={[
        'relative overflow-hidden flex items-center justify-center select-none',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        background: `linear-gradient(135deg, ${bg} 0%, #171717 100%)`,
      }}
      aria-label={`${label} artwork`}
    >
      <div
        className="absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-25 blur-xl"
        style={{ backgroundColor: accent }}
      />
      <div
        className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full opacity-15"
        style={{ backgroundColor: '#F7F0E5' }}
      />
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-2 text-center px-3">
        <div
          className="flex items-center justify-center rounded-2xl p-3.5 shadow-lg backdrop-blur-sm"
          style={{
            backgroundColor: 'rgba(247, 240, 229, 0.14)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            color: accent,
          }}
        >
          <Icon className={iconSizes[size] || iconSizes.md} strokeWidth={1.8} />
        </div>
        {size !== 'sm' && (
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F7F0E5]/75">
            SRN Fresh Kitchen
          </span>
        )}
      </div>
    </div>
  );
}
