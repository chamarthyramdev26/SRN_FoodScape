import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Smartphone, User } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { useAuth } from '../context/AuthContext';
import { isValidEmailOrMobile, isValidMpin, isValidName } from '../utils/validators';

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerWithMpin, signInWithGoogle } = useAuth();

  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [mpin, setMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidName(name)) {
      nextErrors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!isValidEmailOrMobile(identifier)) {
      nextErrors.identifier = 'Enter a valid 10-digit mobile number or email address.';
    }
    if (!isValidMpin(mpin)) {
      nextErrors.mpin = 'Choose a 4-digit numeric MPIN.';
    }
    if (mpin !== confirmMpin) {
      nextErrors.confirmMpin = 'MPIN and confirmation do not match.';
    }
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await registerWithMpin({
        name: name.trim(),
        identifier: identifier.trim(),
        mpin,
        confirmMpin,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setServerError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setServerError(err.message || 'Google Sign-In failed.');
    }
  };

  return (
    <Card padding="p-6 sm:p-8" className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-extrabold text-[#171717]">
          Create Account
        </h1>
        <p className="text-sm text-[#5C554E]">
          Register with your mobile number or email and set a 4-digit MPIN.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-[#D71920]/30 bg-[#FDE8E9] p-3.5 text-xs font-semibold text-[#D71920]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Full Name"
          type="text"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          leftIcon={User}
          autoComplete="name"
        />

        <Input
          label="Mobile Number or Email"
          type="text"
          placeholder="9876543210 or name@vitap.ac.in"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={errors.identifier}
          leftIcon={Smartphone}
          autoComplete="username"
        />

        <Input
          label="Create 4-Digit MPIN"
          type="password"
          inputMode="numeric"
          maxLength={4}
          placeholder="••••"
          hint="4 digits used for quick future sign-in"
          value={mpin}
          onChange={(e) => setMpin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          error={errors.mpin}
          leftIcon={KeyRound}
          autoComplete="new-password"
        />

        <Input
          label="Confirm 4-Digit MPIN"
          type="password"
          inputMode="numeric"
          maxLength={4}
          placeholder="••••"
          value={confirmMpin}
          onChange={(e) => setConfirmMpin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          error={errors.confirmMpin}
          leftIcon={KeyRound}
          autoComplete="new-password"
        />

        <Button type="submit" fullWidth size="lg" disabled={submitting}>
          {submitting ? 'Creating Account...' : 'Register Account'}
        </Button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#171717]/10" />
        <span className="mx-3 text-xs font-semibold uppercase tracking-wider text-[#5C554E]">
          or
        </span>
        <div className="flex-grow border-t border-[#171717]/10" />
      </div>

      <Button variant="outline" fullWidth onClick={handleGoogleSignUp}>
        Sign up with Google
      </Button>

      <p className="text-center text-sm text-[#5C554E]">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-[#D71920] hover:underline">
          Sign In
        </Link>
      </p>
    </Card>
  );
}
