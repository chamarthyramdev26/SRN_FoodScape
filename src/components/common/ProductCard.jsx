import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Clock, Minus, Plus, Star } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency, formatPrepTime } from '../../utils/formatters';
import { Badge, VegIndicator } from './Badge';
import { Button } from './Button';
import { FoodArtwork } from './FoodArtwork';

export function ProductCard({ item, index = 0 }) {
  const { items, addItem, updateQuantity } = useCart();

  const cartEntry = items.find(
    (i) => i.productId === item.id && (!i.selectedAddons || i.selectedAddons.length === 0)
  );
  const cartQty = cartEntry?.quantity || 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.42,
        delay: Math.min(index * 0.05, 0.28),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group flex flex-col overflow-hidden rounded-3xl bg-white border border-[#171717]/8 srn-card-shadow srn-card-shadow-hover"
    >
      <Link
        to={`/menu/${item.id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-[#171717]"
      >
        <FoodArtwork
          imageUrl={item.imageUrl}
          palette={item.palette}
          label={item.name}
          className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          {item.badge && (
            <Badge tone={item.badge === 'BEST REFRESHMENT' ? 'red' : 'gold'}>
              {item.badge}
            </Badge>
          )}
        </div>
        <div className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#171717] shadow-sm flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-[#E9B84C] text-[#E9B84C]" aria-hidden="true" />
          <span>{item.rating}</span>
        </div>
        <div className="absolute bottom-3 left-3">
          <Badge tone={item.isAvailable === false ? 'nonVeg' : 'veg'} className="!py-0.5 !text-[10px]">
            {item.isAvailable === false ? 'Unavailable' : 'Available'}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <VegIndicator isVeg={item.isVeg} />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C554E]">
              {item.category}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5C554E]">
            <Clock className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
            {formatPrepTime(item.prepTime)}
          </span>
        </div>

        <Link to={`/menu/${item.id}`} className="mt-2 block">
          <h3 className="font-display text-lg font-extrabold text-[#171717] group-hover:text-[#D71920] transition-colors">
            {item.name}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm text-[#5C554E] line-clamp-2 flex-1 leading-relaxed">
          {item.shortDescription}
        </p>

        <div className="mt-4 pt-3.5 border-t border-[#171717]/8 flex items-center justify-between gap-3">
          <span className="font-display text-2xl font-black text-[#171717]">
            {formatCurrency(item.price)}
          </span>
          <div className="flex items-center gap-2">
            <Link to={`/menu/${item.id}`}>
              <Button variant="outline" size="sm">
                Details
              </Button>
            </Link>

            {cartQty > 0 ? (
              <div className="inline-flex items-center rounded-full bg-[#D71920] text-white p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() =>
                    updateQuantity(cartEntry.id || cartEntry.cartItemId, cartQty - 1)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label={`Decrease quantity of ${item.name}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-6 text-center text-xs font-black">
                  {cartQty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateQuantity(cartEntry.id || cartEntry.cartItemId, cartQty + 1)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                  aria-label={`Increase quantity of ${item.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button
                size="sm"
                disabled={item.isAvailable === false}
                onClick={async () => {
                  try {
                    await addItem(item, 1, []);
                  } catch (err) {
                    window.alert(err?.message || 'Could not add item to cart');
                  }
                }}
                aria-label={`Add ${item.name} to cart`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}
