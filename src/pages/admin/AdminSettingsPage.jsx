import { useEffect, useState } from 'react';
import { Bell, ImagePlus, KeyRound, Pencil, Phone, Shield, Sparkles, Trash2, UserPlus } from 'lucide-react';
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
  const [heroProducts, setHeroProducts] = useState([]);
  const [heroForm, setHeroForm] = useState({
    topBadge1: 'Snacks • Refresh • Nibbles',
    topBadge2: 'Estimated Prep: 10–15 mins',
    headlineLine1: 'BIG FLAVOURS.',
    headlineLine2: 'BOLD REFRESHMENT.',
    heroDescription:
      'Freshly pressed refreshments, street-style snacks and bold flavours, prepared fresh for collection at VIT-AP Main Gate.',
    exploreButtonText: 'Explore Restaurants',
    ctaText: 'Order Sugarcane • ₹30',
    ctaLink: '/menu?category=sugarcane-juice',
    cards: [
      { badge: 'BEST REFRESHMENT', subtitle: 'Cold-Pressed', title: 'Sugarcane Juice • From ₹30', priceLabel: '', imageUrl: '', link: '/menu?category=sugarcane-juice', productId: '' },
      { badge: '', subtitle: '', title: 'Tomato Masala', priceLabel: '₹45', imageUrl: '', link: '', productId: '' },
      { badge: '', subtitle: '', title: 'Suganda Soda', priceLabel: '₹30', imageUrl: '', link: '', productId: '' },
    ],
  });
  const [savingHero, setSavingHero] = useState(false);
  const [uploadingHeroIdx, setUploadingHeroIdx] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [contactRestId, setContactRestId] = useState(
    () => activeRestaurantParam || restaurants[0]?.id || ''
  );

  useEffect(() => {
    if (activeRestaurantParam) {
      setContactRestId(activeRestaurantParam);
    } else if (!contactRestId && restaurants[0]?.id) {
      setContactRestId(restaurants[0].id);
    }
  }, [activeRestaurantParam, restaurants]); // eslint-disable-line react-hooks/exhaustive-deps

  const effectiveContactRestId = contactRestId || activeRestaurantParam || restaurants[0]?.id || '';

  const load = async () => {
    const contactUrl = effectiveContactRestId
      ? `/api/admin/settings/contact?restaurantId=${encodeURIComponent(effectiveContactRestId)}`
      : '/api/admin/settings/contact';
    const [sRes, lRes, cRes, hRes, pRes] = await Promise.all([
      apiRequest('/api/admin/settings/staff'),
      apiRequest('/api/admin/settings/audit-logs'),
      apiRequest(contactUrl),
      apiRequest('/api/admin/settings/hero').catch(() => ({ heroConfig: null })),
      apiRequest('/api/admin/products').catch(() => ({ products: [] })),
    ]);
    setStaff(sRes.staff || []);
    setLogs(lRes.logs || []);
    setHeroProducts(pRes.products || []);
    if (cRes?.contact) {
      setContactPrimary(cRes.contact.primary || '9000000000');
      setContactSecondary(cRes.contact.secondary || '');
      setIsDemoContact(Boolean(cRes.contact.isDemoContact));
    }
    if (hRes?.heroConfig) {
      const hc = hRes.heroConfig;
      setHeroForm((prev) => ({
        topBadge1: hc.topBadge1 || prev.topBadge1,
        topBadge2: hc.topBadge2 || prev.topBadge2,
        headlineLine1: hc.headlineLine1 || prev.headlineLine1,
        headlineLine2: hc.headlineLine2 || prev.headlineLine2,
        heroDescription: hc.heroDescription || prev.heroDescription,
        exploreButtonText: hc.exploreButtonText || prev.exploreButtonText,
        ctaText: hc.ctaText || prev.ctaText,
        ctaLink: hc.ctaLink || prev.ctaLink,
        cards: [0, 1, 2].map((idx) => ({
          ...prev.cards[idx],
          ...(hc.cards?.[idx] || {}),
        })),
      }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, [effectiveContactRestId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const handleSaveHero = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setSavingHero(true);
    try {
      await apiRequest('/api/admin/settings/hero', {
        method: 'PUT',
        body: heroForm,
      });
      setMessage('Homepage hero spotlight updated and live on customer storefront.');
    } catch (err) {
      setError(err.message || 'Failed to save homepage hero spotlight');
    } finally {
      setSavingHero(false);
    }
  };

  const handleHeroImageUpload = async (cardIndex, file) => {
    if (!file) return;
    setMessage('');
    setError('');
    setUploadingHeroIdx(cardIndex);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest('/api/admin/settings/hero/image', {
        method: 'POST',
        body: fd,
      });
      if (res?.imageUrl) {
        setHeroForm((prev) => ({
          ...prev,
          cards: prev.cards.map((c, idx) =>
            idx === cardIndex ? { ...c, imageUrl: res.imageUrl } : c
          ),
        }));
      }
      setMessage('Hero spotlight photo uploaded. Click "Save Hero Spotlight" to publish.');
    } catch (err) {
      setError(err.message || 'Failed to upload hero photo');
    } finally {
      setUploadingHeroIdx(null);
    }
  };

  const applyProductToHeroCard = (cardIndex, productId) => {
    const prod = heroProducts.find((p) => p.id === productId);
    if (!prod) {
      setHeroForm((prev) => ({
        ...prev,
        cards: prev.cards.map((c, idx) => (idx === cardIndex ? { ...c, productId: '' } : c)),
      }));
      return;
    }
    setHeroForm((prev) => ({
      ...prev,
      cards: prev.cards.map((c, idx) =>
        idx === cardIndex
          ? {
              ...c,
              productId: prod.id,
              title: cardIndex === 0 ? `${prod.name} • From ₹${prod.price}` : prod.name,
              priceLabel: `₹${prod.price}`,
              imageUrl: prod.imageUrl || c.imageUrl,
              link: `/menu/${prod.id}`,
            }
          : c
      ),
    }));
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
          ...(effectiveContactRestId ? { restaurantId: effectiveContactRestId } : {}),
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
            Business Contact Details (Per Restaurant)
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {restaurants.length > 0 && (
              <select
                aria-label="Select restaurant for contact number"
                value={effectiveContactRestId}
                onChange={(e) => setContactRestId(e.target.value)}
                className="rounded-xl border border-[#171717]/15 bg-white px-3 py-1.5 text-xs font-bold text-[#171717]"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            )}
            <div>
              <span className="text-[#5C554E] mr-2">Current Preview:</span>
              <ContactNumberLink
                number={contactPrimary}
                isDemoContact={isDemoContact}
              />
            </div>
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

      {/* Homepage Hero Spotlight (Daily Famous Food CTA & Images) */}
      <Card padding="p-6" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Homepage Opening Spotlight (Daily Famous Food)
          </h2>
          <p className="text-xs text-[#5C554E]">
            Customize the yellow CTA button and 3 featured food cards on the main homepage.
          </p>
        </div>

        <form onSubmit={handleSaveHero} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Top Gold Badge"
              value={heroForm.topBadge1}
              onChange={(e) => setHeroForm((p) => ({ ...p, topBadge1: e.target.value }))}
            />
            <Input
              label="Prep Time Badge"
              value={heroForm.topBadge2}
              onChange={(e) => setHeroForm((p) => ({ ...p, topBadge2: e.target.value }))}
            />
            <Input
              label="Headline Line 1 (White)"
              value={heroForm.headlineLine1}
              onChange={(e) => setHeroForm((p) => ({ ...p, headlineLine1: e.target.value }))}
            />
            <Input
              label="Headline Line 2 (Gold)"
              value={heroForm.headlineLine2}
              onChange={(e) => setHeroForm((p) => ({ ...p, headlineLine2: e.target.value }))}
            />
          </div>

          <Input
            label="Hero Description"
            value={heroForm.heroDescription}
            onChange={(e) => setHeroForm((p) => ({ ...p, heroDescription: e.target.value }))}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Red Button Text"
              value={heroForm.exploreButtonText}
              onChange={(e) => setHeroForm((p) => ({ ...p, exploreButtonText: e.target.value }))}
              required
            />
            <Input
              label="Yellow CTA Button Text"
              value={heroForm.ctaText}
              onChange={(e) => setHeroForm((p) => ({ ...p, ctaText: e.target.value }))}
              placeholder="e.g. Order Sugarcane • ₹30"
              required
            />
            <Input
              label="Yellow CTA Link"
              value={heroForm.ctaLink}
              onChange={(e) => setHeroForm((p) => ({ ...p, ctaLink: e.target.value }))}
              placeholder="/menu?category=sugarcane-juice"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            {/* Left Tall Card (col-span-7) */}
            {(() => {
              const idx = 0;
              const heading = 'Main Tall Card (Left)';
              const card = heroForm.cards[idx] || {};
              return (
                <div className="md:col-span-7 rounded-2xl border-2 border-[#D71920]/40 bg-[#FCF9F4] p-4 flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#D71920]">
                      {heading}
                    </p>
                    {card.badge && (
                      <span className="rounded-full bg-[#D71920] px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        {card.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#5C554E] mb-1">
                      Quick-Fill from Menu Product
                    </label>
                    <select
                      value={card.productId || ''}
                      onChange={(e) => applyProductToHeroCard(idx, e.target.value)}
                      className="w-full rounded-xl border border-[#171717]/15 bg-white px-2.5 py-2 text-xs font-semibold"
                    >
                      <option value="">-- Custom / Manual --</option>
                      {heroProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (₹{p.price})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      label="Badge"
                      value={card.badge || ''}
                      onChange={(e) =>
                        setHeroForm((p) => ({
                          ...p,
                          cards: p.cards.map((c, i) =>
                            i === idx ? { ...c, badge: e.target.value } : c
                          ),
                        }))
                      }
                      placeholder="BEST REFRESHMENT"
                    />
                    <Input
                      label="Subtitle"
                      value={card.subtitle || ''}
                      onChange={(e) =>
                        setHeroForm((p) => ({
                          ...p,
                          cards: p.cards.map((c, i) =>
                            i === idx ? { ...c, subtitle: e.target.value } : c
                          ),
                        }))
                      }
                      placeholder="Cold-Pressed"
                    />
                  </div>

                  <Input
                    label="Title"
                    value={card.title || ''}
                    onChange={(e) =>
                      setHeroForm((p) => ({
                        ...p,
                        cards: p.cards.map((c, i) =>
                          i === idx ? { ...c, title: e.target.value } : c
                        ),
                      }))
                    }
                    placeholder="Sugarcane Juice • From ₹30"
                  />

                  <div className="flex items-center gap-3 pt-1">
                    {card.imageUrl && (
                      <img
                        src={card.imageUrl}
                        alt={card.title || heading}
                        className="h-16 w-14 rounded-xl object-cover border border-[#171717]/10 shrink-0"
                      />
                    )}
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#171717]/15 bg-white px-3 py-2.5 text-xs font-bold cursor-pointer hover:border-[#D71920]">
                      <ImagePlus className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                      <span>
                        {uploadingHeroIdx === idx ? 'Uploading...' : 'Upload Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingHeroIdx === idx}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleHeroImageUpload(idx, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* Right 2 Stacked Cards (col-span-5, grid-rows-2) */}
            <div className="md:col-span-5 grid grid-rows-2 gap-4">
              {[
                { idx: 1, heading: 'Top-Right Card' },
                { idx: 2, heading: 'Bottom-Right Card' },
              ].map(({ idx, heading }) => {
                const card = heroForm.cards[idx] || {};
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#171717]/10 bg-[#FCF9F4] p-4 space-y-2.5"
                  >
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
                      {heading}
                    </p>

                    <div>
                      <label className="block text-[11px] font-bold text-[#5C554E] mb-1">
                        Quick-Fill from Menu Product
                      </label>
                      <select
                        value={card.productId || ''}
                        onChange={(e) => applyProductToHeroCard(idx, e.target.value)}
                        className="w-full rounded-xl border border-[#171717]/15 bg-white px-2.5 py-2 text-xs font-semibold"
                      >
                        <option value="">-- Custom / Manual --</option>
                        {heroProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (₹{p.price})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        label="Title"
                        value={card.title || ''}
                        onChange={(e) =>
                          setHeroForm((p) => ({
                            ...p,
                            cards: p.cards.map((c, i) =>
                              i === idx ? { ...c, title: e.target.value } : c
                            ),
                          }))
                        }
                        placeholder="Food title"
                      />
                      <Input
                        label="Price Label"
                        value={card.priceLabel || ''}
                        onChange={(e) =>
                          setHeroForm((p) => ({
                            ...p,
                            cards: p.cards.map((c, i) =>
                              i === idx ? { ...c, priceLabel: e.target.value } : c
                            ),
                          }))
                        }
                        placeholder="₹45"
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      {card.imageUrl && (
                        <img
                          src={card.imageUrl}
                          alt={card.title || heading}
                          className="h-11 w-11 rounded-lg object-cover border border-[#171717]/10 shrink-0"
                        />
                      )}
                      <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#171717]/15 bg-white px-3 py-2 text-xs font-bold cursor-pointer hover:border-[#D71920]">
                        <ImagePlus className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
                        <span>
                          {uploadingHeroIdx === idx ? 'Uploading...' : 'Upload Photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingHeroIdx === idx}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleHeroImageUpload(idx, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Button type="submit" disabled={savingHero}>
            {savingHero ? 'Saving Spotlight...' : 'Save Hero Spotlight'}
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
