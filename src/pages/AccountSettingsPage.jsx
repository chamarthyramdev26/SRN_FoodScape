import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Lock, Mail, MapPin, Phone, User } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { PageHeader } from '../components/layout/PageHeader';
import { useAuth } from '../context/AuthContext';
import { BRAND_INFO } from '../services/mockData';

export function AccountSettingsPage() {
  const { customer, isAuthenticated, updateProfile, resetMpin } = useAuth();

  const [name, setName] = useState(customer?.name || '');
  const [mobile, setMobile] = useState(customer?.mobile || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [preferredPayment, setPreferredPayment] = useState(
    customer?.preferredPayment || 'UPI'
  );
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentMpin, setCurrentMpin] = useState('');
  const [newMpin, setNewMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [mpinMessage, setMpinMessage] = useState('');
  const [mpinError, setMpinError] = useState('');

  useEffect(() => {
    if (customer) {
      setName(customer.name || '');
      setMobile(customer.mobile || '');
      setEmail(customer.email || '');
      setPreferredPayment(customer.preferredPayment || 'UPI');
    }
  }, [customer]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Card padding="p-6 sm:p-8" className="text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8E9] text-[#D71920]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#171717]">
            Sign in to Manage Settings
          </h1>
          <Link to="/login" state={{ from: '/settings' }}>
            <Button size="lg">Sign In</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMessage('');
    setProfileError('');
    try {
      await updateProfile({
        name: name.trim(),
        ...(mobile ? { mobile } : {}),
        ...(email ? { email: email.trim() } : {}),
        preferredPayment,
      });
      setProfileMessage('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message || 'Could not update profile.');
    }
  };

  const handleResetMpin = async (e) => {
    e.preventDefault();
    setMpinMessage('');
    setMpinError('');
    try {
      await resetMpin({
        ...(currentMpin ? { currentMpin } : {}),
        newMpin,
        confirmMpin,
      });
      setCurrentMpin('');
      setNewMpin('');
      setConfirmMpin('');
      setMpinMessage('4-digit MPIN updated securely.');
    } catch (err) {
      setMpinError(err.message || 'Failed to update MPIN.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <PageHeader
        title="Account Settings"
        subtitle="Manage your profile, 4-digit MPIN, and default collection payment preference."
        backTo="/dashboard"
        backLabel="Back to Dashboard"
      />

      <form onSubmit={handleSaveProfile} className="space-y-4">
        <Card padding="p-6" className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#171717]">
            Profile Information
          </h2>

          {profileMessage && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              {profileMessage}
            </p>
          )}
          {profileError && (
            <p className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
              {profileError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              leftIcon={User}
            />
            <Input
              label="Mobile Number"
              value={mobile}
              onChange={(e) =>
                setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              leftIcon={Phone}
            />
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={Mail}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="default-payment"
                className="block text-sm font-semibold text-[#171717]"
              >
                Default Payment on Collection
              </label>
              <select
                id="default-payment"
                value={preferredPayment}
                onChange={(e) => setPreferredPayment(e.target.value)}
                className="w-full rounded-xl border border-[#171717]/15 bg-white px-4 py-3 text-sm text-[#171717]"
              >
                <option value="UPI">UPI (Pay on Collection)</option>
                <option value="Cash">Cash (Pay on Collection)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-[#F7F0E5] p-3.5 text-xs text-[#5C554E] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#D71920] shrink-0" aria-hidden="true" />
            <span>
              Fixed Pickup Point:{' '}
              <strong className="text-[#171717]">{BRAND_INFO.pickupLocation}</strong>
            </span>
          </div>

          <div className="flex justify-end">
            <Button type="submit">Save Profile</Button>
          </div>
        </Card>
      </form>

      <form onSubmit={handleResetMpin}>
        <Card padding="p-6" className="space-y-4">
          <h2 className="font-display text-lg font-extrabold text-[#171717] flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
            Update 4-Digit MPIN
          </h2>

          {mpinMessage && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              {mpinMessage}
            </p>
          )}
          {mpinError && (
            <p className="rounded-xl bg-[#FDE8E9] border border-[#D71920]/30 p-3 text-xs font-semibold text-[#D71920]">
              {mpinError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Current MPIN (if set)"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={currentMpin}
              onChange={(e) =>
                setCurrentMpin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
            <Input
              label="New 4-Digit MPIN"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={newMpin}
              onChange={(e) =>
                setNewMpin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
            <Input
              label="Confirm New MPIN"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={confirmMpin}
              onChange={(e) =>
                setConfirmMpin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="secondary">
              Update MPIN
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
