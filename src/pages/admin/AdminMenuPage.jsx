import { useCallback, useEffect, useState } from 'react';
import { Archive, Edit3, Plus, Upload } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { FoodArtwork } from '../../components/common/FoodArtwork';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

const EMPTY_FORM = {
  id: null,
  name: '',
  categoryId: '',
  shortDescription: '',
  description: '',
  price: '99',
  prepTimeMins: '10',
  isVeg: true,
  isAvailable: true,
  isFeatured: false,
  badge: '',
  addonsText: '',
};

export function AdminMenuPage() {
  const { activeRestaurantParam, restaurants } = useAdminAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [uploadingId, setUploadingId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const rq = activeRestaurantParam
        ? `&restaurantId=${encodeURIComponent(activeRestaurantParam)}`
        : '';
      const cq = activeRestaurantParam
        ? `?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
        : '';
      const [pRes, cRes] = await Promise.all([
        apiRequest(`/api/admin/products?includeArchived=true${rq}`),
        apiRequest(`/api/admin/categories${cq}`),
      ]);
      setProducts(pRes.products || []);
      setCategories(cRes.categories || []);
      if (!form.categoryId && cRes.categories?.[0]) {
        setForm((prev) => ({ ...prev, categoryId: cRes.categories[0].id }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load catalog');
    }
  }, [form.categoryId, activeRestaurantParam]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const parseAddons = (text) => {
    return String(text || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const [name, priceStr] = line.split(':');
        return {
          id: `add-${idx + 1}-${String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          name: (name || '').trim(),
          price: Number(priceStr || 0),
        };
      })
      .filter((a) => a.name);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim() || form.shortDescription.trim(),
      price: Number(form.price),
      prepTimeMins: Number(form.prepTimeMins || 10),
      isVeg: Boolean(form.isVeg),
      isAvailable: Boolean(form.isAvailable),
      isFeatured: Boolean(form.isFeatured),
      badge: form.badge.trim() || null,
      addons: parseAddons(form.addonsText),
      ...(activeRestaurantParam
        ? { restaurantId: activeRestaurantParam }
        : restaurants[0]?.id
        ? { restaurantId: restaurants[0].id }
        : {}),
    };

    try {
      if (form.id) {
        await apiRequest(`/api/admin/products/${form.id}`, {
          method: 'PATCH',
          body: payload,
        });
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: payload,
        });
      }
      setShowForm(false);
      setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || '' });
      await loadData();
    } catch (err) {
      setError(err.message || 'Save failed');
    }
  };

  const handleEdit = (p) => {
    setForm({
      id: p.id,
      name: p.name,
      categoryId: p.category_id,
      shortDescription: p.short_description,
      description: p.description,
      price: String(p.price),
      prepTimeMins: String(p.prep_time_mins || 10),
      isVeg: Boolean(p.is_veg),
      isAvailable: Boolean(p.is_available),
      isFeatured: Boolean(p.is_featured),
      badge: p.badge || '',
      addonsText: (p.addons || []).map((a) => `${a.name}:${a.price}`).join('\n'),
    });
    setShowForm(true);
  };

  const handleToggleAvailability = async (p) => {
    try {
      await apiRequest(`/api/admin/products/${p.id}/availability`, {
        method: 'PATCH',
        body: { isAvailable: !p.is_available },
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleArchiveOrDelete = async (p) => {
    try {
      await apiRequest(`/api/admin/products/${p.id}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleImageUpload = async (productId, file) => {
    if (!file) return;
    setUploadingId(productId);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`${getApiBaseUrl()}/api/admin/products/${productId}/image`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Upload failed');
      await loadData();
    } catch (err) {
      setError(err.message || 'Image upload failed');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menu Management"
        subtitle="Create, edit, archive products, toggle availability, manage add-ons, and upload product photos."
        actions={
          <Button
            onClick={() => {
              setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id || '' });
              setShowForm((s) => !s);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showForm ? 'Close Form' : 'New Product'}
          </Button>
        }
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}

      {showForm && (
        <Card padding="p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <h2 className="font-display text-lg font-extrabold">
              {form.id ? 'Edit Product' : 'Create Product'}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Product Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold">Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Price (INR)"
                type="number"
                min="0"
                step="1"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                required
              />
              <Input
                label="Preparation Time (minutes)"
                type="number"
                min="1"
                max="120"
                step="1"
                hint="1 to 120 minutes"
                value={form.prepTimeMins}
                onChange={(e) => setForm({ ...form, prepTimeMins: e.target.value })}
                required
              />
              <Input
                label="Badge (Optional)"
                placeholder="Bestseller, Chef Special"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
              />
              <Input
                label="Short Description"
                value={form.shortDescription}
                onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold">Full Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold">
                  Add-ons (one per line: Name:Price)
                </label>
                <textarea
                  rows={3}
                  placeholder="Melted Cheddar Drizzle:30&#10;Extra Garlic Aioli:20"
                  value={form.addonsText}
                  onChange={(e) => setForm({ ...form, addonsText: e.target.value })}
                  className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-2.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-sm font-semibold">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isVeg}
                  onChange={(e) => setForm({ ...form, isVeg: e.target.checked })}
                  className="accent-[#D71920]"
                />
                Vegetarian
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                  className="accent-[#D71920]"
                />
                Available
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  className="accent-[#D71920]"
                />
                Featured on Homepage
              </label>
            </div>

            <div className="flex gap-3">
              <Button type="submit">{form.id ? 'Update Product' : 'Create Product'}</Button>
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <Card key={p.id} padding="p-4" className="flex flex-col gap-3">
            <div className="aspect-[16/10] overflow-hidden rounded-xl relative">
              <FoodArtwork
                imageUrl={p.imageUrl}
                palette={p.palette}
                label={p.name}
                size="sm"
                className="h-full w-full"
              />
              <div className="absolute top-2 left-2 flex gap-1.5">
                <Badge tone={p.is_available ? 'veg' : 'nonVeg'}>
                  {p.is_available ? 'Available' : 'Unavailable'}
                </Badge>
                {p.is_archived && <Badge tone="dark">Archived</Badge>}
              </div>
            </div>

            <div className="flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display font-bold text-[#171717]">{p.name}</h3>
                <span className="font-display font-extrabold text-[#D71920]">
                  {formatCurrency(p.price)}
                </span>
              </div>
              <p className="text-xs text-[#5C554E]">
                {p.categories?.name} • Prep: <strong>{p.prep_time_mins || 10} min</strong> •{' '}
                {p.restaurants?.name || 'SRN FOODSCAPE'}
              </p>
            </div>

            <div className="pt-2 border-t border-[#171717]/8 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => handleEdit(p)}>
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleToggleAvailability(p)}
              >
                {p.is_available ? 'Disable' : 'Enable'}
              </Button>
              <label className="inline-flex items-center gap-1 rounded-full border border-[#171717]/20 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:border-[#D71920]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {uploadingId === p.id ? 'Uploading...' : 'Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageUpload(p.id, e.target.files?.[0])}
                />
              </label>
              {!p.is_archived && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleArchiveOrDelete(p)}
                >
                  <Archive className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                  Archive
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
