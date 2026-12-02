import { forwardRef, useId } from 'react';

export const Input = forwardRef(function Input(
  { label, error, hint, id, className = '', leftIcon: LeftIcon, ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-semibold text-[#171717]"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {LeftIcon && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[#5C554E]">
            <LeftIcon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          className={[
            'w-full rounded-xl border bg-white px-4 py-3 text-sm text-[#171717] placeholder:text-[#5C554E]/60',
            'transition-colors duration-150',
            LeftIcon ? 'pl-10' : '',
            error
              ? 'border-[#D71920] focus:border-[#D71920]'
              : 'border-[#171717]/15 focus:border-[#D71920]',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={error ? 'true' : 'false'}
          {...props}
        />
      </div>
      {error && (
        <p className="text-xs font-medium text-[#D71920]" role="alert">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-[#5C554E]">{hint}</p>}
    </div>
  );
});
