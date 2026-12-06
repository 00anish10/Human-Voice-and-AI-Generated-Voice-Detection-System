import type {
  Analysis,
  AnalysisService,
  AnalyzeProgress,
  HealthResult,
  Settings,
} from '../types';

const POLL_INTERVAL_MS = 1000;
const MAX_POLLS = 120;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function baseUrl(settings: Settings): string {
  return settings.apiBaseUrl.replace(/\/+$/, '');
}

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const record = data as
      | { message?: string; error?: string; detail?: string }
      | null;
    const message =
      record?.message ??
      record?.error ??
      record?.detail ??
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

function normalize(input: Analysis): Analysis {
  return {
    ...input,
    source: 'live',
    status: input.status ?? 'completed',
    modelVersion: input.modelVersion ?? 'api',
  };
}

function extractList(data: unknown): Analysis[] {
  if (Array.isArray(data)) return data as Analysis[];
  if (data && typeof data === 'object') {
    const record = data as {
      items?: Analysis[];
      analyses?: Analysis[];
      data?: Analysis[];
    };
    if (Array.isArray(record.items)) return record.items;
    if (Array.isArray(record.analyses)) return record.analyses;
    if (Array.isArray(record.data)) return record.data;
  }
  return [];
}

export function createLiveService(settings: Settings): AnalysisService {
  const base = baseUrl(settings);

  async function fetchOne(id: string): Promise<Analysis | null> {
    const response = await fetch(`${base}/api/analyses/${encodeURIComponent(id)}`);
    if (response.status === 404) return null;
    const data = await parseJson<Analysis>(response);
    return normalize(data);
  }

  return {
    mode: 'live',

    async list(): Promise<Analysis[]> {
      const response = await fetch(`${base}/api/analyses`);
      const data = await parseJson<unknown>(response);
      return extractList(data)
        .map(normalize)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    },

    async get(id: string): Promise<Analysis | null> {
      return fetchOne(id);
    },

    async analyze(
      file: File,
      onProgress: (progress: AnalyzeProgress) => void,
    ): Promise<Analysis> {
      onProgress({
        stage: 'decoding',
        percent: 12,
        label: 'Uploading audio sample',
      });

      const form = new FormData();
      form.append('file', file);

      const response = await fetch(`${base}/api/analyses`, {
        method: 'POST',
        body: form,
      });
      const created = normalize(await parseJson<Analysis>(response));

      if (created.status === 'completed' && created.metrics && created.verdict) {
        onProgress({
          stage: 'done',
          percent: 100,
          label: 'Analysis complete',
        });
        return created;
      }

      onProgress({
        stage: 'features',
        percent: 34,
        label: 'Sample queued for processing',
      });

      for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
        await delay(POLL_INTERVAL_MS);
        const current = await fetchOne(created.id);

        if (!current) {
          throw new Error('The analysis could not be found on the server.');
        }

        if (current.status === 'failed') {
          throw new Error(current.error ?? 'The analysis failed on the server.');
        }

        if (
          current.status === 'completed' &&
          current.metrics &&
          current.verdict
        ) {
          onProgress({
            stage: 'done',
            percent: 100,
            label: 'Analysis complete',
          });
          return current;
        }

        const percent = Math.min(94, 44 + attempt * 0.7);
        onProgress({
          stage: attempt > 6 ? 'finalizing' : 'model',
          percent,
          label:
            current.status === 'queued'
              ? 'Waiting for a worker'
              : 'Model processing',
        });
      }

      throw new Error('Analysis timed out. Please try again.');
    },

    async remove(id: string): Promise<void> {
      const response = await fetch(
        `${base}/api/analyses/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
      );
      if (!response.ok && response.status !== 404) {
        await parseJson<unknown>(response);
      }
    },

    async clear(): Promise<void> {
      const response = await fetch(`${base}/api/analyses`, {
        method: 'DELETE',
      });
      if (!response.ok && response.status !== 404) {
        await parseJson<unknown>(response);
      }
    },

    async health(): Promise<HealthResult> {
      const started = performance.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      try {
        const response = await fetch(`${base}/health`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          return {
            ok: false,
            error: `Health check returned ${response.status}`,
          };
        }
        const data = (await response.json()) as {
          service?: string;
          version?: string;
        };
        return {
          ok: true,
          service: data.service ?? 'backend',
          version: data.version,
          latencyMs: Math.round(performance.now() - started),
        };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error ? error.message : 'Could not reach server',
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
