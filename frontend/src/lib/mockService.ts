import type {
  Analysis,
  AnalysisService,
  AnalyzeProgress,
  HealthResult,
  Settings,
} from '../types';
import { computeAudioFeatures, decodeAudioFile } from './audio';
import { clearAudio, deleteAudio, saveAudio } from './audioStore';
import { clamp, uid } from './format';
import { buildMetrics, verdictFromProbability } from './verdict';

const STORAGE_KEY = 'hvai.analyses.v1';
const MODEL_VERSION = 'demo-1.0.0';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function readAll(): Analysis[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Analysis[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: Analysis[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage may be full or unavailable; analysis still returns.
  }
}

function hashString(input: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function deriveAiProbability(
  file: File,
  features: { zeroCrossingRate: number; spectralFlatness: number },
): number {
  const seed = hashString(
    `${file.name}:${file.size}:${file.lastModified}:${features.spectralFlatness.toFixed(
      5,
    )}`,
  );
  const base = (seed % 1000) / 1000;
  const nudge = clamp(
    features.zeroCrossingRate * 0.8 - features.spectralFlatness * 0.4,
    -0.15,
    0.15,
  );
  return clamp(0.06 + base * 0.88 + nudge, 0.04, 0.96);
}

export function createDemoService(settings: Settings): AnalysisService {
  return {
    mode: 'demo',

    async list(): Promise<Analysis[]> {
      return readAll().sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    },

    async get(id: string): Promise<Analysis | null> {
      return readAll().find((item) => item.id === id) ?? null;
    },

    async analyze(
      file: File,
      onProgress: (progress: AnalyzeProgress) => void,
    ): Promise<Analysis> {
      onProgress({
        stage: 'decoding',
        percent: 10,
        label: 'Decoding audio stream',
      });

      let buffer: AudioBuffer;
      try {
        buffer = await decodeAudioFile(file);
      } catch {
        throw new Error(
          'Could not decode this audio file. Try a WAV, MP3, M4A, OGG or FLAC file.',
        );
      }

      await delay(220);
      onProgress({
        stage: 'features',
        percent: 44,
        label: 'Extracting acoustic features',
      });
      await delay(260);

      const features = computeAudioFeatures(buffer);
      const aiProbability = deriveAiProbability(file, features);
      const metrics = buildMetrics(features, file.size, aiProbability);

      await delay(480);
      onProgress({
        stage: 'model',
        percent: 72,
        label: 'Running voice authenticity model',
      });
      await delay(620);

      onProgress({
        stage: 'finalizing',
        percent: 92,
        label: 'Finalizing result',
      });

      const id = uid('an');
      await saveAudio(id, file);
      await delay(300);

      const analysis: Analysis = {
        id,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'audio/wav',
        createdAt: new Date().toISOString(),
        status: 'completed',
        verdict: verdictFromProbability(
          aiProbability,
          settings.decisionThreshold,
        ),
        metrics,
        modelVersion: MODEL_VERSION,
        durationSec: features.durationSec,
        source: 'demo',
      };

      writeAll([analysis, ...readAll()]);

      onProgress({ stage: 'done', percent: 100, label: 'Analysis complete' });
      return analysis;
    },

    async remove(id: string): Promise<void> {
      writeAll(readAll().filter((item) => item.id !== id));
      await deleteAudio(id);
    },

    async clear(): Promise<void> {
      writeAll([]);
      await clearAudio();
    },

    async health(): Promise<HealthResult> {
      return {
        ok: true,
        service: 'demo-engine',
        version: MODEL_VERSION,
        latencyMs: 0,
      };
    },
  };
}
