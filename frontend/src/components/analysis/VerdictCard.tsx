import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import type { Analysis } from '../../types';
import { verdictMeta } from '../../lib/verdict';
import { formatPercent } from '../../lib/format';
import { cn } from '../../lib/cn';
import { Card } from '../ui/Card';
import { ScoreGauge } from './ScoreGauge';

const VERDICT_ICONS = {
  human: ShieldCheck,
  ai: ShieldAlert,
  uncertain: ShieldQuestion,
} as const;

const ACCENT_CLASSES = {
  human: 'text-human-300',
  ai: 'text-ai-300',
  uncertain: 'text-warn-400',
} as const;

function ProbabilityRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'human' | 'ai';
}) {
  const percent = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-mist-400">{label}</span>
        <span
          className={cn(
            'font-mono tabular-nums',
            tone === 'human' ? 'text-human-300' : 'text-ai-300',
          )}
        >
          {formatPercent(value, 1)}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/5">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-700 ease-out',
            tone === 'human'
              ? 'bg-gradient-to-r from-human-500 to-human-300'
              : 'bg-gradient-to-r from-ai-500 to-ai-300',
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function VerdictCard({
  analysis,
  className,
}: {
  analysis: Analysis;
  className?: string;
}) {
  const { metrics, verdict } = analysis;
  if (!metrics || !verdict) return null;

  const Icon = VERDICT_ICONS[verdict];
  const meta = verdictMeta[verdict];

  return (
    <Card className={cn('p-5 sm:p-6', className)}>
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <ScoreGauge value={metrics.aiProbability} verdict={verdict} size={160} />

        <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <Icon className={cn('size-5', ACCENT_CLASSES[verdict])} />
            <h3
              className={cn(
                'text-lg font-semibold',
                ACCENT_CLASSES[verdict],
              )}
            >
              {meta.label}
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-mist-400">
            {meta.description}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/5 bg-ink-850/60 p-3">
              <p className="text-[11px] uppercase tracking-wide text-mist-500">
                Confidence
              </p>
              <p className="mt-1 text-lg font-semibold text-mist-100">
                {formatPercent(metrics.confidence, 0)}
              </p>
            </div>
            <div className="rounded-xl border border-white/5 bg-ink-850/60 p-3">
              <p className="text-[11px] uppercase tracking-wide text-mist-500">
                Model
              </p>
              <p className="mt-1 truncate text-sm font-medium text-mist-200">
                {analysis.modelVersion}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <ProbabilityRow
          label="Human voice"
          value={metrics.humanProbability}
          tone="human"
        />
        <ProbabilityRow
          label="AI-generated voice"
          value={metrics.aiProbability}
          tone="ai"
        />
      </div>
    </Card>
  );
}
