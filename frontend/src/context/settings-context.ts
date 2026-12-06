import { createContext, useContext } from 'react';
import type { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  mode: 'demo',
  apiBaseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
  decisionThreshold: 0.6,
  reduceMotion: false,
  autoAnalyze: false,
};

export interface SettingsContextValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
