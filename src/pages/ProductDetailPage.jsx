import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Clock,
  Flame,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { Badge, VegIndicator } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { FoodArtwork } from '../components/common/FoodArtwork';
import { LoadingState } from '../components/common/LoadingState';
import { PageHeader } from '../components/layout/PageHeader';
import { useCart } from '../context/CartContext';
import { apiRequest } from '../services/apiClient';
import { BRAND_INFO } from '../services/mockData';
import { formatCurrency, formatPrepTime } from '../utils/formatters';

export function ProductDetailPage() {
  const { productId } = useParams();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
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
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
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
    setTimeout(() => setAddedFeedback(false), 2500);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title={product.name}
        backTo="/menu"
        backLabel="Back to Menu"
        badge={product.badge}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-3xl border border-[#171717]/10 shadow-md">
            <FoodArtwork
              imageUrl={product.imageUrl}
              palette={product.palette}
              label={product.name}
              size="lg"
              className="h-full w-full"
            />
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <Card padding="p-6 sm:p-8" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <VegIndicator isVeg={product.isVeg} />
                <span className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
                  {product.category}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm font-semibold text-[#171717]">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-4 w-4 fill-[#E9B84C] text-[#E9B84C]" aria-hidden="true" />
                  {product.rating} ({product.reviewCount})
                </span>
                <span className="inline-flex items-center gap-1 text-[#5C554E]">
                  <Clock className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
                  {formatPrepTime(product.prepTime)}
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#5C554E] leading-relaxed">
              {product.description}
            </p>

            <div className="flex flex-wrap gap-2">
              <Badge tone="ivory">
                <Flame className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                Spice: {product.spiceLevel}
              </Badge>
              {product.calories && <Badge tone="ivory">{product.calories}</Badge>}
              {(product.tags || []).map((tag) => (
                <Badge key={tag} tone="goldSoft">
                  {tag}
                </Badge>
              ))}
            </div>

            {product.addons?.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[#171717]/10">
                <h2 className="font-display text-base font-bold text-[#171717]">
                  Optional Add-ons
                </h2>
                <div className="space-y-2">
                  {product.addons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={[
                          'flex items-center justify-between rounded-xl border p-3.5 cursor-pointer transition-colors',
                          checked
                            ? 'border-[#D71920] bg-[#FDE8E9]/40'
                            : 'border-[#171717]/12 bg-white hover:bg-[#FCF9F4]',
                        ].join(' ')}
                      >
                        <span className="flex items-center gap-3 text-sm font-semibold text-[#171717]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(addon.id)}
                            className="h-4 w-4 accent-[#D71920]"
                          />
                          {addon.name}
                        </span>
                        <span className="text-sm font-bold text-[#171717]">
                          +{formatCurrency(addon.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#171717]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-[#5C554E]">Qty</span>
                <div className="inline-flex items-center rounded-full border border-[#171717]/15 bg-[#FCF9F4] p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white text-[#171717] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-9 text-center text-sm font-bold text-[#171717]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white text-[#171717] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={handleAddToCart}>
                  {addedFeedback ? (
                    <>
                      <Check className="h-5 w-5" aria-hidden="true" />
                      Added to Cart
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                      Add • {formatCurrency(lineTotal)}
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
            </div>

            <div className="rounded-xl bg-[#F7F0E5] p-3.5 text-xs text-[#5C554E] flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#D71920] shrink-0" aria-hidden="true" />
              <span>
                Pickup at <strong className="text-[#171717]">{BRAND_INFO.pickupLocation}</strong> • Pay via UPI or Cash on collection.
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
