import { useEffect, useState } from 'react';
import { Bell, KeyRound, Phone, Shield } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ContactNumberLink } from '../../components/common/ContactNumberLink';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminSettingsPage() {
  const { admin } = useAdminAuth();
  const [staff, setStaff] = useState([]);
  const [logs, setLogs] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [contactPrimary, setContactPrimary] = useState('9000000000');
  const [contactSecondary, setContactSecondary] = useState('');
  const [isDemoContact, setIsDemoContact] = useState(true);
  const [browserNotifEnabled, setBrowserNotifEnabled] = useState(
    () => localStorage.getItem('srn_admin_browser_notif') === 'true'
  );
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem('srn_admin_notif_sound') !== 'false'
  );
  const [notifPermStatus, setNotifPermStatus] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const [sRes, lRes, cRes] = await Promise.all([
      apiRequest('/api/admin/settings/staff'),
      apiRequest('/api/admin/settings/audit-logs'),
      apiRequest('/api/admin/settings/contact'),
    ]);
    setStaff(sRes.staff || []);
    setLogs(lRes.logs || []);
    if (cRes?.contact) {
      setContactPrimary(cRes.contact.primary || '9000000000');
      setContactSecondary(cRes.contact.secondary || '');
      setIsDemoContact(Boolean(cRes.contact.isDemoContact));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleToggleBrowserNotif = async () => {
    if (browserNotifEnabled) {
      localStorage.setItem('srn_admin_browser_notif', 'false');
      setBrowserNotifEnabled(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setError('Browser notifications are not supported in this browser.');
      return;
    }
    if (Notification.permission === 'denied') {
      setNotifPermStatus('denied');
      setError(
        'Browser notification permission was denied. In-dashboard real-time alerts will continue working.'
      );
      return;
    }
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    setNotifPermStatus(perm);
    if (perm === 'granted') {
      localStorage.setItem('srn_admin_browser_notif', 'true');
      setBrowserNotifEnabled(true);
      setMessage('Browser notifications enabled for new orders.');
    } else {
      localStorage.setItem('srn_admin_browser_notif', 'false');
      setBrowserNotifEnabled(false);
    }
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    localStorage.setItem('srn_admin_notif_sound', next ? 'true' : 'false');
    setSoundEnabled(next);
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const data = await apiRequest('/api/admin/settings/contact', {
        method: 'PUT',
        body: {
          primary: contactPrimary,
          secondary: contactSecondary,
        },
      });
      setContactPrimary(data.contact.primary);
      setContactSecondary(data.contact.secondary || '');
      setIsDemoContact(Boolean(data.contact.isDemoContact));
      setMessage('Business contact number updated and live on customer storefront.');
    } catch (err) {
      setError(err.message || 'Failed to update contact details');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/admin/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Admin password updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStaffActive = async (member) => {
    try {
      await apiRequest(`/api/admin/settings/staff/${member.id}`, {
        method: 'PATCH',
        body: { isActive: !member.is_active },
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Settings & Audit Log"
        subtitle="Manage your admin password, staff roles, and review the security audit trail."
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

      {/* Business Contact Details */}
      <Card padding="p-6" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Phone className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Business Contact Details
          </h2>
          <div className="text-xs">
            <span className="text-[#5C554E] mr-2">Current Preview:</span>
            <ContactNumberLink
              number={contactPrimary}
              isDemoContact={isDemoContact}
            />
          </div>
        </div>
        <form onSubmit={handleSaveContact} className="grid gap-4 sm:grid-cols-3 items-end">
          <Input
            label="Business Contact Number"
            type="tel"
            placeholder="10-digit Indian mobile"
            value={contactPrimary}
            onChange={(e) => setContactPrimary(e.target.value)}
            required
          />
          <Input
            label="Secondary Contact Number (Optional)"
            type="tel"
            placeholder="Optional 10-digit mobile"
            value={contactSecondary}
            onChange={(e) => setContactSecondary(e.target.value)}
          />
          <Button type="submit" disabled={!['owner', 'manager'].includes(admin.role)}>
            Save Changes
          </Button>
        </form>
      </Card>

      {/* Notification Preferences */}
      <Card padding="p-6" className="space-y-4">
        <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
          New Order Notification Preferences
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl border border-[#171717]/10 p-4">
            <div>
              <p className="text-sm font-bold text-[#171717]">Browser Notifications</p>
              <p className="text-xs text-[#5C554E]">
                Permission: <strong>{notifPermStatus}</strong>
                {notifPermStatus === 'denied' && ' (in-dashboard alerts remain active)'}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={browserNotifEnabled ? 'primary' : 'outline'}
              onClick={handleToggleBrowserNotif}
            >
              {browserNotifEnabled ? 'Enabled' : 'Enable'}
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#171717]/10 p-4">
            <div>
              <p className="text-sm font-bold text-[#171717]">Notification Sound</p>
              <p className="text-xs text-[#5C554E]">
                Play a short chime when a new order arrives
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={soundEnabled ? 'secondary' : 'outline'}
              onClick={handleToggleSound}
            >
              {soundEnabled ? 'Sound On' : 'Muted'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-6" className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Security & Password
          </h2>
          <p className="text-xs text-[#5C554E]">
            Signed in as <strong>{admin.email}</strong> ({admin.role})
          </p>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password (min 10 chars)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Button type="submit">Update Password</Button>
          </form>
        </Card>

        <Card padding="p-6" className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Admin Users & Roles
          </h2>
          <div className="space-y-2.5">
            {staff.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#171717]/10 p-3 text-sm"
              >
                <div>
                  <p className="font-bold">{m.full_name}</p>
                  <p className="text-xs text-[#5C554E]">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="gold">{m.role}</Badge>
                  {admin.role === 'owner' && m.id !== admin.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStaffActive(m)}
                    >
                      {m.is_active ? 'Disable' : 'Enable'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card padding="p-6" className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">
          Recent Admin Activity Audit Log
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="uppercase text-[#5C554E] border-b border-[#171717]/10">
              <tr>
                <th className="py-2 pr-3">Time (IST)</th>
                <th className="py-2 pr-3">Admin</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171717]/8">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 whitespace-nowrap">{l.istCreatedAt}</td>
                  <td className="py-2 pr-3">{l.admin_email}</td>
                  <td className="py-2 pr-3 font-bold text-[#D71920]">{l.action}</td>
                  <td className="py-2">
                    {l.entity_type} {l.entity_id ? `(${l.entity_id})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
