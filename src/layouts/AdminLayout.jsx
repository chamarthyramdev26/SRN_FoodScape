import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Clock,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AdminNotificationBell } from '../components/admin/AdminNotificationBell';
import { Badge } from '../components/common/Badge';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button } from '../components/common/Button';
import { LoadingState } from '../components/common/LoadingState';
import { useAdminAuth } from '../context/AdminAuthContext';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/menu', label: 'Menu Items', icon: UtensilsCrossed },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/offers', label: 'Offers', icon: Tag },
  { to: '/admin/hours', label: 'Hours & Counter', icon: Clock },
  { to: '/admin/announcements', label: 'Announcements', icon: Bell },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare },
  { to: '/admin/reports', label: 'Reports & CSV', icon: BarChart3 },
  { to: '/admin/restaurants', label: 'Restaurants', icon: Store },
  { to: '/admin/settings', label: 'Admin Settings', icon: Settings },
];

export function AdminLayout() {
  const {
    admin,
    loading,
    isAdminAuthenticated,
    logoutAdmin,
    restaurants,
    selectedRestaurantId,
    setSelectedRestaurantId,
  } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F0E5] p-8">
        <LoadingState label="Verifying admin session..." count={3} />
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  const visibleNav = ADMIN_NAV.filter(
    (item) => item.to !== '/admin/restaurants' || admin.isOwner
  );

  const navContent = (
    <nav className="space-y-1 px-3 py-4" aria-label="Admin navigation">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-[#D71920] text-white shadow-sm'
                  : 'text-[#F7F0E5]/80 hover:bg-white/10 hover:text-white',
              ].join(' ')
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F7F0E5] text-[#171717] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#171717] text-[#F7F0E5] shrink-0">
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <BrandLogo variant="compact" className="h-10 w-10" />
          <div>
            <p className="font-display text-base font-extrabold text-white">
              SRN ADMIN
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E9B84C]">
              Operations Portal
            </p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{navContent}</div>
        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <p className="font-bold text-white truncate">{admin.fullName}</p>
            <p className="text-[#F7F0E5]/60 truncate">{admin.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={logoutAdmin}
            className="!bg-transparent !text-white !border-white/20 hover:!border-[#D71920]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#171717] text-[#F7F0E5] flex flex-col">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-display font-extrabold text-white">SRN ADMIN</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 text-white"
                aria-label="Close admin menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
            <div className="p-4 border-t border-white/10">
              <Button variant="primary" size="sm" fullWidth onClick={logoutAdmin}>
                Sign Out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-[#171717]/10 bg-[#FCF9F4]/95 backdrop-blur-md px-4 py-3 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl border border-[#171717]/15 bg-white p-2"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Badge tone="gold">
              {admin.accountType || (admin.isOwner ? 'OWNER' : 'ADMIN')}
            </Badge>
            {restaurants.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <Store className="h-3.5 w-3.5 text-[#D71920] hidden sm:block" aria-hidden="true" />
                <select
                  aria-label="Filter by restaurant"
                  value={selectedRestaurantId}
                  onChange={(e) => setSelectedRestaurantId(e.target.value)}
                  className="rounded-xl border border-[#171717]/15 bg-white px-2.5 py-1.5 text-xs font-bold text-[#171717] max-w-[190px] truncate"
                >
                  {(admin.isOwner || restaurants.length > 1) && (
                    <option value="ALL">
                      {admin.isOwner ? 'All Restaurants' : `All Assigned (${restaurants.length})`}
                    </option>
                  )}
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              !admin.isOwner && (
                <Badge tone="nonVeg">No Restaurant Assigned</Badge>
              )
            )}
          </div>
          <div className="flex items-center gap-3">
            <AdminNotificationBell />
            <Link
              to="/home"
              className="text-xs font-bold text-[#D71920] hover:underline"
            >
              View Customer Storefront →
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
