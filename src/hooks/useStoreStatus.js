import { useEffect, useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import { apiRequest } from '../services/apiClient';

export function useStoreStatus(explicitRestaurantId = null) {
  const { selectedRestaurantId } = useRestaurant();
  const restaurantId = explicitRestaurantId || selectedRestaurantId;

  const [restaurant, setRestaurant] = useState(null);
  const [businessStatus, setBusinessStatus] = useState(null);
  const [heroConfig, setHeroConfig] = useState(null);
  const [offers, setOffers] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [contact, setContact] = useState({
    primary: '9000000000',
    secondary: null,
    isDemoContact: true,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = restaurantId ? `?restaurantId=${encodeURIComponent(restaurantId)}` : '';
    apiRequest(`/api/store/status${qs}`)
      .then((data) => {
        if (!active) return;
        setRestaurant(data.restaurant || null);
        setBusinessStatus(data.businessStatus || null);
        setHeroConfig(data.heroConfig || null);
        setOffers(data.offers || []);
        setAnnouncements(data.announcements || []);
        if (data.contact) {
          setContact(data.contact);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [restaurantId]);

  return { restaurant, businessStatus, heroConfig, offers, announcements, contact, loading };
}
