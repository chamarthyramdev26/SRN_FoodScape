import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { CinematicIntro } from '../components/common/CinematicIntro';
import { AdminLayout } from '../layouts/AdminLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { MainLayout } from '../layouts/MainLayout';
import { AccountSettingsPage } from '../pages/AccountSettingsPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { DashboardPage } from '../pages/DashboardPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { MenuPage } from '../pages/MenuPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrderHistoryPage } from '../pages/OrderHistoryPage';
import { OrderSuccessPage } from '../pages/OrderSuccessPage';
import { ProductDetailPage } from '../pages/ProductDetailPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ReviewsPage } from '../pages/ReviewsPage';
import { WelcomePage } from '../pages/WelcomePage';
import { AdminAnnouncementsPage } from '../pages/admin/AdminAnnouncementsPage';
import { AdminCategoriesPage } from '../pages/admin/AdminCategoriesPage';
import { AdminCustomersPage } from '../pages/admin/AdminCustomersPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminHoursPage } from '../pages/admin/AdminHoursPage';
import { AdminLoginPage } from '../pages/admin/AdminLoginPage';
import { AdminMenuPage } from '../pages/admin/AdminMenuPage';
import { AdminOffersPage } from '../pages/admin/AdminOffersPage';
import { AdminOrdersPage } from '../pages/admin/AdminOrdersPage';
import { AdminReportsPage } from '../pages/admin/AdminReportsPage';
import { AdminRestaurantsPage } from '../pages/admin/AdminRestaurantsPage';
import { AdminReviewsPage } from '../pages/admin/AdminReviewsPage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  const { pathname } = useLocation();
  const showCustomerIntro = !pathname.startsWith('/admin');

  return (
    <>
      <ScrollToTop />
      {showCustomerIntro && <CinematicIntro />}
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
    </>
  );
}
