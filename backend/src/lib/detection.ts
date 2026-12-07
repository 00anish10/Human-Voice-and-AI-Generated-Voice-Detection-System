import type {
  AnalysisMetrics,
  AudioFeatures,
  Verdict,
} from '../types.js';

const MODEL_VERSION = 'heuristic-1.0.0';

export interface DetectionResult {
  aiProbability: number;
  verdict: Verdict;
  metrics: AnalysisMetrics;
  qualityScore: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function scale(value: number, start: number, span: number): number {
  return clamp((value - start) / span, 0, 1);
}

function buildMetrics(
  features: AudioFeatures,
  fileSize: number,
  aiProbability: number,
): AnalysisMetrics {
  const duration = features.durationSec > 0 ? features.durationSec : 1;
  const bitrate = (fileSize * 8) / duration / 1000;

  return {
    aiProbability,
    humanProbability: round(1 - aiProbability, 4),
    confidence: round(clamp(Math.abs(aiProbability - 0.5) * 2, 0, 1), 4),
    durationSec: round(features.durationSec, 3),
    sampleRate: Math.round(features.sampleRate),
    channels: features.channels,
    bitrate: Number.isFinite(bitrate) ? round(bitrate, 2) : 0,
    rmsDb: round(features.rmsDb, 2),
    spectralCentroidHz: round(features.spectralCentroidHz, 2),
    zeroCrossingRate: round(features.zeroCrossingRate, 5),
    dynamicRangeDb: round(features.dynamicRangeDb, 2),
    spectralFlatness: round(features.spectralFlatness, 5),
    pitchStability: round(clamp(1 - features.spectralFlatness * 2.2, 0, 1), 4),
    peak: round(clamp(features.peak, 0, 1), 4),
  };
}

/**
 * Estimates how usable a sample is for detection. Short, quiet, clipped or
 * near-silent clips score low so the UI can warn the user to record again.
 */
export function computeQualityScore(features: AudioFeatures): number {
  const durationScore = clamp(features.durationSec / 4, 0, 1);
  const loudnessScore = scale(features.rmsDb, -50, 30);
  const clipPenalty =
    features.peak >= 0.995 ? 0.6 : features.peak >= 0.97 ? 0.85 : 1;
  const silencePenalty = features.peak < 0.01 ? 0.3 : 1;

  const base = 0.45 * durationScore + 0.55 * loudnessScore;
  return round(clamp(base * clipPenalty * silencePenalty, 0, 1), 3);
}

export function detectVoice(
  features: AudioFeatures,
  fileSize: number,
  threshold: number,
  aiProbabilityOverride?: number,
): DetectionResult {
  const flatness = scale(features.spectralFlatness, 0.04, 0.4);
  const zeroCrossing = scale(features.zeroCrossingRate, 0.04, 0.22);
  const centroid = scale(features.spectralCentroidHz, 1_200, 4_200);
  const compression = scale(16 - features.dynamicRangeDb, 0, 16);
  const loudness = scale(Math.abs(features.rmsDb), 12, 30);

  const raw =
    0.16 +
    0.3 * flatness +
    0.23 * zeroCrossing +
    0.17 * centroid +
    0.18 * compression +
    0.06 * loudness;

  const computed = clamp(raw, 0.03, 0.97);
  const aiProbability = round(
    aiProbabilityOverride !== undefined &&
      Number.isFinite(aiProbabilityOverride) &&
      aiProbabilityOverride >= 0 &&
      aiProbabilityOverride <= 1
      ? aiProbabilityOverride
      : computed,
    4,
  );

  const verdict: Verdict =
    aiProbability >= threshold
      ? 'ai'
      : aiProbability <= 1 - threshold
        ? 'human'
        : 'uncertain';

  return {
    aiProbability,
    verdict,
    metrics: buildMetrics(features, fileSize, aiProbability),
    qualityScore: computeQualityScore(features),
  };
}

export { MODEL_VERSION };
