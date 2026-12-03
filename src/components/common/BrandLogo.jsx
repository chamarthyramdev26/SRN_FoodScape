import officialCircleLogo from '../../assets/srn-logo-circle.png';

export function BrandLogo({
  variant = 'compact',
  className = '',
  alt = 'SRN FOODSCAPE Official Logo',
}) {
  return (
    <img
      src={officialCircleLogo}
      alt={alt}
      className={[
        'rounded-full object-contain select-none shrink-0',
        variant === 'compact' ? 'h-10 w-10 sm:h-11 sm:w-11' : 'w-full h-auto aspect-square',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
