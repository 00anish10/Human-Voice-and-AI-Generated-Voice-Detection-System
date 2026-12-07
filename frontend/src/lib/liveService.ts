import type {
  Analysis,
  AnalysisService,
  AnalyzeProgress,
  HealthResult,
  Settings,
} from '../types';
import { api, ApiError } from './api';
import { computeAudioFeatures, decodeAudioFile } from './audio';

function normalize(input: Analysis): Analysis {
  return {
    ...input,
    source: 'live',
    status: input.status ?? 'completed',
    modelVersion: input.modelVersion ?? 'api',
  };
}

export function createLiveService(settings: Settings): AnalysisService {
  const baseUrl = settings.apiBaseUrl.replace(/\/+$/, '');
  const options = { baseUrl };
  const uploadOptions = { baseUrl, timeoutMs: 120_000 };

  return {
    mode: 'live',

    async list(): Promise<Analysis[]> {
      const data = await api.get<Analysis[]>('/api/analyses', options);
      return data
        .map(normalize)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    },

    async get(id: string): Promise<Analysis | null> {
      try {
        const data = await api.get<Analysis>(`/api/analyses/${encodeURIComponent(id)}`, options);
        return normalize(data);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },

    async analyze(
      file: File,
      onProgress: (progress: AnalyzeProgress) => void,
    ): Promise<Analysis> {
      onProgress({
        stage: 'decoding',
        percent: 10,
        label: 'Decoding audio',
      });

      const buffer = await decodeAudioFile(file);
      const features = computeAudioFeatures(buffer);

      onProgress({
        stage: 'features',
        percent: 32,
        label: 'Extracting acoustic features',
      });

      const form = new FormData();
      form.append('file', file);
      form.append('features', JSON.stringify(features));
      form.append('threshold', String(settings.decisionThreshold));

      onProgress({
        stage: 'model',
        percent: 58,
        label: 'Running detection model',
      });

      const created = await api.postForm<Analysis>(
        '/api/analyses',
        form,
        uploadOptions,
      );

      onProgress({
        stage: 'finalizing',
        percent: 88,
        label: 'Finalizing result',
      });
      onProgress({
        stage: 'done',
        percent: 100,
        label: 'Analysis complete',
      });

      return normalize(created);
    },

    async remove(id: string): Promise<void> {
      try {
        await api.delete(`/api/analyses/${encodeURIComponent(id)}`, options);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return;
        throw error;
      }
    },

    async clear(): Promise<void> {
      await api.delete('/api/analyses', options);
    },

    async health(): Promise<HealthResult> {
      const started = performance.now();
      try {
        const data = await api.get<{
          status?: string;
          service?: string;
          version?: string;
        }>('/health', options);
        return {
          ok: data.status === 'ok',
          service: data.service ?? 'backend',
          version: data.version,
          latencyMs: Math.round(performance.now() - started),
          error:
            data.status && data.status !== 'ok'
              ? 'Service is running in a degraded state.'
              : undefined,
        };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error ? error.message : 'Could not reach server',
        };
      }
    },
  };
}
