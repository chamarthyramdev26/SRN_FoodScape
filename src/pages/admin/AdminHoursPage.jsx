import { useEffect, useState } from 'react';
import { Phone, RotateCcw, Store } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminHoursPage() {
  const { activeRestaurantParam, restaurants, refreshRestaurants } = useAdminAuth();
  const [targetRestId, setTargetRestId] = useState(
    () => activeRestaurantParam || restaurants[0]?.id || ''
  );
  const [hours, setHours] = useState([]);
  const [manualOverride, setManualOverride] = useState('AUTO');
  const [closureReason, setClosureReason] = useState('');
  const [contactPrimary, setContactPrimary] = useState('9000000000');
  const [contactSecondary, setContactSecondary] = useState('');
  const [liveStatus, setLiveStatus] = useState(null);
  const [counter, setCounter] = useState(null);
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
    const rq = restId ? `?restaurantId=${encodeURIComponent(restId)}` : '';
    const [hData, cData] = await Promise.all([
      apiRequest(`/api/admin/hours${rq}`),
      apiRequest(`/api/admin/counter${rq}`),
    ]);
    setHours(hData.hours || []);
    setManualOverride(hData.settings?.manual_override || 'AUTO');
    setClosureReason(hData.settings?.closure_reason || '');
    setContactPrimary(
      hData.restaurant?.contact_number || hData.settings?.contact_number || '9000000000'
    );
    setContactSecondary(
      hData.restaurant?.secondary_contact_number ||
        hData.settings?.secondary_contact_number ||
        ''
    );
    setLiveStatus(hData.liveStatus || null);
    setCounter(cData);
  };

  useEffect(() => {
    if (!effectiveRestId && restaurants.length > 0) return;
    load(effectiveRestId).catch((err) => setError(err.message || 'Failed to load hours'));
  }, [effectiveRestId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveHours = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const data = await apiRequest('/api/admin/hours', {
        method: 'PUT',
        body: {
          hours,
          manualOverride,
          closureReason,
          contactPrimary,
          contactSecondary,
          ...(effectiveRestId ? { restaurantId: effectiveRestId } : {}),
        },
      });
      setLiveStatus(data.liveStatus);
      setMessage('Opening hours, closing hours, and mobile number saved for this restaurant (Asia/Kolkata).');
      await refreshRestaurants();
    } catch (err) {
      setError(err.message || 'Failed to save restaurant hours & contact');
    }
  };

  const handleResetCounter = async () => {
    const confirmed = window.confirm(
      'Reset today’s daily order counter to 0 for this restaurant? Historical orders and lifetime statistics will NOT be affected.'
    );
    if (!confirmed) return;
    setError('');
    const data = await apiRequest('/api/admin/counter/reset', {
      method: 'POST',
      body: {
        confirm: true,
        ...(effectiveRestId ? { restaurantId: effectiveRestId } : {}),
      },
    });
    setCounter(data);
    setMessage(
      `Daily counter reset to 0 (generation ${data.resetGeneration}). Historical orders remain intact.`
    );
  };

  const updateDay = (idx, field, val) => {
    setHours((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const currentRest = restaurants.find((r) => r.id === effectiveRestId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opening Hours, Contact & Counter"
        subtitle="Configure separate opening/closing hours, mobile numbers, and daily IST order counter for each restaurant."
        badge={liveStatus ? (liveStatus.isOpen ? 'Store Open' : 'Store Closed') : undefined}
      />

      {restaurants.length > 0 && (
        <Card padding="p-4" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
              Editing Restaurant:
            </span>
          </div>
          <select
            aria-label="Select restaurant to configure hours and contact"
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

      {/* Daily Order Counter */}
      {counter && (
        <Card padding="p-6" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E]">
              {currentRest ? `${currentRest.name} • ` : ''}Daily Order Counter (IST: {counter.istDate})
            </p>
            <p className="font-display text-2xl font-black text-[#171717] mt-1">
              Current Sequence: {counter.lastSeq}
            </p>
            <p className="text-xs text-[#5C554E]">
              Resets automatically at midnight IST • Reset generation: {counter.resetGeneration}
            </p>
          </div>
          <Button variant="outline" onClick={handleResetCounter}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Manual Counter Reset
          </Button>
        </Card>
      )}

      {/* Hours & Contact Form */}
      <form onSubmit={handleSaveHours} className="space-y-6">
        <Card padding="p-6" className="space-y-4">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Phone className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Restaurant Mobile Numbers
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Primary Mobile Number"
              type="tel"
              placeholder="10-digit Indian mobile"
              value={contactPrimary}
              onChange={(e) => setContactPrimary(e.target.value)}
              required
            />
            <Input
              label="Secondary Mobile Number (Optional)"
              type="tel"
              placeholder="Optional 10-digit mobile"
              value={contactSecondary}
              onChange={(e) => setContactSecondary(e.target.value)}
            />
          </div>
        </Card>

        <Card padding="p-6" className="space-y-4">
          <h2 className="font-display text-lg font-extrabold">
            Manual Store Override
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold">Override Mode</label>
              <select
                value={manualOverride}
                onChange={(e) => setManualOverride(e.target.value)}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm"
              >
                <option value="AUTO">Automatic (Follow Weekly IST Schedule)</option>
                <option value="FORCE_OPEN">Force Open Now</option>
                <option value="FORCE_CLOSED">Force Closed (Temporary Closure)</option>
              </select>
            </div>
            <Input
              label="Closure Reason (shown to customers when closed)"
              value={closureReason}
              onChange={(e) => setClosureReason(e.target.value)}
              placeholder="e.g., Campus holiday or maintenance"
            />
          </div>
        </Card>

        <Card padding="p-6" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold">Weekly IST Schedule</h2>
            <Badge tone="ivory">Asia/Kolkata</Badge>
          </div>
          <div className="space-y-3">
            {hours.map((row, idx) => (
              <div
                key={row.day_of_week}
                className="grid gap-3 sm:grid-cols-4 items-center border-b border-[#171717]/8 pb-3"
              >
                <span className="font-bold text-sm">{row.day_name}</span>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.is_open}
                    onChange={(e) => updateDay(idx, 'is_open', e.target.checked)}
                    className="accent-[#D71920]"
                  />
                  Open
                </label>
                <input
                  type="time"
                  value={String(row.open_time || '08:00').slice(0, 5)}
                  onChange={(e) => updateDay(idx, 'open_time', `${e.target.value}:00`)}
                  className="rounded-xl border border-[#171717]/15 bg-white px-3 py-2 text-sm"
                />
                <input
                  type="time"
                  value={String(row.close_time || '22:30').slice(0, 5)}
                  onChange={(e) => updateDay(idx, 'close_time', `${e.target.value}:00`)}
                  className="rounded-xl border border-[#171717]/15 bg-white px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
          <Button type="submit">Save Hours &amp; Mobile Number</Button>
        </Card>
      </form>
    </div>
  );
}
