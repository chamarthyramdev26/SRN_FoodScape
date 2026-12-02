import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BRAND_INFO } from '../services/mockData';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#F7F0E5] srn-ivory-pattern flex flex-col justify-between p-4 sm:p-8">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <Link
          to="/home"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#171717] hover:text-[#D71920] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Storefront
        </Link>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#5C554E] border border-[#171717]/10">
          <ShieldCheck className="h-3.5 w-3.5 text-[#D71920]" aria-hidden="true" />
          Phase 1 UI
        </span>
      </div>

      <main className="mx-auto w-full max-w-md my-8">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-flex flex-col items-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D71920] font-display text-xl font-black text-white shadow-md">
              SRN
            </div>
            <span className="font-display text-2xl font-black tracking-tight text-[#171717]">
              {BRAND_INFO.name}
            </span>
          </Link>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-[#D71920]">
            {BRAND_INFO.acronymMeaning}
          </p>
        </div>

        <Outlet />
      </main>

      <footer className="text-center text-xs text-[#5C554E]">
        Pickup at {BRAND_INFO.pickupLocation} • Pay via UPI or Cash on Collection
      </footer>
    </div>
  );
}
