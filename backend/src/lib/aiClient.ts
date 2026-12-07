import { env } from '../config/env.js';
import type { AudioFeatures } from '../types.js';

const REQUEST_TIMEOUT_MS = 8_000;

/**
 * Optionally asks the Python AI service to score the extracted features. The
 * service is a pure inference helper: it returns a calibrated AI probability
 * and the backend builds the rest of the record. Returns null (so the caller
 * falls back to the local heuristic) when it is not configured or unavailable.
 */
export async function scoreWithAiService(
  features: AudioFeatures,
  fileSize: number,
  threshold: number,
): Promise<number | null> {
  if (!env.AI_SERVICE_URL) return null;

  const base = env.AI_SERVICE_URL.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${base}/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ features, fileSize, threshold }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = (await response.json()) as { aiProbability?: unknown };
    const probability = Number(data.aiProbability);
    if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
      return null;
    }
    return probability;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
