import { motion } from 'framer-motion';
import { ArrowRight, Clock, MapPin, Store, Truck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRestaurant } from '../../context/RestaurantContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export function RestaurantSwitcher({ compact = false }) {
  const { restaurants, selectedRestaurant, selectRestaurant } = useRestaurant();
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  if (!restaurants || restaurants.length <= 1) {
    return null;
  }

  const handleSelectRestaurant = (restaurantId) => {
    selectRestaurant(restaurantId);
    if (location.pathname !== '/menu') {
      navigate('/menu');
    }
  };

  const primaryLocation =
    selectedRestaurant?.address || restaurants[0]?.address || 'VIT-AP Main Gate';

  return (
    <section
      aria-label="Kitchens and Restaurants"
      className={
        compact
          ? 'space-y-4'
          : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 my-8 space-y-5'
      }
    >
      {/* Editorial Section Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Store className="h-5 w-5 text-[#D71920]" aria-hidden="true" />
          <h2 className="font-display text-2xl sm:text-3xl font-black text-[#171717]">
            Kitchens near campus
          </h2>
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#5C554E]">
          <MapPin className="h-3.5 w-3.5 text-[#D71920] shrink-0" aria-hidden="true" />
          <span>
            Pickup &amp; ordering at <strong className="text-[#171717]">{primaryLocation}</strong> · {restaurants.length} kitchens
          </span>
        </p>
      </div>

      {/* Rectangular Editorial Restaurant Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {restaurants.map((r, idx) => {
          const isSelected = selectedRestaurant?.id === r.id;
          const isOpen = r.businessStatus?.isOpen !== false;
          const coverSrc = r.coverImageUrl || r.logoUrl || '/srn-logo-circle.png';
          const categoriesList = Array.isArray(r.categories)
            ? r.categories
            : Array.isArray(r.cuisines)
            ? r.cuisines
            : typeof r.cuisine === 'string' && r.cuisine.trim()
            ? r.cuisine.split(',').map((c) => c.trim()).filter(Boolean)
            : [];
          const deliveryTime = r.estimatedDeliveryTime || r.deliveryTime || null;
          const deliveryInfo = r.deliveryInfo || null;

          return (
            <motion.article
              key={r.id}
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: prefersReduced ? 0 : idx * 0.05 }}
              onClick={() => handleSelectRestaurant(r.id)}
              className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-300 cursor-pointer srn-card-shadow ${
                isSelected
                  ? 'border-[#D71920] ring-2 ring-[#D71920]/25'
                  : 'border-[#171717]/10 hover:border-[#D71920]/45 hover:-translate-y-0.5'
              }`}
            >
              {/* Rectangular Landscape Cover Image */}
              <div className="relative p-2.5 pb-0">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#171717]">
                  <img
                    src={coverSrc}
                    alt={r.name}
                    loading="lazy"
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                      !isOpen ? 'grayscale opacity-80' : ''
                    }`}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/20"
                    aria-hidden="true"
                  />

                  {/* Top-Center Floating Status Pill */}
                  <div className="absolute top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#171717] shadow-sm backdrop-blur-sm">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isOpen ? 'bg-[#15803D]' : 'bg-[#8A8178]'
                        }`}
                        aria-hidden="true"
                      />
                      {isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>

                  {/* Selected Badge (top-left, subtle) */}
                  {isSelected && (
                    <span className="absolute top-3 left-3 rounded-lg bg-[#D71920] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                      Selected
                    </span>
                  )}
                </div>

                {/* Centered Overlapping Restaurant Name Pill */}
                <div className="relative z-10 -mt-5 flex justify-center px-3">
                  <div
                    className={`max-w-full rounded-xl px-5 py-2 text-center shadow-md transition-colors ${
                      isOpen
                        ? 'bg-[#D71920] text-white group-hover:bg-[#B7141A]'
                        : 'bg-[#171717] text-[#F7F0E5]'
                    }`}
                  >
                    <h3 className="font-display text-base sm:text-lg font-black tracking-tight truncate">
                      {r.name}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Centered Editorial Body */}
              <div className="flex flex-1 flex-col items-center text-center px-5 pt-3.5 pb-4 space-y-2">
                {r.description && (
                  <p className="text-xs sm:text-sm text-[#5C554E] line-clamp-2 leading-relaxed">
                    {r.description}
                  </p>
                )}

                {categoriesList.length > 0 && (
                  <p className="text-xs font-bold text-[#9A6B12]">
                    {categoriesList.slice(0, 4).join(' · ')}
                  </p>
                )}

                {(deliveryTime || deliveryInfo) && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C554E]">
                    <Truck className="h-3.5 w-3.5 text-[#D71920] shrink-0" aria-hidden="true" />
                    <span>{[deliveryInfo, deliveryTime].filter(Boolean).join(' · ')}</span>
                  </p>
                )}
              </div>

              {/* Clean Footer Divider & Status / Explore Action */}
              <div className="flex items-center justify-between gap-2 border-t border-[#171717]/10 bg-[#FCF9F4]/60 px-4 py-3 text-xs">
                {!isOpen ? (
                  <span className="font-semibold text-[#171717]">
                    Closed right now · Menu still browsable
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C554E]">
                    <Clock className="h-3.5 w-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                    {r.openingTime || '09:00'} – {r.closingTime || '22:00'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectRestaurant(r.id);
                  }}
                  className="inline-flex items-center gap-1 shrink-0 font-extrabold text-[#D71920] hover:underline cursor-pointer"
                >
                  <span>{isSelected ? 'Viewing' : 'Explore Menu'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
