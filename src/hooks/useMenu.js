import { useEffect, useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import { apiRequest } from '../services/apiClient';

export function useMenu(explicitRestaurantId = null) {
  const { selectedRestaurantId } = useRestaurant();
  const restaurantId = explicitRestaurantId || selectedRestaurantId;

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = restaurantId ? `?restaurantId=${encodeURIComponent(restaurantId)}` : '';
    apiRequest(`/api/menu${qs}`)
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setProducts(data.products || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load menu from backend.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [restaurantId]);

  return { categories, products, loading, error, restaurantId };
}
