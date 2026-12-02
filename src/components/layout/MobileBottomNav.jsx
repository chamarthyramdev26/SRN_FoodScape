import { NavLink } from 'react-router-dom';
import { History, Home, ShoppingBag, User, UtensilsCrossed } from 'lucide-react';
import { useCart } from '../../context/CartContext';

const MOBILE_TABS = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/menu', label: 'Menu', icon: UtensilsCrossed },
  { to: '/cart', label: 'Cart', icon: ShoppingBag, showBadge: true },
  { to: '/orders/history', label: 'Orders', icon: History },
  { to: '/dashboard', label: 'Account', icon: User },
];

export function MobileBottomNav() {
  const { totalItems } = useCart();

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-[#171717]/10 bg-[#FCF9F4]/95 backdrop-blur-md px-2 py-1.5"
      aria-label="Mobile bottom navigation"
    >
      <div className="grid grid-cols-5 gap-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                [
                  'relative flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-semibold transition-colors',
                  isActive ? 'text-[#D71920]' : 'text-[#5C554E]',
                ].join(' ')
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {tab.showBadge && totalItems > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D71920] px-1 text-[10px] font-bold text-white">
                    {totalItems}
                  </span>
                )}
              </div>
              <span className="mt-0.5">{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
