import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BRAND_INFO } from '../../services/mockData';

export function Footer() {
  return (
    <footer className="bg-[#171717] text-[#F7F0E5] pb-20 md:pb-8">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          {/* Brand Summary */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D71920] font-display text-lg font-black text-white">
                SRN
              </div>
              <div>
                <p className="font-display text-xl font-extrabold tracking-tight text-white">
                  {BRAND_INFO.name}
                </p>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E9B84C]">
                  {BRAND_INFO.acronymMeaning}
                </p>
              </div>
            </div>
            <p className="max-w-md text-sm text-[#F7F0E5]/75 leading-relaxed">
              {BRAND_INFO.tagline} Freshly prepared snacks, bold refreshments, and quick
              nibbles crafted for effortless pickup at {BRAND_INFO.pickupLocation}.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E9B84C]/30 bg-[#E9B84C]/10 px-3.5 py-1.5 text-xs font-semibold text-[#E9B84C]">
              Pay via UPI or Cash on Collection • No Advance Payment
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F7F0E5]/75">
              <li>
                <Link to="/home" className="hover:text-[#E9B84C] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/menu" className="hover:text-[#E9B84C] transition-colors">
                  Browse Menu
                </Link>
              </li>
              <li>
                <Link to="/orders/track" className="hover:text-[#E9B84C] transition-colors">
                  Track Order
                </Link>
              </li>
              <li>
                <Link to="/reviews" className="hover:text-[#E9B84C] transition-colors">
                  Customer Reviews
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#E9B84C] transition-colors">
                  Customer Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact & Pickup */}
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Pickup & Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#F7F0E5]/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#D71920] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{BRAND_INFO.pickupLocation}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[#E9B84C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{BRAND_INFO.operatingHours}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-[#E9B84C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{BRAND_INFO.supportPhone}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-[#E9B84C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{BRAND_INFO.supportEmail}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7F0E5]/55">
          <p>© {new Date().getFullYear()} SRN FOODSCAPE. All rights reserved.</p>
          <p>Phase 1 Frontend Foundation • Sample data preview</p>
        </div>
      </div>
    </footer>
  );
}
