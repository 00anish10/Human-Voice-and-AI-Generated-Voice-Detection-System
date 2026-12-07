import { createContext, useContext } from 'react';
import type { Analysis, AnalyzeProgress, Stats } from '../types';

export interface AnalysesContextValue {
  analyses: Analysis[];
  stats: Stats;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  analyze: (
    file: File,
    onProgress: (progress: AnalyzeProgress) => void,
  ) => Promise<Analysis>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  getById: (id: string) => Analysis | undefined;
  getRemote: (id: string) => Promise<Analysis | null>;
}

export const AnalysesContext = createContext<AnalysesContextValue | null>(null);

export function useAnalyses(): AnalysesContextValue {
  const context = useContext(AnalysesContext);
  if (!context) {
    throw new Error('useAnalyses must be used within an AnalysesProvider');
  }
  return context;
}
