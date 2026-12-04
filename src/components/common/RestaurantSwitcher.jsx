import { MapPin, Phone, Store } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';

export function RestaurantSwitcher({ compact = false }) {
  const { restaurants, selectedRestaurant, selectRestaurant } = useRestaurant();

  if (!restaurants || restaurants.length <= 1) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-[#171717]/10 bg-white p-3.5 sm:p-4 srn-card-shadow ${
        compact ? '' : 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 my-6'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-[#D71920]" aria-hidden="true" />
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#171717]">
            Choose Restaurant ({restaurants.length} Active)
          </p>
        </div>
        {selectedRestaurant?.contactNumber && (
          <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#5C554E]">
            <Phone className="h-3 w-3 text-[#D71920]" aria-hidden="true" />
            {selectedRestaurant.contactNumber}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {restaurants.map((r) => {
          const isSelected = selectedRestaurant?.id === r.id;
          const isOpen = r.businessStatus?.isOpen !== false;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => selectRestaurant(r.id)}
              className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-[#D71920] bg-[#FDE8E9]/45 ring-2 ring-[#D71920]/20'
                  : 'border-[#171717]/10 bg-[#FCF9F4] hover:border-[#D71920]/40'
              }`}
            >
              <img
                src={r.logoUrl || '/srn-logo-circle.png'}
                alt={r.name}
                className="h-11 w-11 rounded-full object-cover border border-[#171717]/10 shrink-0 bg-black"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display text-sm font-extrabold text-[#171717] truncate">
                    {r.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      isOpen
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#FEE2E2] text-[#B91C1C]'
                    }`}
                  >
                    {isOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#5C554E] truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-[#D71920]" aria-hidden="true" />
                  <span className="truncate">{r.address || 'VIT-AP Main Gate'}</span>
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
