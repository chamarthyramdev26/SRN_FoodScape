import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useStoreStatus } from '../../hooks/useStoreStatus';
import { BRAND_INFO } from '../../services/mockData';
import { BrandLogo } from '../common/BrandLogo';
import { ContactNumberLink } from '../common/ContactNumberLink';

export function Footer() {
  const { restaurants } = useRestaurant();
  const { restaurant, contact } = useStoreStatus();
  const pickupAddress = BRAND_INFO.pickupLocation;
  const operatingHoursLabel =
    restaurant?.openingTime && restaurant?.closingTime
      ? `${restaurant.openingTime} – ${restaurant.closingTime} IST`
      : BRAND_INFO.operatingHours;
  return (
    <footer className="bg-[#171717] text-[#F7F0E5] border-t-4 border-[#D71920] pb-20 md:pb-8">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12 items-start">
          {/* Brand */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <BrandLogo variant="compact" className="h-11 w-11 shadow-sm" />
              <div>
                <p className="font-display text-lg font-black tracking-tight text-white">
                  {BRAND_INFO.name}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E9B84C]">
                  {BRAND_INFO.acronymMeaning}
                </p>
              </div>
            </div>
            <p className="text-sm font-bold tracking-wide text-white">
              {BRAND_INFO.tagline}
            </p>
            <p className="max-w-sm text-xs text-[#F7F0E5]/70 leading-relaxed">
              Freshly pressed sugarcane juice, street-style masala mixtures, and chilled
              sodas prepared fresh for pickup at {BRAND_INFO.pickupLocation}.
            </p>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.16em] text-[#E9B84C]">
              Navigation
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#F7F0E5]/80">
              <li>
                <Link to="/home" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/menu" className="hover:text-white transition-colors">
                  Browse Menu
                </Link>
              </li>
              <li>
                <Link to="/orders/history" className="hover:text-white transition-colors">
                  Order History
                </Link>
              </li>
              <li>
                <Link to="/reviews" className="hover:text-white transition-colors">
                  Reviews
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-white transition-colors">
                  Customer Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Collection */}
          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.16em] text-[#E9B84C]">
              Collection & Contact
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#F7F0E5]/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{pickupAddress} (UPI or Cash on Collection)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[#E9B84C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{operatingHoursLabel}</span>
              </li>
              {restaurants && restaurants.length > 0 ? (
                restaurants.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#E9B84C]">{r.name}:</span>
                    <ContactNumberLink
                      number={r.contactNumber || contact.primary}
                      isDemoContact={r.isDemoContact ?? contact.isDemoContact}
                      dark
                    />
                  </li>
                ))
              ) : (
                <li className="flex items-start gap-2.5">
                  <ContactNumberLink
                    number={contact.primary}
                    isDemoContact={contact.isDemoContact}
                    dark
                  />
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F7F0E5]/55">
          <p>© {new Date().getFullYear()} SRN FOODSCAPE. All rights reserved.</p>
          <p>Snacks • Refresh • Nibbles</p>
        </div>
      </div>
    </footer>
  );
}
