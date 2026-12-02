import logoCompact from '../../assets/srn-logo-compact.jpg';
import logoFull from '../../assets/srn-logo-full.jpg';

export function BrandLogo({
  variant = 'compact',
  className = '',
  alt = 'SRN FOODSCAPE Official Logo',
}) {
  const src = variant === 'full' ? logoFull : logoCompact;

  return (
    <img
      src={src}
      alt={alt}
      className={[
        'object-contain select-none shrink-0',
        variant === 'compact' ? 'h-9 sm:h-10 w-auto rounded-lg bg-[#171717]' : 'w-full h-auto',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
