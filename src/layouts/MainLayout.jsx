import { Outlet } from 'react-router-dom';
import { AnnouncementBar } from '../components/common/AnnouncementBar';
import { FloatingCartButton } from '../components/common/FloatingCartButton';
import { Footer } from '../components/layout/Footer';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { Navbar } from '../components/layout/Navbar';

export function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F0E5] text-[#171717]">
      <Navbar />
      <AnnouncementBar />
      <main className="flex-1 pb-24 md:pb-16">
        <Outlet />
      </main>
      <Footer />
      <FloatingCartButton />
      <MobileBottomNav />
    </div>
  );
}
