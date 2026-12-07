import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { Analysis } from '../../types';
import { analyzeQuality, type QualityTone } from '../../lib/quality';
import { formatPercent } from '../../lib/format';
import { cn } from '../../lib/cn';
import { Card } from '../ui/Card';

const TONE_TEXT: Record<QualityTone, string> = {
  good: 'text-human-300',
  warn: 'text-warn-400',
  bad: 'text-ai-300',
};

const TONE_BAR: Record<QualityTone, string> = {
  good: 'bg-gradient-to-r from-human-500 to-human-300',
  warn: 'bg-gradient-to-r from-warn-500 to-warn-400',
  bad: 'bg-gradient-to-r from-ai-500 to-ai-300',
};

export function QualityPanel({
  analysis,
  className,
}: {
  analysis: Analysis;
  className?: string;
}) {
  const report = analyzeQuality(analysis);
  if (!report) return null;

  const percent = Math.max(0, Math.min(1, report.score)) * 100;

  return (
    <Card className={cn('p-5 sm:p-6', className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-mist-500">
            Sample quality
          </p>
          <p className={cn('mt-1 text-lg font-semibold', TONE_TEXT[report.tone])}>
            {report.label}
          </p>
        </div>
        <span
          className={cn(
            'font-mono text-2xl font-semibold tabular-nums',
            TONE_TEXT[report.tone],
          )}
        >
          {formatPercent(report.score, 0)}
        </span>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-700 ease-out',
            TONE_BAR[report.tone],
          )}
          style={{ width: `${percent}%` }}
        />
      </div>

      <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {report.checks.map((check) => (
          <li
            key={check.label}
            className="flex items-center gap-2 text-xs text-mist-400"
          >
            {check.met ? (
              <CheckCircle2 className="size-3.5 shrink-0 text-human-400" />
            ) : (
              <XCircle className="size-3.5 shrink-0 text-mist-500" />
            )}
            <span className={cn(check.met ? 'text-mist-300' : 'text-mist-500')}>
              {check.label}
            </span>
          </li>
        ))}
      </ul>

      {report.issues.length > 0 && (
        <div className="mt-4 space-y-2">
          {report.issues.map((issue) => (
            <div
              key={issue.title}
              className={cn(
                'flex items-start gap-2 rounded-xl border p-2.5',
                issue.severity === 'bad'
                  ? 'border-ai-500/20 bg-ai-500/5'
                  : 'border-warn-500/20 bg-warn-500/5',
              )}
            >
              <AlertTriangle
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  issue.severity === 'bad' ? 'text-ai-300' : 'text-warn-400',
                )}
              />
              <div>
                <p className="text-xs font-medium text-mist-200">
                  {issue.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-mist-500">
                  {issue.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
