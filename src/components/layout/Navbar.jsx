import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  MapPin,
  Menu,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { BRAND_INFO } from '../../services/mockData';
import { Button } from '../common/Button';

const NAV_LINKS = [
  { to: '/home', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/orders/track', label: 'Track Order' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/dashboard', label: 'Dashboard' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalItems } = useCart();
  const { isAuthenticated, customer } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-[#171717]/10 bg-[#FCF9F4]/95 backdrop-blur-md">
      {/* Top pickup announcement strip */}
      <div className="bg-[#171717] text-[#F7F0E5] px-4 py-1.5 text-center text-xs font-medium">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#E9B84C]" aria-hidden="true" />
          <span>
            Pickup Point: <strong className="text-white">{BRAND_INFO.pickupLocation}</strong>
          </span>
          <span className="hidden sm:inline text-[#F7F0E5]/60">•</span>
          <span className="hidden sm:inline text-[#E9B84C]">
            Pay via UPI or Cash on Collection
          </span>
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/home"
          className="flex items-center gap-3 group"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D71920] text-white font-display font-black text-lg tracking-tight shadow-sm group-hover:scale-105 transition-transform">
            SRN
          </div>
          <div className="leading-tight">
            <span className="block font-display text-lg font-extrabold tracking-tight text-[#171717]">
              SRN FOODSCAPE
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#D71920]">
              Snacks • Refresh • Nibbles
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                [
                  'rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-[#D71920] text-white'
                    : 'text-[#171717] hover:bg-[#EDE1CF]/70',
                ].join(' ')
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2.5">
          <Link to="/cart" className="relative" aria-label={`Cart with ${totalItems} items`}>
            <Button variant="outline" size="sm" className="!px-3.5">
              <ShoppingBag className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D71920] px-1.5 text-[11px] font-bold text-white">
                {totalItems}
              </span>
            </Button>
          </Link>

          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="hidden sm:inline-flex">
            <Button variant="secondary" size="sm">
              <User className="h-4 w-4" aria-hidden="true" />
              {isAuthenticated ? customer?.name?.split(' ')[0] || 'Account' : 'Sign In'}
            </Button>
          </Link>

          <button
            type="button"
            className="inline-flex md:hidden items-center justify-center rounded-xl border border-[#171717]/15 bg-white p-2 text-[#171717]"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#171717]/10 bg-[#FCF9F4] px-4 py-4 space-y-2">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [
                    'rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-[#D71920] text-white'
                      : 'text-[#171717] hover:bg-[#EDE1CF]',
                  ].join(' ')
                }
              >
                {link.label}
              </NavLink>
            ))}
            <NavLink
              to="/orders/history"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#EDE1CF]"
            >
              Order History
            </NavLink>
            <NavLink
              to="/settings"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#EDE1CF]"
            >
              Account Settings
            </NavLink>
          </nav>

          <div className="pt-2 border-t border-[#171717]/10 flex gap-2">
            <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
              <Button variant="secondary" fullWidth size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
              <Button variant="primary" fullWidth size="sm">
                Register
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
