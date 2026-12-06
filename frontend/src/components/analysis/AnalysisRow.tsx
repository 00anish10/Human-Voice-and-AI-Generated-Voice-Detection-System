import { Link } from 'react-router-dom';
import { ChevronRight, FileAudio, Trash2 } from 'lucide-react';
import type { Analysis } from '../../types';
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatPercent,
  formatRelative,
} from '../../lib/format';
import { cn } from '../../lib/cn';
import { VerdictBadge } from './VerdictBadge';

export interface AnalysisRowProps {
  analysis: Analysis;
  onDelete?: (analysis: Analysis) => void;
  compact?: boolean;
  className?: string;
}

export function AnalysisRow({
  analysis,
  onDelete,
  compact = false,
  className,
}: AnalysisRowProps) {
  const metrics = analysis.metrics;

  return (
    <div
      className={cn(
        'group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.02]',
        className,
      )}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand-500/15 bg-[linear-gradient(135deg,rgba(139,92,246,0.16),rgba(34,211,238,0.05))] text-brand-300">
        <FileAudio className="size-5" />
      </div>

      <Link to={`/history/${analysis.id}`} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-mist-100 transition-colors group-hover:text-white">
          {analysis.fileName}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-mist-500">
          <span>{formatRelative(analysis.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatBytes(analysis.fileSize)}</span>
          {analysis.durationSec ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatDuration(analysis.durationSec)}</span>
            </>
          ) : null}
          {compact ? null : (
            <>
              <span className="hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline">
                {formatDate(analysis.createdAt)}
              </span>
            </>
          )}
          {analysis.verdict ? (
            <span className="sm:hidden">
              <VerdictBadge verdict={analysis.verdict} />
            </span>
          ) : null}
        </p>
      </Link>

      <div className="hidden shrink-0 items-center gap-3 sm:flex">
        {analysis.verdict ? (
          <VerdictBadge verdict={analysis.verdict} />
        ) : (
          <span className="text-xs capitalize text-mist-500">
            {analysis.status}
          </span>
        )}
        {metrics ? (
          <div className="w-14 text-right">
            <p className="text-[10px] uppercase tracking-wide text-mist-500">
              AI
            </p>
            <p className="font-mono text-xs tabular-nums text-mist-200">
              {formatPercent(metrics.aiProbability, 0)}
            </p>
          </div>
        ) : null}
      </div>

      {onDelete ? (
        <button
          type="button"
          onClick={() => onDelete(analysis)}
          className="rounded-lg p-2 text-mist-500 transition hover:bg-danger-500/10 hover:text-danger-400"
          aria-label={`Delete ${analysis.fileName}`}
        >
          <Trash2 className="size-4" />
        </button>
      ) : null}

      <Link
        to={`/history/${analysis.id}`}
        className="shrink-0 text-mist-600 transition group-hover:text-mist-300"
        aria-label={`View ${analysis.fileName}`}
      >
        <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}
