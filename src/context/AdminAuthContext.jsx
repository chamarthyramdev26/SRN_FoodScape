import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('ALL');

  const refreshRestaurants = useCallback(async (activeAdmin = admin) => {
    if (!activeAdmin) {
      setRestaurants([]);
      return [];
    }
    try {
      const data = await apiRequest('/api/admin/restaurants');
      const list = data.restaurants || [];
      setRestaurants(list);
      setSelectedRestaurantId((prev) => {
        if (activeAdmin.isOwner) {
          if (prev === 'ALL' || list.some((r) => r.id === prev)) return prev;
          return 'ALL';
        }
        if (list.length === 1) return list[0].id;
        if (prev === 'ALL' || list.some((r) => r.id === prev)) return prev;
        return list[0]?.id || 'ALL';
      });
      return list;
    } catch {
      return [];
    }
  }, [admin]);

  const refreshAdmin = useCallback(async () => {
    try {
      const data = await apiRequest('/api/admin/auth/me');
      const nextAdmin = data.admin || null;
      setAdmin(nextAdmin);
      if (nextAdmin) {
        await refreshRestaurants(nextAdmin);
      }
      return nextAdmin;
    } catch {
      setAdmin(null);
      setRestaurants([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const loginAdmin = async ({ email, password }) => {
    const data = await apiRequest('/api/admin/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setAdmin(data.admin);
    await refreshRestaurants(data.admin);
    return data.admin;
  };

  const logoutAdmin = async () => {
    try {
      await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      setAdmin(null);
      setRestaurants([]);
      setSelectedRestaurantId('ALL');
    }
  };

  const activeRestaurantParam =
    selectedRestaurantId && selectedRestaurantId !== 'ALL' ? selectedRestaurantId : null;

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        isAdminAuthenticated: Boolean(admin),
        restaurants,
        selectedRestaurantId,
        setSelectedRestaurantId,
        activeRestaurantParam,
        refreshRestaurants,
        loginAdmin,
        logoutAdmin,
        refreshAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
