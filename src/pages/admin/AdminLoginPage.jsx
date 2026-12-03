import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { useAdminAuth } from '../../context/AdminAuthContext';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { isAdminAuthenticated, loginAdmin } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAdminAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginAdmin({ email: email.trim(), password });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid administrator credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#171717] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-32 h-32">
            <BrandLogo variant="full" className="h-full w-full shadow-lg" />
          </div>
          <h1 className="font-display text-2xl font-black text-white">
            SRN FOODSCAPE ADMIN
          </h1>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E9B84C]">
            Protected Operations Portal
          </p>
        </div>

        <Card padding="p-6 sm:p-8" className="space-y-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5C554E]">
            <ShieldCheck className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
            <span>Authorized SRN FOODSCAPE admins only. No public registration.</span>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#D71920]/30 bg-[#FDE8E9] p-3 text-xs font-semibold text-[#D71920]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Administrator Email"
              type="email"
              placeholder="admin@srnfoodscape.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={Mail}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={Lock}
              required
            />
            <Button type="submit" fullWidth size="lg" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Sign In to Admin Portal'}
            </Button>
          </form>
        </Card>

        <div className="text-center">
          <Link to="/home" className="text-xs text-[#F7F0E5]/70 hover:text-[#E9B84C]">
            ← Return to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
