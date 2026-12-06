import type { ReactNode } from 'react';
import {
  Activity,
  AudioLines,
  BarChart3,
  Database,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { UserRole } from '../../types';
import { cn } from '../../lib/cn';
import { AnimatedBackground } from '../ui/AnimatedBackground';
import { Badge } from '../ui/Badge';

const COPY = {
  user: {
    eyebrow: 'Voice authenticity platform',
    icon: AudioLines,
    title: 'Verify the voice.\nTrust the signal.',
    description:
      'Upload or record a sample and get an instant, explainable verdict on whether a voice is human or AI-generated.',
    features: [
      {
        icon: Sparkles,
        title: 'Instant verdicts',
        text: 'Human, AI or uncertain — with a confidence score.',
      },
      {
        icon: Activity,
        title: 'Acoustic breakdown',
        text: 'Spectral, temporal and prosodic features at a glance.',
      },
      {
        icon: Database,
        title: 'Private by default',
        text: 'Demo mode keeps every sample on your device.',
      },
    ],
    stats: [
      { value: 'Real-time', label: 'Analysis' },
      { value: 'Explainable', label: 'Feature breakdown' },
      { value: 'Local-first', label: 'Demo storage' },
    ],
  },
  admin: {
    eyebrow: 'Administrator access',
    icon: ShieldCheck,
    title: 'Operate the\ndetection platform.',
    description:
      'Manage accounts and roles, monitor analyses, and keep the voice authenticity engine healthy from one console.',
    features: [
      {
        icon: Users,
        title: 'User management',
        text: 'Promote, demote and remove accounts in seconds.',
      },
      {
        icon: BarChart3,
        title: 'Platform insights',
        text: 'Track verdict distribution and detection volume.',
      },
      {
        icon: ShieldCheck,
        title: 'Role-based access',
        text: 'Administrator-only console with guarded routes.',
      },
    ],
    stats: [
      { value: 'Role-based', label: 'Access control' },
      { value: 'Live view', label: 'Analyses' },
      { value: 'Guarded', label: 'Admin routes' },
    ],
  },
} as const;

export interface AuthShellProps {
  role: UserRole;
  children: ReactNode;
}

export function AuthShell({ role, children }: AuthShellProps) {
  const copy = COPY[role];
  const isAdmin = role === 'admin';
  const Icon = copy.icon;

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      <AnimatedBackground />
      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
          <div
            className={cn(
              'pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(139,92,246,0.22),transparent_55%)]',
              isAdmin &&
                'bg-[radial-gradient(circle_at_20%_10%,rgba(34,211,238,0.2),transparent_55%)]',
            )}
            aria-hidden="true"
          />

          <div className="relative">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'relative flex size-11 items-center justify-center rounded-2xl text-white shadow-[0_12px_34px_-12px_rgba(139,92,246,0.95)]',
                  isAdmin
                    ? 'bg-[linear-gradient(135deg,#0891b2,#22d3ee_60%,#a78bfa)]'
                    : 'bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_55%,#22d3ee)]',
                )}
              >
                <span className="absolute inset-0 rounded-2xl bg-brand-400/40 blur-md" aria-hidden="true" />
                <AudioLines className="relative size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-tight text-mist-100">
                  VeriVoice
                </p>
                <p className="text-[11px] uppercase tracking-[0.18em] text-mist-500">
                  {isAdmin ? 'Admin console' : 'Voice authenticity'}
                </p>
              </div>
            </div>

            <Badge
              variant={isAdmin ? 'brand' : 'neutral'}
              className="mt-10"
              icon={<Icon className="size-3.5" />}
            >
              {copy.eyebrow}
            </Badge>

            <h1 className="mt-5 whitespace-pre-line text-4xl font-bold leading-[1.08] tracking-tight text-mist-100 xl:text-5xl">
              <span className="text-gradient">{copy.title}</span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-mist-400">
              {copy.description}
            </p>

            <ul className="mt-9 space-y-4">
              {copy.features.map((feature) => {
                const FeatureIcon = feature.icon;
                return (
                  <li key={feature.title} className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border',
                        isAdmin
                          ? 'border-aurora-400/20 bg-aurora-500/10 text-aurora-300'
                          : 'border-brand-400/20 bg-brand-500/10 text-brand-300',
                      )}
                    >
                      <FeatureIcon className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-mist-100">
                        {feature.title}
                      </p>
                      <p className="text-xs leading-relaxed text-mist-500">
                        {feature.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="relative grid grid-cols-3 gap-3 border-t border-white/5 pt-6">
            {copy.stats.map((stat) => (
              <div key={stat.label}>
                <p className="text-sm font-semibold text-mist-100">
                  {stat.value}
                </p>
                <p className="text-[11px] text-mist-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </aside>

        <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-6 flex items-center justify-center gap-2 lg:hidden">
              <div className="flex size-9 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_55%,#22d3ee)] text-white">
                <AudioLines className="size-4" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-mist-100">
                VeriVoice
                {isAdmin ? (
                  <span className="ml-1.5 text-aurora-300">Admin</span>
                ) : null}
              </span>
            </div>

            {children}

            <p className="mx-auto mt-6 max-w-xs text-center text-[11px] leading-relaxed text-mist-500">
              Prototype authentication. Accounts and sessions are stored locally
              in this browser.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
