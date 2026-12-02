import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { apiRequest } from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiRequest('/api/auth/me');
      setCustomer(data.customer || null);
      return data.customer || null;
    } catch {
      setCustomer(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Exchange Supabase Google OAuth session for backend HTTP-only session cookie
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.access_token) {
        try {
          const data = await apiRequest('/api/auth/google-session', {
            method: 'POST',
            body: { accessToken: session.access_token },
          });
          setCustomer(data.customer || null);
        } catch {
          // Handled in UI if needed
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const registerWithMpin = async ({ name, identifier, mpin, confirmMpin }) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name, identifier, mpin, confirmMpin },
    });
    setCustomer(data.customer);
    return data.customer;
  };

  const loginWithMpin = async ({ identifier, mpin }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { identifier, mpin },
    });
    setCustomer(data.customer);
    return data.customer;
  };

  const signInWithGoogle = async () => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Google Sign-In requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.'
      );
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) throw error;
  };

  const resetMpin = async ({ currentMpin, newMpin, confirmMpin }) => {
    return apiRequest('/api/auth/mpin/reset', {
      method: 'POST',
      body: { currentMpin, newMpin, confirmMpin },
    });
  };

  const updateProfile = async (updates) => {
    const data = await apiRequest('/api/customer/profile', {
      method: 'PATCH',
      body: updates,
    });
    setCustomer(data.customer);
    return data.customer;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      setCustomer(null);
    }
  };

  const value = {
    customer,
    loading,
    isAuthenticated: Boolean(customer),
    refreshSession,
    registerWithMpin,
    loginWithMpin,
    signInWithGoogle,
    resetMpin,
    updateProfile,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
