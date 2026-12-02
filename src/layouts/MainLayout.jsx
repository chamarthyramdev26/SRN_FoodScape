import { Outlet } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { Navbar } from '../components/layout/Navbar';

export function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5] text-[#171717]">
      <Navbar />
      <main className="flex-1 pb-20 md:pb-12">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
