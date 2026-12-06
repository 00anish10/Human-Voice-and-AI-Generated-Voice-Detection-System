import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  AudioLines,
  Bot,
  ChevronRight,
  FlaskConical,
  Gauge,
  History,
  Plus,
  Settings,
  Sparkles,
  Upload,
  User,
  Waves,
} from 'lucide-react';
import { useAnalyses } from '../context/analyses-context';
import { useSettings } from '../context/settings-context';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { Reveal } from '../components/ui/Reveal';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { AnalysisRow } from '../components/analysis/AnalysisRow';
import { formatPercent } from '../lib/format';
import { cn } from '../lib/cn';

const STAT_TONES = {
  brand: {
    icon: 'text-brand-300',
    wrap: 'border-brand-500/20 bg-brand-500/10',
  },
  human: {
    icon: 'text-human-300',
    wrap: 'border-human-500/20 bg-human-500/10',
  },
  ai: {
    icon: 'text-ai-300',
    wrap: 'border-ai-500/20 bg-ai-500/10',
  },
  warn: {
    icon: 'text-warn-400',
    wrap: 'border-warn-500/20 bg-warn-500/10',
  },
} as const;

const STEPS = [
  {
    icon: Upload,
    title: 'Upload or record',
    description:
      'Add a WAV, MP3, M4A or FLAC file, or capture a sample with your microphone.',
  },
  {
    icon: Waves,
    title: 'Acoustic analysis',
    description:
      'The detector extracts spectral, temporal and prosodic features from the sample.',
  },
  {
    icon: Gauge,
    title: 'Get a verdict',
    description:
      'Review the human vs AI likelihood, confidence and a full feature breakdown.',
  },
];

export default function DashboardPage() {
  const { analyses, stats, loading } = useAnalyses();
  const { settings } = useSettings();

  const recent = analyses.slice(0, 5);
  const total = stats.total;

  const statCards = [
    {
      label: 'Total analyses',
      value: String(stats.total),
      numeric: stats.total,
      icon: AudioLines,
      tone: 'brand' as const,
    },
    {
      label: 'Human voices',
      value: String(stats.human),
      numeric: stats.human,
      icon: User,
      tone: 'human' as const,
    },
    {
      label: 'AI-generated',
      value: String(stats.ai),
      numeric: stats.ai,
      icon: Bot,
      tone: 'ai' as const,
    },
    {
      label: 'Avg. confidence',
      value: total > 0 ? formatPercent(stats.avgConfidence, 0) : '—',
      numeric: undefined as number | undefined,
      icon: Gauge,
      tone: 'warn' as const,
    },
  ];

  const segments = [
    { key: 'human', label: 'Human', value: stats.human, color: 'bg-human-400' },
    {
      key: 'uncertain',
      label: 'Uncertain',
      value: stats.uncertain,
      color: 'bg-warn-400',
    },
    { key: 'ai', label: 'AI', value: stats.ai, color: 'bg-ai-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-gradient text-xl font-semibold tracking-tight sm:text-2xl">
              Voice authenticity overview
            </h2>
            <Badge variant="brand">{loading ? 'Syncing' : 'Up to date'}</Badge>
          </div>
          <p className="mt-1 text-sm text-mist-400">
            Track how your samples are classified and jump into a new analysis.
          </p>
        </div>
        <Link to="/analyze">
          <Button leftIcon={<Plus className="size-4" />}>New analysis</Button>
        </Link>
      </div>

      {settings.mode === 'demo' ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-warn-500/20 bg-warn-500/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-warn-500/15 text-warn-400">
              <FlaskConical className="size-4" />
            </div>
            <div>
              <p className="text-sm font-medium text-mist-100">Demo engine active</p>
              <p className="text-xs text-mist-400">
                Analyses are simulated in your browser. Connect the Fastify
                backend to run real inference.
              </p>
            </div>
          </div>
          <Link to="/settings" className="shrink-0">
            <Button variant="outline" size="sm" rightIcon={<ChevronRight className="size-4" />}>
              Configure
            </Button>
          </Link>
        </div>
      ) : null}

      <Reveal>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            const tone = STAT_TONES[card.tone];
            return (
              <Card
                key={card.label}
                interactive
                className="group relative overflow-hidden p-4"
              >
                <div className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-brand-500/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
                <div
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border',
                    tone.wrap,
                  )}
                >
                  <Icon className={cn('size-4', tone.icon)} />
                </div>
                <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-mist-100">
                  {loading && card.label === 'Total analyses' ? (
                    <Spinner className="size-5" />
                  ) : card.numeric !== undefined ? (
                    <AnimatedNumber value={card.numeric} />
                  ) : (
                    card.value
                  )}
                </p>
                <p className="mt-0.5 text-xs text-mist-500">{card.label}</p>
              </Card>
            );
          })}
        </div>
      </Reveal>

      <Reveal delay={80}>
        <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <History className="size-4 text-mist-500" />
              <h3 className="text-sm font-medium text-mist-100">Recent analyses</h3>
            </div>
            <Link
              to="/history"
              className="flex items-center gap-1 text-xs font-medium text-brand-300 transition hover:text-brand-200"
            >
              View all <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          {loading && recent.length === 0 ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex animate-pulse items-center gap-3">
                  <div className="size-10 rounded-xl bg-white/5" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-1/2 rounded bg-white/5" />
                    <div className="h-2.5 w-1/3 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="size-6" />}
              title="No analyses yet"
              description="Run your first voice sample through the detector to see a verdict here."
              action={
                <Link to="/analyze">
                  <Button size="sm" leftIcon={<Plus className="size-4" />}>
                    Start an analysis
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-white/5">
              {recent.map((analysis) => (
                <AnalysisRow key={analysis.id} analysis={analysis} compact />
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-medium text-mist-100">Verdict distribution</h3>
            <p className="mt-0.5 text-xs text-mist-500">
              Across {stats.total} completed {stats.total === 1 ? 'analysis' : 'analyses'}
            </p>

            <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/5">
              {total > 0
                ? segments.map((segment) => (
                    <div
                      key={segment.key}
                      className={segment.color}
                      style={{ width: `${(segment.value / total) * 100}%` }}
                      title={`${segment.label}: ${segment.value}`}
                    />
                  ))
                : null}
            </div>

            <ul className="mt-4 space-y-2.5">
              {segments.map((segment) => (
                <li key={segment.key} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-mist-400">
                    <span className={cn('size-2 rounded-full', segment.color)} />
                    {segment.label}
                  </span>
                  <span className="tabular-nums text-mist-200">
                    {segment.value}
                    <span className="ml-1.5 text-xs text-mist-500">
                      {total > 0
                        ? `· ${Math.round((segment.value / total) * 100)}%`
                        : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 rounded-xl border border-white/5 bg-ink-850/50 p-3">
              <p className="text-[11px] uppercase tracking-wide text-mist-500">
                Average AI likelihood
              </p>
              <div className="mt-1 flex items-end justify-between">
                <p className="text-lg font-semibold tabular-nums text-mist-100">
                  {total > 0 ? formatPercent(stats.avgAiProbability, 0) : '—'}
                </p>
                <Sparkles className="size-4 text-ai-300" />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-medium text-mist-100">Quick actions</h3>
            <div className="mt-3 space-y-1.5">
              <Link
                to="/analyze"
                className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm text-mist-300 transition hover:bg-white/5 hover:text-mist-100"
              >
                <AudioLines className="size-4 text-brand-300" />
                Analyze a sample
                <ChevronRight className="ml-auto size-4 text-mist-600" />
              </Link>
              <Link
                to="/history"
                className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm text-mist-300 transition hover:bg-white/5 hover:text-mist-100"
              >
                <History className="size-4 text-human-300" />
                Browse history
                <ChevronRight className="ml-auto size-4 text-mist-600" />
              </Link>
              <Link
                to="/settings"
                className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm text-mist-300 transition hover:bg-white/5 hover:text-mist-100"
              >
                <Settings className="size-4 text-warn-400" />
                Engine settings
                <ChevronRight className="ml-auto size-4 text-mist-600" />
              </Link>
            </div>
          </Card>
        </div>
        </div>
      </Reveal>

      <Reveal delay={160}>
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-brand-300" />
            <h3 className="text-sm font-medium text-mist-100">
              How detection works
            </h3>
          </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="rounded-xl border border-white/5 bg-ink-850/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-brand-500/20 bg-brand-500/10 text-brand-300">
                    <Icon className="size-4" />
                  </div>
                  <span className="font-mono text-xs text-mist-600">
                    0{index + 1}
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium text-mist-100">
                  {step.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-mist-500">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
        </Card>
      </Reveal>
    </div>
  );
}
