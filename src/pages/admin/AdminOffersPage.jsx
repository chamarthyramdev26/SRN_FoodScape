import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminOffersPage() {
  const { activeRestaurantParam, restaurants } = useAdminAuth();
  const [offers, setOffers] = useState([]);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('FIXED');
  const [discountValue, setDiscountValue] = useState('25');
  const [minOrderAmount, setMinOrderAmount] = useState('100');
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const rq = activeRestaurantParam
      ? `?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
      : '';
    const data = await apiRequest(`/api/admin/offers${rq}`);
    setOffers(data.offers || []);
  };

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [activeRestaurantParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/offers', {
        method: 'POST',
        body: {
          title: title.trim(),
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          isActive: true,
          ...(activeRestaurantParam
            ? { restaurantId: activeRestaurantParam }
            : restaurants[0]?.id
            ? { restaurantId: restaurants[0].id }
            : {}),
        },
      });
      setTitle('');
      setCode('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleOffer = async (offer) => {
    await apiRequest(`/api/admin/offers/${offer.id}`, {
      method: 'PATCH',
      body: { isActive: !offer.is_active },
    });
    await load();
  };

  const deleteOffer = async (id) => {
    await apiRequest(`/api/admin/offers/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offers & Discounts"
        subtitle="Configure fixed or percentage discounts, minimum order amounts, and expiry dates."
      />

      {error && (
        <div className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
          {error}
        </div>
      )}

      <Card padding="p-6">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Offer Title"
            placeholder="Campus Special ₹25 Off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            label="Promo Code"
            placeholder="GATE25"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold">Discount Type</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value)}
              className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm"
            >
              <option value="FIXED">Fixed (INR)</option>
              <option value="PERCENTAGE">Percentage (%)</option>
            </select>
          </div>
          <Input
            label="Discount Value"
            type="number"
            min="1"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            required
          />
          <Input
            label="Minimum Order (INR)"
            type="number"
            min="0"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
          />
          <Input
            label="Expiry Date/Time (Optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
          <div className="sm:col-span-3">
            <Button type="submit">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Offer
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {offers.map((o) => (
          <Card key={o.id} padding="p-5" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-extrabold text-[#D71920]">{o.code}</span>
              <Badge tone={o.is_active ? 'veg' : 'nonVeg'}>
                {o.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <h2 className="font-display text-lg font-bold">{o.title}</h2>
            <p className="text-xs text-[#5C554E]">
              {o.discount_type === 'FIXED'
                ? `Flat ₹${o.discount_value} off`
                : `${o.discount_value}% off`}{' '}
              • Min order ₹{o.min_order_amount}
            </p>
            <div className="flex gap-2 pt-2 border-t border-[#171717]/8">
              <Button size="sm" variant="secondary" onClick={() => toggleOffer(o)}>
                {o.is_active ? 'Deactivate' : 'Activate'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => deleteOffer(o.id)}>
                <Trash2 className="h-4 w-4 text-[#D71920]" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
