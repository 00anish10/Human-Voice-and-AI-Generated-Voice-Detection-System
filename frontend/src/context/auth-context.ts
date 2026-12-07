import { createContext, useContext } from 'react';
import type { AuthUser, UserRole } from '../types';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
  inviteCode?: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  ready: boolean;
  login: (
    email: string,
    password: string,
    role?: UserRole,
  ) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (name: string) => Promise<AuthUser>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
