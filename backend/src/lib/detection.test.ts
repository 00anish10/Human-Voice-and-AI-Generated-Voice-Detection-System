import assert from 'node:assert/strict';
import test from 'node:test';
import type { AudioFeatures } from '../types.js';
import { computeQualityScore, detectVoice, MODEL_VERSION } from './detection.js';

function features(partial: Partial<AudioFeatures> = {}): AudioFeatures {
  return {
    durationSec: 4,
    sampleRate: 48_000,
    channels: 1,
    rmsDb: -20,
    spectralCentroidHz: 2_000,
    zeroCrossingRate: 0.1,
    dynamicRangeDb: 12,
    spectralFlatness: 0.2,
    peak: 0.5,
    ...partial,
  };
}

test('exposes the heuristic model version', () => {
  assert.equal(MODEL_VERSION, 'heuristic-1.0.0');
});

test('classifies bright, noisy, compressed audio as AI', () => {
  const result = detectVoice(
    features({
      spectralFlatness: 0.6,
      zeroCrossingRate: 0.35,
      spectralCentroidHz: 6_000,
      dynamicRangeDb: 0,
      rmsDb: -20,
    }),
    1_000,
    0.6,
  );

  assert.equal(result.verdict, 'ai');
  assert.ok(result.aiProbability >= 0.6);
  assert.ok(result.aiProbability <= 1);
});

test('classifies quiet, tonal audio as human', () => {
  const result = detectVoice(
    features({
      spectralFlatness: 0,
      zeroCrossingRate: 0,
      spectralCentroidHz: 0,
      dynamicRangeDb: 16,
      rmsDb: -40,
    }),
    1_000,
    0.6,
  );

  assert.equal(result.verdict, 'human');
  assert.ok(result.aiProbability <= 0.4);
});

test('leaves mid-range scores uncertain', () => {
  const result = detectVoice(
    features({
      spectralFlatness: 0.24,
      zeroCrossingRate: 0.15,
      spectralCentroidHz: 3_300,
      dynamicRangeDb: 16,
      rmsDb: -40,
    }),
    1_000,
    0.6,
  );

  assert.equal(result.verdict, 'uncertain');
});

test('honours a valid AI service override and ignores invalid ones', () => {
  const overridden = detectVoice(features(), 1_000, 0.6, 0.95);
  assert.equal(overridden.aiProbability, 0.95);
  assert.equal(overridden.verdict, 'ai');

  const ignored = detectVoice(features(), 1_000, 0.6, 2);
  assert.notEqual(ignored.aiProbability, 2);
  assert.ok(ignored.aiProbability >= 0 && ignored.aiProbability <= 1);
});

test('quality score rewards clean, long clips', () => {
  const score = computeQualityScore(features({ durationSec: 4, rmsDb: -20 }));
  assert.equal(score, 1);
});

test('quality score penalises silence, clipping and short clips', () => {
  const silent = computeQualityScore(
    features({ rmsDb: -90, peak: 0.001 }),
  );
  assert.ok(silent < 0.25, `silent clip scored ${silent}`);

  const clipped = computeQualityScore(features({ peak: 0.999 }));
  assert.ok(clipped <= 0.6, `clipped clip scored ${clipped}`);

  const short = computeQualityScore(
    features({ durationSec: 0.5, rmsDb: -20 }),
  );
  assert.ok(short < 0.65, `short clip scored ${short}`);
});
