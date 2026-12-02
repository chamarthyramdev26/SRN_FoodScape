import { useEffect, useState } from 'react';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { apiRequest } from '../../services/apiClient';

export function AdminRestaurantsPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [products, setProducts] = useState([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [targetRestaurantId, setTargetRestaurantId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [rRes, pRes] = await Promise.all([
      apiRequest('/api/admin/restaurants'),
      apiRequest('/api/admin/products'),
    ]);
    setRestaurants(rRes.restaurants || []);
    setProducts(pRes.products || []);
    if (!targetRestaurantId && rRes.restaurants?.[0]) {
      setTargetRestaurantId(rRes.restaurants[0].id);
    }
  };

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/restaurants', {
        method: 'POST',
        body: {
          name: name.trim(),
          slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        },
      });
      setName('');
      setSlug('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleActive = async (r) => {
    try {
      await apiRequest(`/api/admin/restaurants/${r.id}`, {
        method: 'PATCH',
        body: { isActive: !r.is_active },
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleProductSelect = (id) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkMove = async () => {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest('/api/admin/restaurants/move-products', {
        method: 'POST',
        body: { productIds: selectedProductIds, targetRestaurantId },
      });
      setMessage(`Moved ${res.movedCount} product(s) while preserving historical order snapshots.`);
      setSelectedProductIds([]);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-Restaurant Management"
        subtitle="Admin-only restaurant setup and bulk product reassignment. The customer storefront remains single-restaurant."
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
          {message}
        </div>
      )}

      <Card padding="p-6">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-3 items-end">
          <Input
            label="Restaurant Name (Owner Only)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Slug"
            placeholder="auto-generated"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
          <Button type="submit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Restaurant
          </Button>
        </form>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {restaurants.map((r) => (
          <Card key={r.id} padding="p-5" className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold">{r.name}</h2>
                {r.is_default && <Badge tone="gold">Default</Badge>}
                <Badge tone={r.is_active ? 'veg' : 'nonVeg'}>
                  {r.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="text-xs text-[#5C554E] mt-1">
                /{r.slug} • {r.productCount} products
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => toggleActive(r)}>
              {r.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </Card>
        ))}
      </div>

      {/* Bulk Move Products */}
      <Card padding="p-6" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold">
            Move Products Between Restaurants
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetRestaurantId}
              onChange={(e) => setTargetRestaurantId(e.target.value)}
              className="rounded-xl border border-[#171717]/15 bg-white px-3 py-2 text-sm"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  Target: {r.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={selectedProductIds.length === 0}
              onClick={handleBulkMove}
            >
              <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
              Move Selected ({selectedProductIds.length})
            </Button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-2.5 rounded-xl border border-[#171717]/10 p-3 text-sm cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedProductIds.includes(p.id)}
                onChange={() => toggleProductSelect(p.id)}
                className="accent-[#D71920]"
              />
              <div className="min-w-0">
                <p className="font-bold truncate">{p.name}</p>
                <p className="text-xs text-[#5C554E] truncate">
                  {p.restaurants?.name || 'SRN FOODSCAPE'}
                </p>
              </div>
            </label>
          ))}
        </div>
      </Card>
    </div>
  );
}
