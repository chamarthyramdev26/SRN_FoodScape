import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminHoursPage() {
  const { activeRestaurantParam } = useAdminAuth();
  const [hours, setHours] = useState([]);
  const [manualOverride, setManualOverride] = useState('AUTO');
  const [closureReason, setClosureReason] = useState('');
  const [liveStatus, setLiveStatus] = useState(null);
  const [counter, setCounter] = useState(null);
  const [message, setMessage] = useState('');

  const load = async () => {
    const rq = activeRestaurantParam
      ? `?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
      : '';
    const [hData, cData] = await Promise.all([
      apiRequest(`/api/admin/hours${rq}`),
      apiRequest(`/api/admin/counter${rq}`),
    ]);
    setHours(hData.hours || []);
    setManualOverride(hData.settings?.manual_override || 'AUTO');
    setClosureReason(hData.settings?.closure_reason || '');
    setLiveStatus(hData.liveStatus || null);
    setCounter(cData);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [activeRestaurantParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveHours = async (e) => {
    e.preventDefault();
    setMessage('');
    const data = await apiRequest('/api/admin/hours', {
      method: 'PUT',
      body: {
        hours,
        manualOverride,
        closureReason,
        ...(activeRestaurantParam ? { restaurantId: activeRestaurantParam } : {}),
      },
    });
    setLiveStatus(data.liveStatus);
    setMessage('Opening hours and store status saved (Asia/Kolkata).');
  };

  const handleResetCounter = async () => {
    const confirmed = window.confirm(
      'Reset today’s daily order counter to 0? Historical orders and lifetime statistics will NOT be affected.'
    );
    if (!confirmed) return;
    const data = await apiRequest('/api/admin/counter/reset', {
      method: 'POST',
      body: { confirm: true },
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opening Hours & Daily Counter"
        subtitle="Manage Asia/Kolkata weekly schedule, manual open/closed override, and the daily IST order counter."
        badge={liveStatus ? (liveStatus.isOpen ? 'Store Open' : 'Store Closed') : undefined}
      />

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
              Daily Order Counter (IST: {counter.istDate})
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

      {/* Hours Form */}
      <form onSubmit={handleSaveHours} className="space-y-6">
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
          <Button type="submit">Save Hours & Status</Button>
        </Card>
      </form>
    </div>
  );
}
