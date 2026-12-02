import { useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

export function useMenu() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest('/api/menu')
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
  }, []);

  return { categories, products, loading, error };
}
