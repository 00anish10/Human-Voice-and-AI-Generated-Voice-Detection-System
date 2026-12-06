import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { AnimatedBackground } from '../ui/AnimatedBackground';

export function Layout() {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen">
      <AnimatedBackground />
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Topbar onOpenNav={() => setNavOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div key={location.pathname} className="animate-page">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-white/5 px-4 py-4 text-center text-[11px] text-mist-500 sm:px-6 lg:px-8">
          <span className="text-gradient font-medium">VeriVoice</span> · Human vs
          AI voice detection · For demonstration and research use.
        </footer>
      </div>
    </div>
  );
}
