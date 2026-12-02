import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { Badge, VegIndicator } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { FoodArtwork } from '../components/common/FoodArtwork';
import {
  MasalaBowlGraphic,
  SodaFizzGraphic,
  SugarcaneStalkGraphic,
} from '../components/common/FoodGraphics';
import { LoadingState } from '../components/common/LoadingState';
import { useCart } from '../context/CartContext';
import { useMenu } from '../hooks/useMenu';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { apiRequest } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency, formatPrepTime } from '../utils/formatters';

export function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { products } = useMenu();
  const reducedMotion = useReducedMotion();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setQuantity(1);
    setSelectedAddonIds([]);
    apiRequest(`/api/menu/${productId}`)
      .then((data) => {
        if (active) setProduct(data.product || null);
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="Loading product details..." count={1} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <EmptyState
          title="Item not found"
          description="This menu item may be unavailable or does not exist."
          actionLabel="Back to Menu"
          actionTo="/menu"
        />
      </div>
    );
  }

  const sugarcaneVariants =
    product.category === 'sugarcane-juice'
      ? products.filter((p) => p.category === 'sugarcane-juice')
      : [];

  const toggleAddon = (addonId) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  };

  const selectedAddons = (product.addons || []).filter((a) =>
    selectedAddonIds.includes(a.id)
  );
  const addonsCost = selectedAddons.reduce((sum, a) => sum + Number(a.price || 0), 0);
  const lineTotal = (Number(product.price) + addonsCost) * quantity;

  const handleAddToCart = async () => {
    await addItem(product, quantity, selectedAddons);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2200);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8">
      <div className="mb-4">
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5C554E] hover:text-[#D71920] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Menu
        </Link>
      </div>

      {/* Balanced 45% Image / 55% Product Info Composition */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="grid gap-6 lg:gap-8 lg:grid-cols-[45fr_55fr] items-start rounded-2xl bg-[#FCF9F4] p-4 sm:p-6 border border-[#171717]/10 srn-card-shadow"
      >
        {/* Left Column (45%): Bounded Image with Brand Frame */}
        <div className="space-y-2.5">
          <div className="relative rounded-2xl bg-[#171717] p-2.5 sm:p-3 overflow-hidden shadow-md">
            {/* Subtle category-specific food motif */}
            {product.category === 'sugarcane-juice' ? (
              <SugarcaneStalkGraphic
                className="pointer-events-none absolute -bottom-3 -right-3 h-20 w-20 text-[#E9B84C]"
                opacity={0.22}
              />
            ) : product.category === 'soda' ? (
              <SodaFizzGraphic
                className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-[#E9B84C]"
                opacity={0.22}
              />
            ) : (
              <MasalaBowlGraphic
                className="pointer-events-none absolute -bottom-2 -right-2 h-16 w-16 text-[#E9B84C]"
                opacity={0.22}
              />
            )}
            <motion.div
              key={product.id}
              initial={reducedMotion ? false : { opacity: 0.6, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
              className="relative h-[240px] sm:h-[300px] lg:h-[340px] max-h-[360px] w-full overflow-hidden rounded-xl bg-[#171717]"
            >
              <FoodArtwork
                imageUrl={product.imageUrl}
                palette={product.palette}
                label={product.name}
                size="lg"
                className="h-full w-full object-cover object-center"
              />
              {product.badge && (
                <div className="absolute top-3 left-3">
                  <Badge tone={product.badge === 'BEST REFRESHMENT' ? 'red' : 'gold'}>
                    {product.badge}
                  </Badge>
                </div>
              )}
            </motion.div>
          </div>

          {sugarcaneVariants.length > 1 && (
            <div className="grid grid-cols-3 gap-2">
              {sugarcaneVariants.map((variant) => {
                const isCurrent = variant.id === product.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => navigate(`/menu/${variant.id}`)}
                    className={[
                      'relative h-14 overflow-hidden rounded-lg border-2 transition-all cursor-pointer',
                      isCurrent
                        ? 'border-[#D71920] ring-2 ring-[#D71920]/25'
                        : 'border-transparent opacity-75 hover:opacity-100',
                    ].join(' ')}
                    aria-label={`View ${variant.name}`}
                  >
                    <FoodArtwork
                      imageUrl={variant.imageUrl}
                      palette={variant.palette}
                      label={variant.name}
                      size="sm"
                      className="h-full w-full object-cover object-center"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column (55%): Compact, Top-Aligned Product Info */}
        <div className="space-y-4">
          {/* 1. Category badge + veg indicator */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="redSoft">{product.category}</Badge>
            <VegIndicator isVeg={product.isVeg} />
            <span className="text-xs font-semibold text-[#5C554E]">
              {product.isVeg ? 'Veg' : 'Non-Veg'}
            </span>
          </div>

          {/* 2. Product Name */}
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[#171717] leading-tight">
            {product.name}
          </h1>

          {/* 3. Short Description */}
          <p className="text-sm text-[#5C554E] leading-relaxed">
            {product.shortDescription || product.description}
          </p>

          {/* 4. Price / Selected Price */}
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl font-black text-[#D71920]">
              {formatCurrency(lineTotal)}
            </span>
            {quantity > 1 && (
              <span className="text-xs font-semibold text-[#5C554E]">
                ({formatCurrency(product.price + addonsCost)} each)
              </span>
            )}
          </div>

          {/* 5. Size Selection Buttons (when Sugarcane variants exist) */}
          {sugarcaneVariants.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C554E]">
                Select Size
              </p>
              <div className="flex flex-wrap gap-2">
                {sugarcaneVariants.map((v) => {
                  const active = v.id === product.id;
                  const shortSize =
                    v.sku === 'srn-sc-250'
                      ? '250 ml'
                      : v.sku === 'srn-sc-300'
                        ? '300 ml'
                        : '1 Litre';
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => navigate(`/menu/${v.id}`)}
                      className={[
                        'inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all cursor-pointer hover:scale-[1.02]',
                        active
                          ? 'border-[#D71920] bg-[#D71920] text-white shadow-sm'
                          : 'border-[#171717]/15 bg-white text-[#171717] hover:border-[#D71920]',
                      ].join(' ')}
                    >
                      <span>{shortSize}</span>
                      <span className={active ? 'text-[#E9B84C]' : 'text-[#D71920]'}>
                        {formatCurrency(v.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Add-ons (compact) */}
          {product.addons?.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C554E]">
                Add-ons
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {product.addons.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      className={[
                        'flex items-center justify-between rounded-xl border px-3 py-2 cursor-pointer text-xs',
                        checked
                          ? 'border-[#D71920] bg-[#FDE8E9]/40'
                          : 'border-[#171717]/12 bg-white',
                      ].join(' ')}
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#171717]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(addon.id)}
                          className="accent-[#D71920]"
                        />
                        {addon.name}
                      </span>
                      <span className="font-bold text-[#171717]">
                        +{formatCurrency(addon.price)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. Quantity Selector + Add-to-Cart Button */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="inline-flex items-center rounded-full border border-[#171717]/15 bg-white p-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F0E5] text-[#171717] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center text-sm font-bold text-[#171717]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[#F7F0E5] text-[#171717] cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <Button size="lg" className="flex-1 min-w-[180px]" onClick={handleAddToCart}>
              {addedFeedback ? (
                <>
                  <Check className="h-5 w-5" aria-hidden="true" />
                  Added to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  Add to Cart • {formatCurrency(lineTotal)}
                </>
              )}
            </Button>

            {addedFeedback && (
              <Link to="/cart">
                <Button size="lg" variant="secondary">
                  View Cart
                </Button>
              </Link>
            )}
          </div>

          {/* 7. Short Freshness & Preparation Info */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#171717]/10 pt-3 text-xs text-[#5C554E]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#171717]">
              <Clock className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
              Prepared fresh in {formatPrepTime(product.prepTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
              {BRAND_INFO.pickupLocation} • Pay on Delivery
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
