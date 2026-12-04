import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Store, Trash2, Upload, X } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { FoodArtwork } from '../../components/common/FoodArtwork';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest, getApiBaseUrl } from '../../services/apiClient';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function AdminCategoriesPage() {
  const { activeRestaurantParam, restaurants } = useAdminAuth();
  const [targetRestId, setTargetRestId] = useState(
    () => activeRestaurantParam || restaurants[0]?.id || ''
  );
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [newImageFile, setNewImageFile] = useState(null);
  const [newImagePreview, setNewImagePreview] = useState('');
  const [createDragActive, setCreateDragActive] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [dragCategoryId, setDragCategoryId] = useState(null);

  const [uploadingId, setUploadingId] = useState(null);
  const [reassignTarget, setReassignTarget] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeRestaurantParam) {
      setTargetRestId(activeRestaurantParam);
    } else if (!targetRestId && restaurants[0]?.id) {
      setTargetRestId(restaurants[0].id);
    }
  }, [activeRestaurantParam, restaurants]); // eslint-disable-line react-hooks/exhaustive-deps

  const effectiveRestId = targetRestId || activeRestaurantParam || restaurants[0]?.id || '';

  const load = async (restId = effectiveRestId) => {
    try {
      const rq = restId ? `?restaurantId=${encodeURIComponent(restId)}` : '';
      const data = await apiRequest(`/api/admin/categories${rq}`);
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!effectiveRestId && restaurants.length > 0) return;
    load(effectiveRestId);
  }, [effectiveRestId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!newImageFile) {
      setNewImagePreview('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(newImageFile);
    setNewImagePreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [newImageFile]);

  const validateFile = (file) => {
    if (!file) return false;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Only JPEG, PNG, and WEBP images are allowed.');
      return false;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Image must be 3 MB or smaller.');
      return false;
    }
    return true;
  };

  const uploadCategoryImage = async (categoryId, file) => {
    if (!validateFile(file)) return;
    setError('');
    setMessage('');
    setUploadingId(categoryId);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await fetch(`${getApiBaseUrl()}/api/admin/categories/${categoryId}/image`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Category image upload failed');
      setMessage('Category image uploaded.');
      await load();
    } catch (err) {
      setError(err.message || 'Category image upload failed');
    } finally {
      setUploadingId(null);
    }
  };

  const handleRemoveImage = async (categoryId) => {
    setError('');
    setMessage('');
    setUploadingId(categoryId);
    try {
      await apiRequest(`/api/admin/categories/${categoryId}/image`, {
        method: 'DELETE',
      });
      setMessage('Category image removed.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to remove category image');
    } finally {
      setUploadingId(null);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: {
          name: name.trim(),
          slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: description.trim(),
          sortOrder: categories.length + 1,
          ...(effectiveRestId ? { restaurantId: effectiveRestId } : {}),
        },
      });
      const createdId = res?.category?.id;
      if (createdId && newImageFile) {
        await uploadCategoryImage(createdId, newImageFile);
      } else {
        await load();
      }
      setName('');
      setSlug('');
      setDescription('');
      setNewImageFile(null);
      setMessage('Category created.');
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

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditName(cat.name || '');
    setEditDescription(cat.description || '');
  };

  const handleSaveEdit = async (e, catId) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/admin/categories/${catId}`, {
        method: 'PATCH',
        body: {
          name: editName.trim(),
          description: editDescription.trim(),
        },
      });
      setEditingId(null);
      setMessage('Category updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update category');
    }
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
        subtitle="Create, edit, reorder, activate/deactivate categories, and upload category photos."
      />

      {restaurants.length > 0 && (
        <Card padding="p-4" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
              Showing Categories For:
            </span>
          </div>
          <select
            aria-label="Select restaurant to view categories"
            value={effectiveRestId}
            onChange={(e) => setTargetRestId(e.target.value)}
            className="rounded-xl border border-[#171717]/15 bg-white px-3.5 py-2 text-sm font-bold text-[#171717]"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Card>
      )}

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

      {/* Add Category Form with Drag-and-Drop Photo Upload */}
      <Card padding="p-6" className="space-y-4">
        <h2 className="font-display text-lg font-extrabold text-[#171717]">
          Add Category
        </h2>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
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
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setCreateDragActive(true);
              }}
              onDragLeave={() => setCreateDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setCreateDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (validateFile(dropped)) {
                  setError('');
                  setNewImageFile(dropped);
                }
              }}
              className={[
                'flex flex-1 items-center gap-4 rounded-2xl border-2 border-dashed p-3.5 transition-colors',
                createDragActive
                  ? 'border-[#D71920] bg-[#FDE8E9]/40'
                  : 'border-[#171717]/15 bg-[#FCF9F4]',
              ].join(' ')}
            >
              {newImagePreview ? (
                <img
                  src={newImagePreview}
                  alt="Selected category preview"
                  className="h-14 w-20 rounded-xl object-cover shrink-0 border border-[#171717]/10"
                />
              ) : (
                <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-[#F7F0E5] text-[#5C554E]">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-[#171717]">
                  {newImageFile ? newImageFile.name : 'Category Photo (Optional)'}
                </p>
                <p className="text-[11px] text-[#5C554E]">
                  Drag &amp; drop a JPEG, PNG, or WEBP image here, or browse from device (max 3 MB).
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 text-xs font-bold cursor-pointer hover:border-[#D71920]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {newImageFile ? 'Replace' : 'Choose Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (validateFile(file)) {
                        setError('');
                        setNewImageFile(file);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {newImageFile && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setNewImageFile(null)}
                    aria-label="Remove selected category photo"
                  >
                    <X className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>

            <Button type="submit" className="shrink-0">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Category
            </Button>
          </div>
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
          <Card key={cat.id} padding="p-4 sm:p-5" className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragCategoryId(cat.id);
                  }}
                  onDragLeave={() => setDragCategoryId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragCategoryId(null);
                    const file = e.dataTransfer.files?.[0];
                    if (file) uploadCategoryImage(cat.id, file);
                  }}
                  className={[
                    'relative h-20 w-28 shrink-0 overflow-hidden rounded-xl transition-all',
                    dragCategoryId === cat.id
                      ? 'ring-2 ring-[#D71920] ring-offset-2'
                      : '',
                  ].join(' ')}
                  title="Drag & drop an image here to upload or replace"
                >
                  <FoodArtwork
                    imageUrl={cat.imageUrl}
                    label={cat.name}
                    size="sm"
                    className="h-full w-full"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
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
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1 rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 text-xs font-bold cursor-pointer hover:border-[#D71920]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {uploadingId === cat.id
                    ? 'Uploading...'
                    : cat.imageUrl
                      ? 'Replace Photo'
                      : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadCategoryImage(cat.id, file);
                      e.target.value = '';
                    }}
                  />
                </label>

                {cat.imageUrl && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={uploadingId === cat.id}
                    onClick={() => handleRemoveImage(cat.id)}
                  >
                    Remove Photo
                  </Button>
                )}

                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, -1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleMove(idx, 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => startEdit(cat)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                <Button size="sm" variant="secondary" onClick={() => handleToggle(cat)}>
                  {cat.is_active ? 'Deactivate' : 'Activate'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(cat)}>
                  <Trash2 className="h-4 w-4 text-[#D71920]" />
                </Button>
              </div>
            </div>

            {editingId === cat.id && (
              <form
                onSubmit={(e) => handleSaveEdit(e, cat.id)}
                className="grid gap-3 sm:grid-cols-3 items-end pt-3 border-t border-[#171717]/10"
              >
                <Input
                  label="Category Name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
                <Input
                  label="Description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm">
                    Save Changes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
