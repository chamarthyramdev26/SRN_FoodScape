import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { CinematicIntro } from '../components/common/CinematicIntro';
import { LoadingState } from '../components/common/LoadingState';
import { MainLayout } from '../layouts/MainLayout';
import { HomePage } from '../pages/HomePage';

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] })));

// Secondary customer layouts & pages (code-split)
const AuthLayout = lazyNamed(() => import('../layouts/AuthLayout'), 'AuthLayout');
const WelcomePage = lazyNamed(() => import('../pages/WelcomePage'), 'WelcomePage');
const LoginPage = lazyNamed(() => import('../pages/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('../pages/RegisterPage'), 'RegisterPage');
const MenuPage = lazyNamed(() => import('../pages/MenuPage'), 'MenuPage');
const ProductDetailPage = lazyNamed(
  () => import('../pages/ProductDetailPage'),
  'ProductDetailPage'
);
const CartPage = lazyNamed(() => import('../pages/CartPage'), 'CartPage');
const CheckoutPage = lazyNamed(() => import('../pages/CheckoutPage'), 'CheckoutPage');
const OrderSuccessPage = lazyNamed(
  () => import('../pages/OrderSuccessPage'),
  'OrderSuccessPage'
);
const DashboardPage = lazyNamed(() => import('../pages/DashboardPage'), 'DashboardPage');
const OrderHistoryPage = lazyNamed(
  () => import('../pages/OrderHistoryPage'),
  'OrderHistoryPage'
);
const ReviewsPage = lazyNamed(() => import('../pages/ReviewsPage'), 'ReviewsPage');
const AccountSettingsPage = lazyNamed(
  () => import('../pages/AccountSettingsPage'),
  'AccountSettingsPage'
);
const NotFoundPage = lazyNamed(() => import('../pages/NotFoundPage'), 'NotFoundPage');

// Admin portal layout & pages (split completely from customer storefront bundle)
const AdminLayout = lazyNamed(() => import('../layouts/AdminLayout'), 'AdminLayout');
const AdminLoginPage = lazyNamed(
  () => import('../pages/admin/AdminLoginPage'),
  'AdminLoginPage'
);
const AdminDashboardPage = lazyNamed(
  () => import('../pages/admin/AdminDashboardPage'),
  'AdminDashboardPage'
);
const AdminOrdersPage = lazyNamed(
  () => import('../pages/admin/AdminOrdersPage'),
  'AdminOrdersPage'
);
const AdminMenuPage = lazyNamed(
  () => import('../pages/admin/AdminMenuPage'),
  'AdminMenuPage'
);
const AdminCategoriesPage = lazyNamed(
  () => import('../pages/admin/AdminCategoriesPage'),
  'AdminCategoriesPage'
);
const AdminCustomersPage = lazyNamed(
  () => import('../pages/admin/AdminCustomersPage'),
  'AdminCustomersPage'
);
const AdminOffersPage = lazyNamed(
  () => import('../pages/admin/AdminOffersPage'),
  'AdminOffersPage'
);
const AdminHoursPage = lazyNamed(
  () => import('../pages/admin/AdminHoursPage'),
  'AdminHoursPage'
);
const AdminAnnouncementsPage = lazyNamed(
  () => import('../pages/admin/AdminAnnouncementsPage'),
  'AdminAnnouncementsPage'
);
const AdminReviewsPage = lazyNamed(
  () => import('../pages/admin/AdminReviewsPage'),
  'AdminReviewsPage'
);
const AdminReportsPage = lazyNamed(
  () => import('../pages/admin/AdminReportsPage'),
  'AdminReportsPage'
);
const AdminRestaurantsPage = lazyNamed(
  () => import('../pages/admin/AdminRestaurantsPage'),
  'AdminRestaurantsPage'
);
const AdminSettingsPage = lazyNamed(
  () => import('../pages/admin/AdminSettingsPage'),
  'AdminSettingsPage'
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <LoadingState label="Loading page..." count={2} />
    </div>
  );
}

export function AppRoutes() {
  const { pathname } = useLocation();
  const showCustomerIntro = !pathname.startsWith('/admin');

  return (
    <>
      <ScrollToTop />
      {showCustomerIntro && <CinematicIntro />}
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* 1. Welcome Page */}
          <Route path="/welcome" element={<WelcomePage />} />

          {/* 2 & 3. Customer Authentication Pages */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Admin Portal Authentication & Protected Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="menu" element={<AdminMenuPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="offers" element={<AdminOffersPage />} />
            <Route path="hours" element={<AdminHoursPage />} />
            <Route path="announcements" element={<AdminAnnouncementsPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="restaurants" element={<AdminRestaurantsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          {/* 4 - 14. Customer Storefront & Account Pages */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/menu/:productId" element={<ProductDetailPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-success" element={<OrderSuccessPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/orders/history" element={<OrderHistoryPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/settings" element={<AccountSettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
