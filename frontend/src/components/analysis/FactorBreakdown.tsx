import type { AnalysisMetrics } from '../../types';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function scale(value: number, min: number, max: number): number {
  return clamp01((value - min) / (max - min));
}

const FACTOR_HINTS = {
  flatness: 'Flatter spectra are typical of synthesized speech.',
  zcr: 'Busy zero-crossings can indicate synthetic consonants.',
  centroid: 'Brighter timbre is common in text-to-speech voices.',
  dynamics: 'Compressed dynamics often point to generated audio.',
} as const;

export function FactorBreakdown({ metrics }: { metrics: AnalysisMetrics }) {
  const factors = [
    {
      key: 'flatness',
      label: 'Spectral flatness',
      score: scale(metrics.spectralFlatness, 0.05, 0.45),
      hint: FACTOR_HINTS.flatness,
    },
    {
      key: 'zcr',
      label: 'Zero-crossing rate',
      score: scale(metrics.zeroCrossingRate, 0.03, 0.25),
      hint: FACTOR_HINTS.zcr,
    },
    {
      key: 'centroid',
      label: 'Spectral centroid',
      score: scale(metrics.spectralCentroidHz, 1200, 4500),
      hint: FACTOR_HINTS.centroid,
    },
    {
      key: 'dynamics',
      label: 'Dynamic range',
      score: scale(22 - metrics.dynamicRangeDb, 0, 18),
      hint: FACTOR_HINTS.dynamics,
    },
  ];

  return (
    <div className="space-y-3.5">
      {factors.map((factor) => {
        const percent = Math.round(factor.score * 100);
        return (
          <div key={factor.key}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-mist-300">{factor.label}</span>
              <span className="font-mono tabular-nums text-mist-500">
                {percent}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,#8b5cf6,#22d3ee)] transition-[width] duration-500"
                style={{ width: `${Math.max(4, percent)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-mist-500">
              {factor.hint}
            </p>
          </div>
        );
      })}
      <p className="border-t border-white/5 pt-3 text-[11px] leading-relaxed text-mist-500">
        Higher contributions lean toward AI-like acoustics. These signals are
        indicative, not definitive.
      </p>
    </div>
  );
}
