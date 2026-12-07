import { Link, useLocation } from 'react-router-dom';
import { Menu, Plus, Radio } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

function usePageMeta(pathname: string): { title: string; subtitle: string } {
  if (pathname === '/') {
    return {
      title: 'Dashboard',
      subtitle: 'Overview of your voice authenticity analyses',
    };
  }
  if (pathname === '/analyze') {
    return {
      title: 'Analyze',
      subtitle: 'Upload or record a sample to detect synthetic speech',
    };
  }
  if (pathname.startsWith('/history/')) {
    return {
      title: 'Analysis report',
      subtitle: 'Detailed acoustic breakdown and verdict',
    };
  }
  if (pathname.startsWith('/history')) {
    return {
      title: 'History',
      subtitle: 'Browse, filter and manage past analyses',
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      title: 'Settings',
      subtitle: 'Configure the engine, preferences and data',
    };
  }
  return { title: 'Page not found', subtitle: 'The page you requested does not exist' };
}

export function Topbar({ onOpenNav }: { onOpenNav: () => void }) {
  const location = useLocation();
  const meta = usePageMeta(location.pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-ink-950/60 backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenNav}
          className="rounded-lg p-2 text-mist-300 transition hover:bg-white/5 hover:text-mist-100 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-mist-100 sm:text-base">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-mist-500 sm:block">
            {meta.subtitle}
          </p>
        </div>

        <Link
          to="/settings"
          className="hidden sm:block"
          title="Connected to the live API"
        >
          <Badge variant="brand" icon={<Radio className="size-3" />}>
            Live
          </Badge>
        </Link>

        <Link to="/analyze">
          <Button size="sm" leftIcon={<Plus className="size-4" />}>
            <span className="hidden sm:inline">New analysis</span>
            <span className="sm:hidden">Analyze</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}
