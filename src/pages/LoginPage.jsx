import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Smartphone } from 'lucide-react';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Input } from '../components/common/Input';
import { useAuth } from '../context/AuthContext';
import { isValidEmailOrMobile, isValidMpin } from '../utils/validators';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithMpin, signInWithGoogle } = useAuth();
  const redirectTo = location.state?.from || '/dashboard';

  const [identifier, setIdentifier] = useState('');
  const [mpin, setMpin] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidEmailOrMobile(identifier)) {
      nextErrors.identifier = 'Enter a valid 10-digit mobile number or email address.';
    }
    if (!isValidMpin(mpin)) {
      nextErrors.mpin = 'Enter your 4-digit numeric MPIN.';
    }
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await loginWithMpin({ identifier: identifier.trim(), mpin });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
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
          Welcome Back
        </h1>
        <p className="text-sm text-[#5C554E]">
          Sign in with your registered mobile number or email and 4-digit MPIN.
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
          label="4-Digit MPIN"
          type="password"
          inputMode="numeric"
          maxLength={4}
          placeholder="••••"
          value={mpin}
          onChange={(e) => setMpin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          error={errors.mpin}
          leftIcon={KeyRound}
          autoComplete="current-password"
        />

        <Button type="submit" fullWidth size="lg" disabled={submitting}>
          {submitting ? 'Signing In...' : 'Sign In with MPIN'}
        </Button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#171717]/10" />
        <span className="mx-3 text-xs font-semibold uppercase tracking-wider text-[#5C554E]">
          or
        </span>
        <div className="flex-grow border-t border-[#171717]/10" />
      </div>

      <Button variant="outline" fullWidth onClick={handleGoogleSignIn}>
        Continue with Google
      </Button>

      <p className="text-center text-sm text-[#5C554E]">
        New to SRN FOODSCAPE?{' '}
        <Link to="/register" className="font-bold text-[#D71920] hover:underline">
          Create an account
        </Link>
      </p>
    </Card>
  );
}
