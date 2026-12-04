import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminAnnouncementsPage() {
  const { admin, activeRestaurantParam, restaurants } = useAdminAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('ORDERING');
  const [displayMode, setDisplayMode] = useState('BANNER');
  const [expiresAt, setExpiresAt] = useState('');
  const [targetRestId, setTargetRestId] = useState(
    () => activeRestaurantParam || (admin?.isOwner ? '' : restaurants[0]?.id || '')
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (activeRestaurantParam) {
      setTargetRestId(activeRestaurantParam);
    }
  }, [activeRestaurantParam]);

  const load = async () => {
    const rq = activeRestaurantParam
      ? `?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
      : '';
    const data = await apiRequest(`/api/admin/announcements${rq}`);
    setAnnouncements(data.announcements || []);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message || 'Failed to load announcements'));
  }, [activeRestaurantParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const restIdToSend =
        targetRestId || (!admin?.isOwner ? activeRestaurantParam || restaurants[0]?.id : null);
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        body: {
          title: title.trim(),
          message: message.trim(),
          type,
          displayMode,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          ...(restIdToSend ? { restaurantId: restIdToSend } : {}),
        },
      });
      setTitle('');
      setMessage('');
      setExpiresAt('');
      setNotice('Announcement published and live on customer storefront.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to publish announcement');
    }
  };

  const toggleActive = async (a) => {
    setError('');
    try {
      await apiRequest(`/api/admin/announcements/${a.id}`, {
        method: 'PATCH',
        body: { isActive: !a.is_active },
      });
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update announcement');
    }
  };

  const remove = async (id) => {
    setError('');
    try {
      await apiRequest(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message || 'Failed to delete announcement');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        subtitle="Publish banners, strips, and popups for offers, new products, festivals, or temporary closures."
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      <Card padding="p-6">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
          {restaurants.length > 0 && (
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-sm font-semibold">Target Restaurant</label>
              <select
                value={targetRestId}
                onChange={(e) => setTargetRestId(e.target.value)}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                {admin?.isOwner && <option value="">All Restaurants (Global)</option>}
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Input
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold">Category</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-3 py-3 text-sm"
              >
                <option value="ORDERING">Ordering Update</option>
                <option value="OFFER">Special Offer</option>
                <option value="NEW_PRODUCT">New Product</option>
                <option value="CLOSURE">Temporary Closure</option>
                <option value="FESTIVAL">Festival Update</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold">Display Mode</label>
              <select
                value={displayMode}
                onChange={(e) => setDisplayMode(e.target.value)}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-3 py-3 text-sm"
              >
                <option value="BANNER">Banner</option>
                <option value="STRIP">Strip</option>
                <option value="POPUP">Popup</option>
              </select>
            </div>
          </div>
          <Input
            label="Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
          <Input
            label="Expires At (Optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
          <div className="sm:col-span-2">
            <Button type="submit">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Publish Announcement
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        {announcements.map((a) => (
          <Card key={a.id} padding="p-5" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap gap-2">
                <Badge tone="gold">{a.type}</Badge>
                <Badge tone="ivory">{a.display_mode}</Badge>
                <Badge tone={a.is_active ? 'veg' : 'nonVeg'}>
                  {a.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <h2 className="font-display font-bold text-[#171717]">{a.title}</h2>
              <p className="text-sm text-[#5C554E]">{a.message}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => toggleActive(a)}>
                {a.is_active ? 'Hide' : 'Show'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(a.id)}>
                <Trash2 className="h-4 w-4 text-[#D71920]" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
