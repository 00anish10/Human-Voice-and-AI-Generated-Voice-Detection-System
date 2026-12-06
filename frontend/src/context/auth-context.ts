import { createContext, useContext } from 'react';
import type { AuthUser, UserRole } from '../types';
import type { RegisterInput } from '../lib/auth';

export interface AuthContextValue {
  user: AuthUser | null;
  users: AuthUser[];
  login: (
    email: string,
    password: string,
    role?: UserRole,
  ) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => void;
  updateRole: (id: string, role: UserRole) => void;
  deleteUser: (id: string) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
