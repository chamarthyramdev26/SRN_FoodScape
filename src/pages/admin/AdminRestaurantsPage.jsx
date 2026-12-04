import { useEffect, useState } from 'react';
import { ArrowRightLeft, Edit3, ImagePlus, MapPin, Phone, Plus, Store, X } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

const DAYS = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
];

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  contactNumber: '',
  secondaryContactNumber: '',
  address: '',
  openingTime: '09:00',
  closingTime: '22:00',
  workingDays: [0, 1, 2, 3, 4, 5, 6],
  holidayNote: '',
  manualOverride: 'AUTO',
  closureReason: '',
  isActive: true,
};

export function AdminRestaurantsPage() {
  const { admin, refreshRestaurants } = useAdminAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [logoFile, setLogoFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [targetRestaurantId, setTargetRestaurantId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [rRes, pRes] = await Promise.all([
      apiRequest('/api/admin/restaurants'),
      apiRequest('/api/admin/products'),
    ]);
    const list = rRes.restaurants || [];
    setRestaurants(list);
    setProducts(pRes.products || []);
    if (list[0] && !targetRestaurantId) {
      setTargetRestaurantId(list[0].id);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [uploadingLogoId, setUploadingLogoId] = useState(null);

  const toggleWorkingDay = (dayId) => {
    setForm((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(dayId)
        ? prev.workingDays.filter((d) => d !== dayId)
        : [...prev.workingDays, dayId].sort((a, b) => a - b),
    }));
  };

  const uploadLogo = async (restaurantId, file) => {
    const fd = new FormData();
    fd.append('image', file);
    await apiRequest(`/api/admin/restaurants/${restaurantId}/logo`, {
      method: 'POST',
      body: fd,
    });
  };

  const handleQuickImageUpload = async (restaurantId, file) => {
    if (!file) return;
    setMessage('');
    setError('');
    setUploadingLogoId(restaurantId);
    try {
      await uploadLogo(restaurantId, file);
      setMessage('Restaurant image uploaded and synced to customer storefront.');
      await load();
      await refreshRestaurants();
    } catch (err) {
      setError(err.message || 'Failed to upload restaurant image');
    } finally {
      setUploadingLogoId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        description: form.description,
        contactNumber: form.contactNumber,
        secondaryContactNumber: form.secondaryContactNumber.trim() || null,
        address: form.address,
        openingTime: form.openingTime,
        closingTime: form.closingTime,
        workingDays: form.workingDays,
        holidayNote: form.holidayNote,
        manualOverride: form.manualOverride,
        closureReason: form.closureReason,
        isActive: form.isActive,
      };

      let savedId = editingId;
      if (editingId) {
        await apiRequest(`/api/admin/restaurants/${editingId}`, {
          method: 'PATCH',
          body: payload,
        });
      } else {
        const res = await apiRequest('/api/admin/restaurants', {
          method: 'POST',
          body: payload,
        });
        savedId = res.restaurant?.id;
      }

      if (logoFile && savedId) {
        await uploadLogo(savedId, logoFile);
      }

      setForm(EMPTY_FORM);
      setLogoFile(null);
      setEditingId(null);
      setMessage(editingId ? 'Restaurant updated successfully.' : 'Restaurant created successfully.');
      await load();
      await refreshRestaurants();
    } catch (err) {
      setError(err.message || 'Failed to save restaurant');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (r) => {
    setEditingId(r.id);
    setForm({
      name: r.name || '',
      slug: r.slug || '',
      description: r.description || '',
      contactNumber: r.contact_number || '',
      secondaryContactNumber: r.secondary_contact_number || '',
      address: r.address || '',
      openingTime: r.opening_time || '09:00',
      closingTime: r.closing_time || '22:00',
      workingDays: Array.isArray(r.working_days) ? r.working_days : [0, 1, 2, 3, 4, 5, 6],
      holidayNote: r.holiday_note || '',
      manualOverride: r.manual_override || 'AUTO',
      closureReason: r.closure_reason || '',
      isActive: r.is_active !== false,
    });
    setLogoFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (r) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/admin/restaurants/${r.id}`, {
        method: 'PATCH',
        body: { isActive: !r.is_active },
      });
      await load();
      await refreshRestaurants();
      setMessage(`${r.name} is now ${!r.is_active ? 'Active' : 'Inactive'}.`);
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
    if (!targetRestaurantId || selectedProductIds.length === 0) return;
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/admin/restaurants/move-products', {
        method: 'POST',
        body: { productIds: selectedProductIds, targetRestaurantId },
      });
      setSelectedProductIds([]);
      setMessage('Selected products moved to target restaurant.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurants"
        subtitle={
          admin?.isOwner
            ? 'Owner-only restaurant creation, branding, operating hours, and product assignment.'
            : 'View your assigned restaurants and upload or update their storefront images.'
        }
      />

      {message && (
        <div className="rounded-xl bg-[#DCFCE7] px-4 py-3 text-sm font-bold text-[#15803D]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[#FDE8E9] px-4 py-3 text-sm font-bold text-[#D71920]">
          {error}
        </div>
      )}

      {admin?.isOwner && (
      <Card padding="p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Store className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            {editingId ? 'Edit Restaurant' : 'Add Restaurant'}
          </h2>
          {editingId && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
                setLogoFile(null);
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel Edit
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Restaurant Name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. SRN Express Kitchen"
              required
            />
            <Input
              label="URL Slug (Optional)"
              value={form.slug}
              onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
              placeholder="auto-generated if blank"
            />
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C554E] mb-1.5">
                Restaurant Logo / Image
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-[#171717]/15 bg-white px-3 py-2 text-xs font-bold cursor-pointer hover:border-[#D71920]">
                <ImagePlus className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
                <span className="truncate">
                  {logoFile ? logoFile.name : 'Upload logo from device'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Primary Contact Number"
              value={form.contactNumber}
              onChange={(e) => setForm((p) => ({ ...p, contactNumber: e.target.value }))}
              placeholder="10-digit mobile number"
              required
            />
            <Input
              label="Secondary Contact (Optional)"
              value={form.secondaryContactNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, secondaryContactNumber: e.target.value }))
              }
              placeholder="Optional backup number"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Complete Address"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="e.g. VIT-AP Main Gate, Amaravati"
              required
            />
            <Input
              label="Description"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Short description of specialties"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Opening Time"
              type="time"
              value={form.openingTime}
              onChange={(e) => setForm((p) => ({ ...p, openingTime: e.target.value }))}
            />
            <Input
              label="Closing Time"
              type="time"
              value={form.closingTime}
              onChange={(e) => setForm((p) => ({ ...p, closingTime: e.target.value }))}
            />
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C554E] mb-1.5">
                Store Availability Override
              </label>
              <select
                value={form.manualOverride}
                onChange={(e) => setForm((p) => ({ ...p, manualOverride: e.target.value }))}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                <option value="AUTO">Follow Schedule (AUTO)</option>
                <option value="FORCE_OPEN">Force Open</option>
                <option value="FORCE_CLOSED">Temporary Closure</option>
              </select>
            </div>
            <Input
              label="Holiday / Closure Note"
              value={form.holidayNote}
              onChange={(e) => setForm((p) => ({ ...p, holidayNote: e.target.value }))}
              placeholder="Optional holiday note"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E] mb-1.5">
                Working Days
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => {
                  const active = form.workingDays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleWorkingDay(d.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#D71920] bg-[#D71920] text-white'
                          : 'border-[#171717]/15 bg-white text-[#5C554E]'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="accent-[#D71920] h-4 w-4"
              />
              Restaurant Active
            </label>
          </div>

          <Button type="submit" disabled={saving}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {saving
              ? 'Saving...'
              : editingId
              ? 'Save Restaurant Changes'
              : 'Create Restaurant'}
          </Button>
        </form>
      </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {restaurants.map((r) => (
          <Card key={r.id} padding="p-5" className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <img
                src={r.logoUrl || '/srn-logo-circle.png'}
                alt={r.name}
                className="h-12 w-12 rounded-full object-cover border border-[#171717]/10 shrink-0 bg-black"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold truncate">{r.name}</h2>
                  {r.is_default && <Badge tone="gold">Default</Badge>}
                  <Badge tone={r.is_active ? 'veg' : 'nonVeg'}>
                    {r.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-xs text-[#5C554E] mt-1">
                  /{r.slug} • {r.productCount} products • {r.opening_time || '09:00'}–{r.closing_time || '22:00'}
                </p>
                {r.contact_number && (
                  <p className="text-xs text-[#5C554E] mt-0.5 flex items-center gap-1">
                    <Phone className="h-3 w-3 text-[#D71920]" aria-hidden="true" />
                    {r.contact_number}
                  </p>
                )}
                {r.address && (
                  <p className="text-xs text-[#5C554E] mt-0.5 flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 text-[#D71920] shrink-0" aria-hidden="true" />
                    <span className="truncate">{r.address}</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1.5 shrink-0">
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#171717] hover:border-[#D71920] cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                <span>{uploadingLogoId === r.id ? 'Uploading...' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingLogoId === r.id}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleQuickImageUpload(r.id, f);
                    e.target.value = '';
                  }}
                />
              </label>
              {admin?.isOwner && (
                <>
                  <Button size="sm" variant="outline" onClick={() => startEdit(r)}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => toggleActive(r)}>
                    {r.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* Bulk Move Products (Owner only) */}
      {admin?.isOwner && (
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
      )}
    </div>
  );
}
