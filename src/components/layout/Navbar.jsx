import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { MapPin, Menu, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { useStoreStatus } from '../../hooks/useStoreStatus';
import { BRAND_INFO } from '../../services/mockData';
import { BrandLogo } from '../common/BrandLogo';
import { Button } from '../common/Button';

const NAV_LINKS = [
  { to: '/home', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/orders/history', label: 'Orders' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/dashboard', label: 'Dashboard' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalItems } = useCart();
  const { isAuthenticated, customer } = useAuth();
  const { restaurants } = useRestaurant();
  const { restaurant, businessStatus } = useStoreStatus();
  const openCount = restaurants.filter((r) => r.businessStatus?.isOpen !== false).length;

  return (
    <header className="sticky top-0 z-40 border-b border-[#171717]/10 bg-[#FCF9F4]/95 backdrop-blur-md">
      {/* Compact status bar */}
      <div className="bg-[#171717] text-[#F7F0E5] px-4 py-1 text-center text-[11px] font-medium">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#E9B84C]" aria-hidden="true" />
            <strong className="text-white">{restaurant?.address || BRAND_INFO.pickupLocation}</strong>
          </span>
          <span className="text-white/30">|</span>
          <span className="text-[#E9B84C]">UPI or Cash on Collection</span>
          {(restaurants.length > 1 || businessStatus) && (
            <>
              <span className="hidden sm:inline text-white/30">|</span>
              <span
                className={
                  (restaurants.length > 1 ? openCount > 0 : businessStatus?.isOpen)
                    ? 'hidden sm:inline text-emerald-400 font-bold'
                    : 'hidden sm:inline text-[#E9B84C] font-bold'
                }
              >
                {restaurants.length > 1
                  ? openCount > 0
                    ? `${openCount} of ${restaurants.length} Kitchens Open`
                    : 'All Kitchens Closed'
                  : businessStatus?.isOpen
                  ? 'Open Now'
                  : `Closed • ${businessStatus?.nextOpeningText}`}
              </span>
            </>
          )}
        </span>
      </div>

      {/* Main compact navigation bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
        <Link
          to="/home"
          className="flex items-center gap-2.5 group"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo
            variant="compact"
            className="h-10 w-10 sm:h-11 sm:w-11 shadow-sm group-hover:scale-105 transition-transform"
          />
          <div className="leading-none">
            <span className="block font-display text-base sm:text-lg font-black tracking-tight text-[#171717]">
              SRN FOODSCAPE
            </span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-[#D71920] mt-0.5">
              Snacks • Refresh • Nibbles
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                [
                  'relative px-3.5 py-2 text-sm font-bold transition-colors',
                  isActive
                    ? 'text-[#D71920]'
                    : 'text-[#171717]/80 hover:text-[#171717]',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  {link.label}
                  {isActive && (
                    <span className="absolute inset-x-3.5 bottom-0.5 h-0.5 rounded-full bg-[#D71920]" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/cart" aria-label={`Cart with ${totalItems} items`}>
            <Button variant="outline" size="sm" className="!px-3 !py-1.5">
              <ShoppingBag className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D71920] px-1.5 text-[11px] font-bold text-white">
                {totalItems}
              </span>
            </Button>
          </Link>

          <Link
            to={isAuthenticated ? '/settings' : '/login'}
            className="hidden sm:inline-flex"
          >
            <Button variant="secondary" size="sm" className="!py-1.5">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated ? customer?.name?.split(' ')[0] || 'Profile' : 'Sign In'}
            </Button>
          </Link>

          <button
            type="button"
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[#171717]/15 bg-white p-1.5 text-[#171717]"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#171717]/10 bg-[#FCF9F4] px-4 py-3 space-y-1.5">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-3.5 py-2 text-sm font-bold transition-colors',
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
              to="/settings"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3.5 py-2 text-sm font-bold text-[#171717] hover:bg-[#EDE1CF]"
            >
              Profile & Settings
            </NavLink>
          </nav>

          {!isAuthenticated && (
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
          )}
        </div>
      )}
    </header>
  );
}
