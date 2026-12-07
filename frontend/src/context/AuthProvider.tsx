import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser, UserRole } from '../types';
import {
  api,
  ApiError,
  clearTokens,
  getRefreshToken,
  getToken,
  setTokens,
} from '../lib/api';
import { AUTH_EXPIRED_EVENT, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../lib/config';
import {
  AuthContext,
  type AuthContextValue,
  type RegisterInput,
} from './auth-context';

interface AuthResponse {
  token: string;
  refreshToken?: string;
  user: AuthUser;
}

function persistUser(user: AuthUser): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore persistence failures
  }
}

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string' &&
      (parsed.role === 'admin' || parsed.role === 'user')
    ) {
      return parsed as AuthUser;
    }
  } catch {
    // fall through
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readCachedUser());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      clearTokens();
      setUser(null);
      setReady(true);
      return;
    }

    const cached = readCachedUser();
    if (cached) setUser(cached);

    let cancelled = false;

    api
      .get<AuthUser>('/api/auth/me')
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        persistUser(me);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          clearTokens();
          setUser(null);
          return;
        }
        // Transient network/server failures should not destroy a valid session.
        if (!cached) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleExpired = (): void => {
      setUser(null);
    };

    const handleStorage = (event: StorageEvent): void => {
      if (event.key === TOKEN_STORAGE_KEY && !event.newValue) {
        setUser(null);
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const login = useCallback(
    async (
      email: string,
      password: string,
      role?: UserRole,
    ): Promise<AuthUser> => {
      const response = await api.post<AuthResponse>('/api/auth/login', {
        email,
        password,
        expectedRole: role,
      });
      setTokens(response.token, response.refreshToken);
      setUser(response.user);
      persistUser(response.user);
      return response.user;
    },
    [],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      const response = await api.post<AuthResponse>('/api/auth/register', {
        name: input.name,
        email: input.email,
        password: input.password,
        role: input.role ?? 'user',
        inviteCode: input.inviteCode,
      });
      setTokens(response.token, response.refreshToken);
      setUser(response.user);
      persistUser(response.user);
      return response.user;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = getRefreshToken();
    try {
      await api.post(
        '/api/auth/logout',
        refreshToken ? { refreshToken } : undefined,
      );
    } catch {
      // The session may already be invalid; clear local state regardless.
    }
    clearTokens();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async (): Promise<void> => {
    await api.post('/api/auth/logout-all');
    clearTokens();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (name: string): Promise<AuthUser> => {
    const updated = await api.patch<AuthUser>('/api/auth/profile', { name });
    setUser(updated);
    persistUser(updated);
    return updated;
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      const response = await api.post<AuthResponse>('/api/auth/password', {
        currentPassword,
        newPassword,
      });
      setTokens(response.token, response.refreshToken);
      setUser(response.user);
      persistUser(response.user);
    },
    [],
  );

  const deleteAccount = useCallback(async (password: string): Promise<void> => {
    await api.post('/api/auth/account/delete', { password });
    clearTokens();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      changePassword,
      deleteAccount,
    }),
    [
      user,
      ready,
      login,
      register,
      logout,
      logoutAll,
      updateProfile,
      changePassword,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
