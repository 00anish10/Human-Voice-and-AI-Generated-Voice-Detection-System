import type { Analysis, AnalysisMetrics, Stats, Verdict } from '../types';
import type { AudioFeatures } from './audio';
import { clamp } from './format';

export function verdictFromProbability(
  aiProbability: number,
  threshold = 0.6,
): Verdict {
  if (aiProbability >= threshold) return 'ai';
  if (aiProbability <= 1 - threshold) return 'human';
  return 'uncertain';
}

export function confidenceFromProbability(aiProbability: number): number {
  return clamp(Math.abs(aiProbability - 0.5) * 2, 0, 1);
}

export function buildMetrics(
  features: AudioFeatures,
  fileSize: number,
  aiProbability: number,
): AnalysisMetrics {
  const durationSec = features.durationSec > 0 ? features.durationSec : 1;
  const bitrate = (fileSize * 8) / durationSec / 1000;

  return {
    aiProbability,
    humanProbability: 1 - aiProbability,
    confidence: confidenceFromProbability(aiProbability),
    durationSec: features.durationSec,
    sampleRate: features.sampleRate,
    channels: features.channels,
    bitrate: Number.isFinite(bitrate) ? bitrate : 0,
    rmsDb: features.rmsDb,
    spectralCentroidHz: features.spectralCentroidHz,
    zeroCrossingRate: features.zeroCrossingRate,
    dynamicRangeDb: features.dynamicRangeDb,
    spectralFlatness: features.spectralFlatness,
    pitchStability: clamp(1 - features.spectralFlatness * 2.2, 0, 1),
    peak: features.peak,
  };
}

export function computeStats(analyses: Analysis[]): Stats {
  const completed = analyses.filter(
    (item) => item.status === 'completed' && item.metrics && item.verdict,
  );

  const counts = { human: 0, ai: 0, uncertain: 0 };
  let confidenceTotal = 0;
  let aiTotal = 0;

  for (const item of completed) {
    if (!item.verdict || !item.metrics) continue;
    counts[item.verdict] += 1;
    confidenceTotal += item.metrics.confidence;
    aiTotal += item.metrics.aiProbability;
  }

  const total = completed.length;

  return {
    total,
    human: counts.human,
    ai: counts.ai,
    uncertain: counts.uncertain,
    avgConfidence: total > 0 ? confidenceTotal / total : 0,
    avgAiProbability: total > 0 ? aiTotal / total : 0,
  };
}

export const verdictMeta: Record<
  Verdict,
  { label: string; description: string }
> = {
  human: {
    label: 'Human',
    description: 'Acoustic patterns are consistent with a natural human voice.',
  },
  ai: {
    label: 'AI-generated',
    description: 'Spectral cues indicate a likely synthetic or cloned voice.',
  },
  uncertain: {
    label: 'Uncertain',
    description: 'The signal is ambiguous. A longer sample may improve accuracy.',
  },
};
