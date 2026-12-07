import type { AnalysisMetrics } from '../../types';
import {
  formatDuration,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import { cn } from '../../lib/cn';

export function MetricsGrid({
  metrics,
  className,
}: {
  metrics: AnalysisMetrics;
  className?: string;
}) {
  const items = [
    { label: 'Duration', value: formatDuration(metrics.durationSec) },
    { label: 'Sample rate', value: `${formatNumber(metrics.sampleRate)} Hz` },
    {
      label: 'Channels',
      value:
        metrics.channels === 1
          ? 'Mono'
          : metrics.channels === 2
            ? 'Stereo'
            : `${metrics.channels} ch`,
    },
    {
      label: 'Bitrate',
      value:
        metrics.bitrate > 0 ? `${formatNumber(metrics.bitrate)} kbps` : '—',
    },
    { label: 'RMS level', value: `${formatNumber(metrics.rmsDb, 1)} dBFS` },
    {
      label: 'Spectral centroid',
      value: `${formatNumber(metrics.spectralCentroidHz)} Hz`,
    },
    {
      label: 'Zero-crossing rate',
      value: formatPercent(metrics.zeroCrossingRate, 2),
    },
    {
      label: 'Dynamic range',
      value: `${formatNumber(metrics.dynamicRangeDb, 1)} dB`,
    },
    {
      label: 'Spectral flatness',
      value: formatNumber(metrics.spectralFlatness, 3),
    },
    {
      label: 'Pitch stability',
      value: formatPercent(metrics.pitchStability, 0),
    },
    {
      label: 'Peak level',
      value:
        typeof metrics.peak === 'number'
          ? formatPercent(metrics.peak, 1)
          : '—',
    },
  ];

  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5',
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-white/5 bg-ink-850/40 p-3"
        >
          <p className="text-[11px] uppercase tracking-wide text-mist-500">
            {item.label}
          </p>
          <p className="mt-1 truncate text-sm font-medium text-mist-100">
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}
