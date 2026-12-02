import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Minus, Plus, Sparkles } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import { Badge } from './Badge';
import { Button } from './Button';
import { FoodArtwork } from './FoodArtwork';

const SIZE_LABELS = {
  'srn-sc-250': { label: '250 ml', tag: 'Quick Cup' },
  'srn-sc-300': { label: '300 ml', tag: 'Most Popular' },
  'srn-sc-1l': { label: '1 Litre Bottle', tag: 'Share Pack' },
};

/**
 * Balanced 44/56 Sugarcane Juice campaign block with inline cart quantity stepper.
 */
export function SugarcaneSpotlight({ products = [] }) {
  const { items, addItem, updateQuantity } = useCart();
  const sugarcaneItems = products.filter((p) =>
    ['srn-sc-250', 'srn-sc-300', 'srn-sc-1l'].includes(p.sku)
  );
  const [selectedSku, setSelectedSku] = useState('srn-sc-300');

  if (sugarcaneItems.length === 0) return null;

  const activeItem =
    sugarcaneItems.find((p) => p.sku === selectedSku) || sugarcaneItems[0];

  const cartEntry = items.find(
    (i) => i.productId === activeItem.id && (!i.selectedAddons || i.selectedAddons.length === 0)
  );
  const cartQty = cartEntry?.quantity || 0;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#D71920] text-white shadow-xl p-4 sm:p-6">
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#E9B84C]/25 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 grid gap-6 lg:grid-cols-[44fr_56fr] items-center">
        {/* Bounded Framed Photography */}
        <div className="relative rounded-xl bg-[#171717] p-2 shadow-lg">
          <div className="relative h-[220px] sm:h-[270px] lg:h-[300px] w-full overflow-hidden rounded-lg">
            <FoodArtwork
              imageUrl={activeItem.imageUrl}
              palette={activeItem.palette}
              label={activeItem.name}
              size="lg"
              className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            <div className="absolute top-3 left-3">
              <Badge tone="gold" className="!shadow-md">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                BEST REFRESHMENT
              </Badge>
            </div>
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs font-bold text-[#F7F0E5]">
              <span className="inline-flex items-center gap-1.5">
                <Droplets className="h-4 w-4 text-[#E9B84C]" aria-hidden="true" />
                Fresh Cane • Lime • Mint
              </span>
              <span className="rounded-full bg-[#171717]/85 px-2.5 py-0.5 text-[#E9B84C]">
                Prep: {activeItem.prepTime || 3} min
              </span>
            </div>
          </div>
        </div>

        {/* Compact Campaign Copy & Size Selector */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#E9B84C]">
              Signature Press • Zero Preservatives
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              PURE COLD-PRESSED SUGARCANE JUICE
            </h3>
            <p className="text-sm text-[#F7F0E5]/90 leading-relaxed">
              {activeItem.shortDescription}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {sugarcaneItems.map((item) => {
              const isSelected = item.sku === activeItem.sku;
              const meta = SIZE_LABELS[item.sku] || { label: item.name, tag: '' };
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedSku(item.sku)}
                  className={[
                    'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                    isSelected
                      ? 'border-[#E9B84C] bg-[#171717] text-white shadow-md'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20',
                  ].join(' ')}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#E9B84C]">
                    {meta.tag}
                  </span>
                  <span className="block font-display text-xs sm:text-sm font-extrabold mt-0.5">
                    {meta.label}
                  </span>
                  <span className="block font-display text-base font-black mt-0.5">
                    {formatCurrency(item.price)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/20">
            <span className="font-display text-2xl font-black text-[#E9B84C]">
              {formatCurrency(activeItem.price)}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/menu/${activeItem.id}`}>
                <Button
                  size="sm"
                  variant="outline"
                  className="!bg-transparent !text-white !border-white/40 hover:!bg-white hover:!text-[#171717]"
                >
                  View Details
                </Button>
              </Link>

              {cartQty > 0 ? (
                <div className="inline-flex items-center rounded-full bg-[#E9B84C] text-[#171717] p-1 shadow-sm">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(cartEntry.id || cartEntry.cartItemId, cartQty - 1)
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#171717]/10 cursor-pointer"
                    aria-label={`Decrease quantity of ${activeItem.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-7 text-center text-xs font-black">
                    {cartQty}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(cartEntry.id || cartEntry.cartItemId, cartQty + 1)
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#171717]/10 cursor-pointer"
                    aria-label={`Increase quantity of ${activeItem.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <Button size="sm" variant="gold" onClick={() => addItem(activeItem, 1, [])}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add to Cart
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
