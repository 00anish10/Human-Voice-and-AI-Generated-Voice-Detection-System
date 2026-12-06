import { NavLink, Link } from 'react-router-dom';
import {
  AudioLines,
  History,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { useSettings } from '../../context/settings-context';
import { useAuth } from '../../context/auth-context';
import { useToast } from '../../context/toast-context';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/analyze', label: 'Analyze', icon: AudioLines, end: false },
  { to: '/history', label: 'History', icon: History, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
] as const;

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { settings } = useSettings();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const liveMode = settings.mode === 'live';
  const isAdmin = user?.role === 'admin';
  const initials = user
    ? user.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : '';

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-ink-950/70 backdrop-blur-sm transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-white/5 bg-ink-900/95 backdrop-blur-xl transition-transform duration-300 ease-out lg:static lg:z-auto lg:translate-x-0 lg:bg-ink-900/30',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-3 px-5 pb-6 pt-5">
          <div className="relative flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_50%,#22d3ee)] text-white shadow-[0_10px_30px_-10px_rgba(139,92,246,0.9)]">
            <span className="absolute inset-0 rounded-xl bg-brand-400/40 blur-md" aria-hidden="true" />
            <AudioLines className="relative size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-mist-100">
              VeriVoice
            </p>
            <p className="truncate text-[11px] uppercase tracking-[0.18em] text-mist-500">
              Voice authenticity
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-mist-400 transition hover:bg-white/5 hover:text-mist-100 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3">
          <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-mist-500">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium transition',
                    isActive
                      ? 'bg-[linear-gradient(100deg,rgba(139,92,246,0.18),rgba(34,211,238,0.08))] text-brand-100'
                      : 'text-mist-400 hover:bg-white/5 hover:text-mist-100',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'absolute inset-y-2 left-0 w-0.5 rounded-full bg-[linear-gradient(180deg,#a78bfa,#22d3ee)] shadow-[0_0_12px_rgba(139,92,246,0.9)] transition-opacity',
                        isActive ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <Icon
                      className={cn(
                        'size-4 transition-colors',
                        isActive
                          ? 'text-brand-300'
                          : 'text-mist-500 group-hover:text-mist-300',
                      )}
                    />
                    {item.label}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 px-3 pb-2">
          {user ? (
            <div className="glass-card rounded-xl p-3">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-[11px] font-semibold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-mist-100">
                    {user.name}
                  </p>
                  <p className="truncate text-[11px] text-mist-500">
                    {user.email}
                  </p>
                </div>
              </div>
              {isAdmin ? (
                <Link
                  to="/admin"
                  onClick={onClose}
                  className="mt-2 flex items-center gap-2 rounded-lg border border-brand-400/20 bg-brand-500/10 px-2.5 py-1.5 text-xs font-medium text-brand-200 transition hover:bg-brand-500/15"
                >
                  <ShieldCheck className="size-3.5" />
                  Admin console
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  logout();
                  toast('Signed out.', 'info');
                  onClose();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-mist-400 transition hover:bg-white/5 hover:text-mist-100"
              >
                <LogOut className="size-3.5" />
                Sign out
              </button>
            </div>
          ) : null}

          <Link
            to="/settings"
            onClick={onClose}
            className="glass-card block rounded-xl p-3 transition hover:border-white/15"
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'size-2 rounded-full',
                  liveMode
                    ? 'animate-pulse-slow bg-human-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                    : 'bg-warn-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]',
                )}
              />
              <p className="text-xs font-medium text-mist-200">
                {liveMode ? 'Live engine' : 'Demo engine'}
              </p>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-mist-500">
              {liveMode
                ? settings.apiBaseUrl.replace(/^https?:\/\//, '')
                : 'Simulated locally. Connect a backend in settings.'}
            </p>
          </Link>
        </div>

        <div className="border-t border-white/5 px-5 py-3">
          <p className="text-[11px] text-mist-500">VeriVoice · v0.1.0</p>
        </div>
      </aside>
    </>
  );
}
