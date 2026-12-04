import { useEffect, useState } from 'react';
import { Bell, KeyRound, Pencil, Phone, Shield, Trash2, UserPlus } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ContactNumberLink } from '../../components/common/ContactNumberLink';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminSettingsPage() {
  const { admin, restaurants, activeRestaurantParam } = useAdminAuth();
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
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminMobile, setNewAdminMobile] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminRestaurantIds, setNewAdminRestaurantIds] = useState([]);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editRestaurantIds, setEditRestaurantIds] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const contactUrl = activeRestaurantParam
      ? `/api/admin/settings/contact?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
      : '/api/admin/settings/contact';
    const [sRes, lRes, cRes] = await Promise.all([
      apiRequest('/api/admin/settings/staff'),
      apiRequest('/api/admin/settings/audit-logs'),
      apiRequest(contactUrl),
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
  }, [activeRestaurantParam]); // eslint-disable-line react-hooks/exhaustive-deps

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
          ...(activeRestaurantParam ? { restaurantId: activeRestaurantParam } : {}),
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
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/admin/settings/staff/${member.id}`, {
        method: 'PATCH',
        body: { isActive: !member.is_active },
      });
      setMessage(
        `${member.full_name} (${member.email}) ${member.is_active ? 'deactivated' : 'activated'}.`
      );
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setCreatingAdmin(true);
    try {
      await apiRequest('/api/admin/settings/staff', {
        method: 'POST',
        body: {
          fullName: newAdminName,
          email: newAdminEmail,
          mobile: newAdminMobile.trim() || null,
          password: newAdminPassword,
          assignedRestaurantIds: newAdminRestaurantIds,
        },
      });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminMobile('');
      setNewAdminPassword('');
      setNewAdminRestaurantIds([]);
      setShowAddAdmin(false);
      setMessage('New Admin account created with its own login credentials.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create admin account');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const startEditAdmin = (member) => {
    setEditingMemberId(member.id);
    setEditName(member.full_name || '');
    setEditEmail(member.email || '');
    setEditMobile(member.mobile || '');
    setEditRestaurantIds(member.assignedRestaurantIds || []);
  };

  const handleSaveEditAdmin = async (e, memberId) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/admin/settings/staff/${memberId}`, {
        method: 'PATCH',
        body: {
          fullName: editName,
          email: editEmail,
          mobile: editMobile.trim() || null,
          assignedRestaurantIds: editRestaurantIds,
        },
      });
      setEditingMemberId(null);
      setMessage('Admin account details updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update admin account');
    }
  };

  const handleRemoveAdmin = async (member) => {
    const ok = window.confirm(
      `Remove admin account ${member.full_name} (${member.email})? They will no longer be able to sign in.`
    );
    if (!ok) return;
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/admin/settings/staff/${member.id}`, {
        method: 'DELETE',
      });
      setMessage(`Removed admin account ${member.email}.`);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to remove admin account');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Settings & Audit Log"
        subtitle="Manage your admin password, admin team accounts, and review the security audit trail."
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
          <Button type="submit">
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
            Signed in as <strong>{admin.email}</strong> (
            {admin.accountType || (admin.isOwner ? 'OWNER' : 'ADMIN')})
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

        <Card padding="p-6" className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
              Admin Team
            </h2>
            {admin.isOwner ? (
              <Button
                type="button"
                size="sm"
                variant={showAddAdmin ? 'outline' : 'primary'}
                onClick={() => setShowAddAdmin((v) => !v)}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {showAddAdmin ? 'Cancel' : 'Add Admin'}
              </Button>
            ) : (
              <Badge tone="gold">OWNER &amp; ADMIN ACCESS</Badge>
            )}
          </div>

          {admin.isOwner && showAddAdmin && (
            <form
              onSubmit={handleCreateAdmin}
              className="rounded-2xl border border-[#171717]/10 bg-[#FCF9F4] p-4 space-y-3"
            >
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
                Create New Admin Account
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  placeholder="Admin full name"
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  required
                />
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="admin@srnfoodscape.in"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  required
                />
                <Input
                  label="Mobile Number (Optional)"
                  type="tel"
                  placeholder="10-digit mobile"
                  value={newAdminMobile}
                  onChange={(e) => setNewAdminMobile(e.target.value)}
                />
                <Input
                  label="Password (min 10 chars)"
                  type="password"
                  placeholder="Unique password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  required
                />
              </div>
              {restaurants.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E] mb-1.5">
                    Assign Restaurants
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {restaurants.map((r) => {
                      const checked = newAdminRestaurantIds.includes(r.id);
                      return (
                        <label
                          key={r.id}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            checked
                              ? 'border-[#D71920] bg-[#FDE8E9] text-[#D71920]'
                              : 'border-[#171717]/15 bg-white text-[#5C554E]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setNewAdminRestaurantIds((prev) =>
                                prev.includes(r.id)
                                  ? prev.filter((id) => id !== r.id)
                                  : [...prev, r.id]
                              )
                            }
                            className="accent-[#D71920]"
                          />
                          {r.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-[#5C554E]">
                  Each Admin receives separate login credentials and audit logs.
                </p>
                <Button type="submit" size="sm" disabled={creatingAdmin}>
                  {creatingAdmin ? 'Creating...' : 'Create Admin'}
                </Button>
              </div>
            </form>
          )}

          {!admin.isOwner && (
            <p className="text-xs text-[#5C554E]">
              Every Admin has equal access to all operational modules. Only the Owner can add, edit, deactivate, or remove Admin accounts.
            </p>
          )}

          <div className="space-y-3">
            {staff.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#171717]/10 p-3.5 text-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-[#171717]">{m.full_name}</p>
                      <Badge tone={m.isOwner ? 'gold' : 'ivory'}>
                        {m.accountType || (m.isOwner ? 'OWNER' : 'ADMIN')}
                      </Badge>
                      {!m.is_active && <Badge tone="nonVeg">Inactive</Badge>}
                    </div>
                    <p className="text-xs text-[#5C554E]">
                      {m.email}
                      {m.mobile ? ` • ${m.mobile}` : ''}
                    </p>
                    <p className="text-[11px] text-[#5C554E]">
                      Created: {m.istCreatedAt || 'N/A'} • Last Login:{' '}
                      {m.istLastLoginAt || 'Never'}
                    </p>
                    {!m.isOwner && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {m.assignedRestaurants?.length > 0 ? (
                          m.assignedRestaurants.map((r) => (
                            <Badge key={r.id} tone="ivory">
                              {r.name || r.id}
                            </Badge>
                          ))
                        ) : (
                          <Badge tone="nonVeg">No restaurants assigned</Badge>
                        )}
                      </div>
                    )}
                  </div>

                  {admin.isOwner && !m.isOwner && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => startEditAdmin(m)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit Admin
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleStaffActive(m)}
                      >
                        {m.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveAdmin(m)}
                        aria-label={`Remove ${m.email}`}
                      >
                        <Trash2 className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </div>

                {admin.isOwner && editingMemberId === m.id && (
                  <form
                    onSubmit={(e) => handleSaveEditAdmin(e, m.id)}
                    className="grid gap-2.5 sm:grid-cols-3 pt-2 border-t border-[#171717]/10"
                  >
                    <Input
                      label="Full Name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      required
                    />
                    <Input
                      label="Mobile"
                      value={editMobile}
                      onChange={(e) => setEditMobile(e.target.value)}
                    />
                    {restaurants.length > 0 && (
                      <div className="sm:col-span-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#5C554E] mb-1.5">
                          Assigned Restaurants
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {restaurants.map((r) => {
                            const checked = editRestaurantIds.includes(r.id);
                            return (
                              <label
                                key={r.id}
                                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                                  checked
                                    ? 'border-[#D71920] bg-[#FDE8E9] text-[#D71920]'
                                    : 'border-[#171717]/15 bg-white text-[#5C554E]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setEditRestaurantIds((prev) =>
                                      prev.includes(r.id)
                                        ? prev.filter((id) => id !== r.id)
                                        : [...prev, r.id]
                                    )
                                  }
                                  className="accent-[#D71920]"
                                />
                                {r.name}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="sm:col-span-3 flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingMemberId(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm">
                        Save Admin
                      </Button>
                    </div>
                  </form>
                )}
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
