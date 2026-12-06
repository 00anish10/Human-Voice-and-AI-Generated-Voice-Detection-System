import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Analysis, AnalyzeProgress } from '../types';
import { createService } from '../lib/service';
import { computeStats } from '../lib/verdict';
import { useSettings } from './settings-context';
import {
  AnalysesContext,
  type AnalysesContextValue,
} from './analyses-context';

export function AnalysesProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const service = useMemo(
    () => createService(settings),
    // The service only depends on these settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings.mode, settings.apiBaseUrl, settings.decisionThreshold],
  );

  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await service.list();
      setAnalyses(items);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Failed to load analyses',
      );
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const analyze = useCallback(
    async (
      file: File,
      onProgress: (progress: AnalyzeProgress) => void,
    ): Promise<Analysis> => {
      const result = await service.analyze(file, onProgress);
      setAnalyses((previous) => [
        result,
        ...previous.filter((item) => item.id !== result.id),
      ]);
      return result;
    },
    [service],
  );

  const remove = useCallback(
    async (id: string) => {
      await service.remove(id);
      setAnalyses((previous) => previous.filter((item) => item.id !== id));
    },
    [service],
  );

  const clear = useCallback(async () => {
    await service.clear();
    setAnalyses([]);
  }, [service]);

  const getById = useCallback(
    (id: string) => analyses.find((item) => item.id === id),
    [analyses],
  );

  const stats = useMemo(() => computeStats(analyses), [analyses]);

  const value = useMemo<AnalysesContextValue>(
    () => ({
      analyses,
      stats,
      loading,
      error,
      refresh,
      analyze,
      remove,
      clear,
      getById,
    }),
    [analyses, stats, loading, error, refresh, analyze, remove, clear, getById],
  );

  return (
    <AnalysesContext.Provider value={value}>
      {children}
    </AnalysesContext.Provider>
  );
}
