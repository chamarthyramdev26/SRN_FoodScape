import { useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

export function useStoreStatus() {
  const [businessStatus, setBusinessStatus] = useState(null);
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
    apiRequest('/api/store/status')
      .then((data) => {
        if (!active) return;
        setBusinessStatus(data.businessStatus || null);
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
  }, []);

  return { businessStatus, offers, announcements, contact, loading };
}
