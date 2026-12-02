import { forwardRef } from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#D71920] text-white hover:bg-[#B01218] active:scale-[0.99] shadow-[0_8px_20px_rgba(215,25,32,0.22)]',
  secondary:
    'bg-[#171717] text-white hover:bg-[#2B2B2B] active:scale-[0.99]',
  gold:
    'bg-[#E9B84C] text-[#171717] hover:bg-[#d9a73b] active:scale-[0.99]',
  outline:
    'border border-[#171717]/20 bg-white text-[#171717] hover:border-[#D71920] hover:text-[#D71920]',
  ghost:
    'bg-transparent text-[#171717] hover:bg-[#171717]/5',
};

const SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-xs font-semibold rounded-full',
  md: 'px-5 py-2.5 text-sm font-semibold rounded-full',
  lg: 'px-7 py-3.5 text-base font-bold rounded-full',
};

export const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    className = '',
    type = 'button',
    disabled = false,
    fullWidth = false,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  );
});
