import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/apiClient';

const RestaurantContext = createContext(null);
const SELECTED_RESTAURANT_KEY = 'srn_selected_restaurant_id';

export function RestaurantProvider({ children }) {
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState(() => {
    try {
      return localStorage.getItem(SELECTED_RESTAURANT_KEY) || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const loadRestaurants = useCallback(async () => {
    try {
      const data = await apiRequest('/api/store/restaurants');
      const list = data.restaurants || [];
      setRestaurants(list);

      setSelectedRestaurantId((prev) => {
        const stillValid = list.find((r) => r.id === prev);
        const nextId = stillValid ? stillValid.id : list[0]?.id || null;
        try {
          if (nextId) localStorage.setItem(SELECTED_RESTAURANT_KEY, nextId);
        } catch {
          // ignore storage errors
        }
        return nextId;
      });
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  const selectRestaurant = useCallback((id) => {
    setSelectedRestaurantId(id);
    try {
      if (id) localStorage.setItem(SELECTED_RESTAURANT_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === selectedRestaurantId) || restaurants[0] || null,
    [restaurants, selectedRestaurantId]
  );

  const value = {
    restaurants,
    selectedRestaurant,
    selectedRestaurantId: selectedRestaurant?.id || selectedRestaurantId,
    selectRestaurant,
    loading,
    refreshRestaurants: loadRestaurants,
  };

  return (
    <RestaurantContext.Provider value={value}>{children}</RestaurantContext.Provider>
  );
}

export function useRestaurant() {
  const ctx = useContext(RestaurantContext);
  if (!ctx) {
    return {
      restaurants: [],
      selectedRestaurant: null,
      selectedRestaurantId: null,
      selectRestaurant: () => {},
      loading: false,
      refreshRestaurants: async () => {},
    };
  }
  return ctx;
}
