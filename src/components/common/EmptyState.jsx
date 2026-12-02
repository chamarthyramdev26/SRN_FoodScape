import { Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from './Button';

export function EmptyState({
  icon: Icon = Utensils,
  title = 'Nothing here yet',
  description = 'Explore our menu to discover fresh snacks and bold refreshments.',
  actionLabel = 'Explore Menu',
  actionTo = '/menu',
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#171717]/15 bg-white/80 px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F7F0E5] text-[#D71920]">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="font-display text-xl font-bold text-[#171717]">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-[#5C554E]">{description}</p>
      {actionLabel && (
        <div className="mt-6">
          {onAction ? (
            <Button onClick={onAction}>{actionLabel}</Button>
          ) : (
            <Link to={actionTo}>
              <Button>{actionLabel}</Button>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
