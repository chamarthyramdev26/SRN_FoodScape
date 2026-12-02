import { Link } from 'react-router-dom';
import { Clock, Plus, Star } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency, formatPrepTime } from '../../utils/formatters';
import { Badge, VegIndicator } from './Badge';
import { Button } from './Button';
import { FoodArtwork } from './FoodArtwork';

export function ProductCard({ item }) {
  const { addItem } = useCart();

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-[#171717]/8 srn-card-shadow srn-card-shadow-hover">
      <Link
        to={`/menu/${item.id}`}
        className="relative block aspect-[4/3] overflow-hidden"
      >
        <FoodArtwork
          imageUrl={item.imageUrl}
          palette={item.palette}
          label={item.name}
          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {item.badge && <Badge tone="gold">{item.badge}</Badge>}
        </div>
        <div className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#171717] shadow-sm flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-[#E9B84C] text-[#E9B84C]" aria-hidden="true" />
          <span>{item.rating}</span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <VegIndicator isVeg={item.isVeg} />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C554E]">
              {item.category}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-[#5C554E]">
            <Clock className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
            {formatPrepTime(item.prepTime)}
          </span>
        </div>

        <Link to={`/menu/${item.id}`} className="mt-2 block">
          <h3 className="font-display text-lg font-bold text-[#171717] group-hover:text-[#D71920] transition-colors">
            {item.name}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm text-[#5C554E] line-clamp-2 flex-1">
          {item.shortDescription}
        </p>

        <div className="mt-4 pt-3 border-t border-[#171717]/8 flex items-center justify-between gap-3">
          <div>
            <span className="font-display text-xl font-extrabold text-[#171717]">
              {formatCurrency(item.price)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link to={`/menu/${item.id}`}>
              <Button variant="outline" size="sm">
                Details
              </Button>
            </Link>
            <Button
              size="sm"
              onClick={() => addItem(item, 1, [])}
              aria-label={`Add ${item.name} to cart`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
