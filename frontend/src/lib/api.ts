import {
  AUTH_EXPIRED_EVENT,
  getApiBase,
  REFRESH_TOKEN_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from './config';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly issues?: unknown;

  constructor(
    message: string,
    status: number,
    code?: string,
    issues?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;
const NO_REFRESH_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
];

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore persistence failures
  }
}

function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getToken(): string | null {
  return readStorage(TOKEN_STORAGE_KEY);
}

export function getRefreshToken(): string | null {
  return readStorage(REFRESH_TOKEN_STORAGE_KEY);
}

export function setTokens(accessToken: string, refreshToken?: string): void {
  writeStorage(TOKEN_STORAGE_KEY, accessToken);
  if (refreshToken) writeStorage(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
}

export function clearTokens(): void {
  removeStorage(TOKEN_STORAGE_KEY);
  removeStorage(REFRESH_TOKEN_STORAGE_KEY);
  removeStorage(USER_STORAGE_KEY);
}

export function notifyAuthExpired(): void {
  clearTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }
}

function shouldAttemptRefresh(path: string): boolean {
  return !NO_REFRESH_PATHS.some((prefix) => path.startsWith(prefix));
}

interface ApiOptions {
  baseUrl?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
}

type RequestOptions = Omit<RequestInit, 'signal'> & ApiOptions;

function resolveBase(baseUrl?: string): string {
  return (baseUrl ?? getApiBase()).replace(/\/+$/, '');
}

async function send(
  base: string,
  path: string,
  init: RequestInit,
  signal: AbortSignal,
): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${base}${path}`, { ...init, headers, signal });
}

let refreshPromise: Promise<boolean> | null = null;

async function performRefresh(base: string): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${base}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) return false;

    const data = (await response.json()) as {
      token?: string;
      refreshToken?: string;
    };
    if (!data.token || !data.refreshToken) return false;

    setTokens(data.token, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

function refreshAccessToken(base: string): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = performRefresh(base).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function toApiError(response: Response): Promise<ApiError> {
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  const record = data as
    | { message?: string; error?: string; issues?: unknown }
    | null;

  return new ApiError(
    record?.message ??
      record?.error ??
      `Request failed with status ${response.status}`,
    response.status,
    typeof record?.error === 'string' ? record.error : undefined,
    record?.issues,
  );
}

async function run(path: string, init: RequestOptions): Promise<Response> {
  const { baseUrl, signal, timeoutMs = DEFAULT_TIMEOUT_MS, ...rest } = init;
  const base = resolveBase(baseUrl);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const abortSignal = signal ?? controller.signal;

  try {
    let response = await send(base, path, rest, abortSignal);

    if (
      response.status === 401 &&
      shouldAttemptRefresh(path) &&
      getRefreshToken()
    ) {
      const refreshed = await refreshAccessToken(base);
      if (refreshed) {
        response = await send(base, path, rest, abortSignal);
      } else {
        notifyAuthExpired();
      }
    }

    if (!response.ok) {
      if (response.status === 401 && shouldAttemptRefresh(path)) {
        notifyAuthExpired();
      }
      throw await toApiError(response);
    }

    return response;
  } catch (error) {
    if (controller.signal.aborted && !signal) {
      throw new ApiError(
        `The request timed out after ${Math.round(timeoutMs / 1000)}s.`,
        0,
        'Timeout',
      );
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      `Cannot reach the server at ${base}. Check that the API is running.`,
      0,
      'NetworkError',
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function request<T>(
  path: string,
  init: RequestOptions = {},
): Promise<T> {
  const response = await run(path, init);
  if (response.status === 204) return undefined as T;

  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

async function requestBlob(
  path: string,
  init: RequestOptions = {},
): Promise<Blob> {
  const response = await run(path, init);
  return response.blob();
}

export const api = {
  get<T>(path: string, options?: ApiOptions): Promise<T> {
    return request<T>(path, { ...options, method: 'GET' });
  },

  post<T>(path: string, body?: unknown, options?: ApiOptions): Promise<T> {
    const init: RequestOptions = { ...options, method: 'POST' };
    if (body !== undefined) {
      init.headers = { 'content-type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    return request<T>(path, init);
  },

  patch<T>(path: string, body?: unknown, options?: ApiOptions): Promise<T> {
    const init: RequestOptions = { ...options, method: 'PATCH' };
    if (body !== undefined) {
      init.headers = { 'content-type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    return request<T>(path, init);
  },

  delete<T>(path: string, options?: ApiOptions): Promise<T> {
    return request<T>(path, { ...options, method: 'DELETE' });
  },

  postForm<T>(
    path: string,
    form: FormData,
    options?: ApiOptions,
  ): Promise<T> {
    return request<T>(path, { ...options, method: 'POST', body: form });
  },

  getBlob(path: string, options?: ApiOptions): Promise<Blob> {
    return requestBlob(path, { ...options, method: 'GET' });
  },
};
