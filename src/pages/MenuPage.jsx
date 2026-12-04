import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Search, SlidersHorizontal } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import {
  MasalaBowlGraphic,
  SodaFizzGraphic,
} from '../components/common/FoodGraphics';
import { Input } from '../components/common/Input';
import { LoadingState } from '../components/common/LoadingState';
import { ProductCard } from '../components/common/ProductCard';
import { SugarcaneSpotlight } from '../components/common/SugarcaneSpotlight';
import { useRestaurant } from '../context/RestaurantContext';
import { useMenu } from '../hooks/useMenu';

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const { restaurants, selectedRestaurant } = useRestaurant();
  const { categories, products, loading, error } = useMenu();

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    if (!searchParams.get('category')) {
      setSelectedCategory('all');
    }
  }, [selectedRestaurant?.id, searchParams]);

  const handleCategoryChange = (slug) => {
    setSelectedCategory(slug);
    if (slug === 'all') {
      searchParams.delete('category');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ category: slug }, { replace: true });
    }
  };

  const filteredItems = useMemo(() => {
    const list = products.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory;
      const matchesVeg = !vegOnly || item.isVeg;
      const query = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.shortDescription.toLowerCase().includes(query) ||
        (item.tags || []).some((t) => t.toLowerCase().includes(query));

      return matchesCategory && matchesVeg && matchesQuery;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    return list;
  }, [products, selectedCategory, vegOnly, searchQuery, sortBy]);

  return (
    <div>
      {/* Compact Dark Editorial Menu Banner */}
      <section className="relative overflow-hidden bg-[#171717] text-[#F7F0E5] py-8 border-b-4 border-[#D71920]">
        <SodaFizzGraphic
          className="pointer-events-none absolute right-6 top-2 h-20 w-20 text-[#E9B84C]"
          opacity={0.16}
        />
        <MasalaBowlGraphic
          className="pointer-events-none hidden sm:block right-28 bottom-1 h-16 w-16 text-[#F7F0E5]"
          opacity={0.12}
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#E9B84C]">
              {selectedRestaurant?.name || 'SRN FOODSCAPE'} • {selectedRestaurant?.address || 'VIT-AP Main Gate'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-black text-white mt-1">
              {selectedRestaurant?.name ? `${selectedRestaurant.name} Menu` : 'Explore Our Menu'}
            </h1>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            {restaurants.length > 1 && (
              <Link
                to="/home#restaurants-section"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E9B84C] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Switch Restaurant
              </Link>
            )}
            <p className="text-xs sm:text-sm text-[#F7F0E5]/75 max-w-md sm:text-right">
              {selectedRestaurant?.description ||
                'Freshly pressed refreshments, street-style snacks, and chilled sodas. Pay via UPI or Cash on collection.'}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-7">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-[#D71920]/30 bg-[#FDE8E9] p-4 text-sm text-[#171717] flex items-center gap-3"
          >
            <AlertCircle className="h-5 w-5 text-[#D71920] shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Search, Category & Sort Bar */}
        <div className="space-y-3 rounded-2xl bg-white p-4 border border-[#171717]/10 srn-card-shadow">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex-1 max-w-md">
              <Input
                placeholder="Search sugarcane, masala, soda..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={Search}
                aria-label="Search menu items"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setVegOnly((prev) => !prev)}
                aria-pressed={vegOnly}
                className={[
                  'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-colors cursor-pointer',
                  vegOnly
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-[#171717]/15 bg-[#FCF9F4] text-[#171717]',
                ].join(' ')}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Veg Only {vegOnly ? '• On' : ''}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
                className="rounded-full border border-[#171717]/15 bg-[#FCF9F4] px-4 py-2 text-xs font-bold text-[#171717]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1" role="tablist" aria-label="Food categories">
            {categories.map((category) => {
              const active = selectedCategory === category.slug;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(category.slug)}
                  className={[
                    'relative rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                    active
                      ? 'text-white'
                      : 'bg-[#F7F0E5] text-[#171717] hover:bg-[#EDE1CF]',
                  ].join(' ')}
                >
                  {active && (
                    <motion.span
                      layoutId="menu-category-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#D71920]"
                    />
                  )}
                  <span className="relative z-10">{category.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Signature Sugarcane Spotlight */}
        {!loading &&
          (selectedCategory === 'all' || selectedCategory === 'sugarcane-juice') &&
          !searchQuery && <SugarcaneSpotlight products={products} />}

        {/* Product Grid */}
        {loading ? (
          <LoadingState label="Loading fresh menu..." count={4} />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title="No matching items found"
            description="Try clearing your search or switching categories."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearchQuery('');
              setVegOnly(false);
              setSortBy('featured');
              handleCategoryChange('all');
            }}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item, idx) => (
              <ProductCard key={item.id} item={item} index={idx} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
