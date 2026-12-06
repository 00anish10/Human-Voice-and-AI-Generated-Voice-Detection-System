import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser, UserRole } from '../types';
import {
  authenticate,
  createUser,
  loadSession,
  loadUsers,
  persistSession,
  removeUser,
  setUserRole,
  toAuthUser,
  type RegisterInput,
  type StoredUser,
} from '../lib/auth';
import { AuthContext, type AuthContextValue } from './auth-context';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<StoredUser[]>(loadUsers);
  const [user, setUser] = useState<AuthUser | null>(loadSession);

  const login = useCallback(
    async (
      email: string,
      password: string,
      role?: UserRole,
    ): Promise<AuthUser> => {
      await delay(280);
      const authenticated = authenticate(users, email, password, role);
      persistSession(authenticated);
      setUser(authenticated);
      return authenticated;
    },
    [users],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      await delay(320);
      const result = createUser(input, users);
      persistSession(result.user);
      setUsers(result.users);
      setUser(result.user);
      return result.user;
    },
    [users],
  );

  const logout = useCallback(() => {
    persistSession(null);
    setUser(null);
  }, []);

  const updateRole = useCallback(
    (id: string, role: UserRole) => {
      setUsers((previous) => setUserRole(previous, id, role));
      if (user && user.id === id) {
        const nextSession = { ...user, role };
        persistSession(nextSession);
        setUser(nextSession);
      }
    },
    [user],
  );

  const deleteUser = useCallback(
    (id: string) => {
      setUsers((previous) => removeUser(previous, id));
      if (user && user.id === id) {
        persistSession(null);
        setUser(null);
      }
    },
    [user],
  );

  const publicUsers = useMemo(
    () => users.map(toAuthUser),
    [users],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      users: publicUsers,
      login,
      register,
      logout,
      updateRole,
      deleteUser,
    }),
    [user, publicUsers, login, register, logout, updateRole, deleteUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
