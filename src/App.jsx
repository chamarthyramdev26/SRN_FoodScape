import { MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { RestaurantProvider } from './context/RestaurantContext';
import { AppRoutes } from './routes/AppRoutes';

function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AdminAuthProvider>
          <AuthProvider>
            <RestaurantProvider>
              <CartProvider>
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </CartProvider>
            </RestaurantProvider>
          </AuthProvider>
        </AdminAuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
