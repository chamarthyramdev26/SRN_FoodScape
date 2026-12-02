import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Search, SlidersHorizontal } from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { Input } from '../components/common/Input';
import { LoadingState } from '../components/common/LoadingState';
import { ProductCard } from '../components/common/ProductCard';
import { PageHeader } from '../components/layout/PageHeader';
import { useMenu } from '../hooks/useMenu';

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const { categories, products, loading, error } = useMenu();

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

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
    return products.filter((item) => {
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
  }, [products, selectedCategory, vegOnly, searchQuery]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <PageHeader
        title="Explore Our Menu"
        subtitle="Order food products directly for pickup at VIT-AP Main Gate. Pay via UPI or Cash when you collect."
      />

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#D71920]/30 bg-[#FDE8E9] p-4 text-sm text-[#171717] flex items-center gap-3"
        >
          <AlertCircle className="h-5 w-5 text-[#D71920] shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mb-8 space-y-4 rounded-2xl bg-white p-4 sm:p-5 border border-[#171717]/8 srn-card-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search snacks, drinks, combos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={Search}
              aria-label="Search menu items"
            />
          </div>

          <button
            type="button"
            onClick={() => setVegOnly((prev) => !prev)}
            aria-pressed={vegOnly}
            className={[
              'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer self-start md:self-auto',
              vegOnly
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-[#171717]/15 bg-white text-[#171717] hover:border-[#171717]/30',
            ].join(' ')}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Veg Only {vegOnly ? '• On' : ''}
          </button>
        </div>

        {/* Category Pills */}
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
                  'rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer',
                  active
                    ? 'bg-[#D71920] text-white'
                    : 'bg-[#F7F0E5] text-[#171717] hover:bg-[#EDE1CF]',
                ].join(' ')}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <LoadingState label="Loading fresh menu from SRN kitchen..." count={4} />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No matching items found"
          description="Try clearing your search or switching categories to see all available snacks and refreshments."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearchQuery('');
            setVegOnly(false);
            handleCategoryChange('all');
          }}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
