import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../common/Badge';

export function PageHeader({ title, subtitle, badge, backTo, backLabel = 'Back', actions }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-2">
        {backTo && (
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5C554E] hover:text-[#D71920] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {backLabel}
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717]">
            {title}
          </h1>
          {badge && <Badge tone="redSoft">{badge}</Badge>}
        </div>
        {subtitle && <p className="max-w-2xl text-sm sm:text-base text-[#5C554E]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
