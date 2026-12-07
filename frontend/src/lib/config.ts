import type { Settings } from '../types';

export const SETTINGS_STORAGE_KEY = 'hvai.settings.v2';
export const TOKEN_STORAGE_KEY = 'hvai.token';
export const REFRESH_TOKEN_STORAGE_KEY = 'hvai.refreshToken';
export const USER_STORAGE_KEY = 'hvai.user';
export const AUTH_EXPIRED_EVENT = 'hvai:auth-expired';

const DEFAULT_API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  'http://localhost:3000';

export function getApiBase(): string {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Settings>;
      if (typeof parsed.apiBaseUrl === 'string' && parsed.apiBaseUrl.trim()) {
        return parsed.apiBaseUrl.trim().replace(/\/+$/, '');
      }
    }
  } catch {
    // fall through to default
  }
  return DEFAULT_API_BASE.replace(/\/+$/, '');
}
