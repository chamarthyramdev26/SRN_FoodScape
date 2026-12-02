import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { apiRequest } from '../../services/apiClient';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [reassignTarget, setReassignTarget] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await apiRequest('/api/admin/categories');
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: {
          name: name.trim(),
          slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: description.trim(),
          sortOrder: categories.length + 1,
        },
      });
      setName('');
      setSlug('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggle = async (cat) => {
    await apiRequest(`/api/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: { isActive: !cat.is_active },
    });
    await load();
  };

  const handleRename = async (cat) => {
    const nextName = window.prompt('Enter new category name:', cat.name);
    if (!nextName || nextName.trim() === cat.name) return;
    await apiRequest(`/api/admin/categories/${cat.id}`, {
      method: 'PATCH',
      body: { name: nextName.trim() },
    });
    await load();
  };

  const handleMove = async (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= categories.length) return;
    const copy = [...categories];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    await apiRequest('/api/admin/categories/reorder', {
      method: 'PATCH',
      body: {
        items: copy.map((c, idx) => ({ id: c.id, sortOrder: idx + 1 })),
      },
    });
    await load();
  };

  const handleDelete = async (cat) => {
    setError('');
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
        body: reassignTarget ? { reassignToCategoryId: reassignTarget } : {},
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Management"
        subtitle="Create, rename, reorder, activate/deactivate, or safely delete categories."
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}

      <Card padding="p-6">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-4 items-end">
          <Input
            label="Category Name"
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
          <Input
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Button type="submit">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Category
          </Button>
        </form>
      </Card>

      {categories.length > 1 && (
        <Card padding="p-4" className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-[#5C554E]">
            Reassign active products before deleting a category:
          </span>
          <select
            value={reassignTarget}
            onChange={(e) => setReassignTarget(e.target.value)}
            className="rounded-lg border border-[#171717]/15 bg-white px-3 py-1.5"
          >
            <option value="">None (block if products exist)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Card>
      )}

      <div className="space-y-3">
        {categories.map((cat, idx) => (
          <Card key={cat.id} padding="p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[#171717]">
                    {cat.name}
                  </h2>
                  <Badge tone={cat.is_active ? 'veg' : 'nonVeg'}>
                    {cat.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                  <Badge tone="ivory">{cat.productCount} products</Badge>
                </div>
                <p className="text-xs text-[#5C554E] mt-1">
                  /{cat.slug} • {cat.description || 'No description'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, -1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleRename(cat)}>
                  Rename
                </Button>
                <Button size="sm" variant="secondary" onClick={() => handleToggle(cat)}>
                  {cat.is_active ? 'Deactivate' : 'Activate'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(cat)}>
                  <Trash2 className="h-4 w-4 text-[#D71920]" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
