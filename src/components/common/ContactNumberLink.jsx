import { useState } from 'react';
import { Check, Copy, Phone } from 'lucide-react';

function formatIndianDisplay(tenDigits) {
  const clean = String(tenDigits || '').replace(/\D/g, '');
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  }
  return tenDigits || '9000000000';
}

export function ContactNumberLink({
  number = '9000000000',
  isDemoContact = false,
  dark = false,
}) {
  const [copied, setCopied] = useState(false);
  const clean = String(number || '9000000000').replace(/\D/g, '');
  const telHref = `tel:+91${clean}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(clean);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <a
        href={telHref}
        className={[
          'inline-flex items-center gap-1.5 font-display font-extrabold underline-offset-2 hover:underline',
          dark ? 'text-[#E9B84C]' : 'text-[#D71920]',
        ].join(' ')}
      >
        <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{formatIndianDisplay(clean)}</span>
      </a>

      <button
        type="button"
        onClick={handleCopy}
        className={[
          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer',
          dark
            ? 'border-white/20 bg-white/10 text-white hover:border-[#E9B84C]'
            : 'border-[#171717]/15 bg-white text-[#171717] hover:border-[#D71920]',
        ].join(' ')}
        aria-label={`Copy contact number ${clean}`}
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" aria-hidden="true" />
            Copy
          </>
        )}
      </button>

      {isDemoContact && (
        <span
          className={[
            'text-[10px] font-semibold uppercase tracking-wider',
            dark ? 'text-white/55' : 'text-[#5C554E]',
          ].join(' ')}
        >
          (Temporary Demo Contact)
        </span>
      )}
    </div>
  );
}
