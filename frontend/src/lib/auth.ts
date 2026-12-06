import type { AuthUser, UserRole } from '../types';
import { uid } from './format';

const USERS_KEY = 'hvai.users.v1';
const SESSION_KEY = 'hvai.session.v1';

export interface StoredUser extends AuthUser {
  passwordHash: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  daysAgo: number;
}

const SEED_USERS: SeedUser[] = [
  {
    name: 'Avery Stone',
    email: 'admin@verivoice.app',
    password: 'Admin123!',
    role: 'admin',
    daysAgo: 184,
  },
  {
    name: 'Jordan Lee',
    email: 'user@verivoice.app',
    password: 'User123!',
    role: 'user',
    daysAgo: 142,
  },
  {
    name: 'Maya Chen',
    email: 'maya.chen@example.com',
    password: 'User123!',
    role: 'user',
    daysAgo: 96,
  },
  {
    name: 'Diego Alvarez',
    email: 'diego.alvarez@example.com',
    password: 'User123!',
    role: 'user',
    daysAgo: 71,
  },
  {
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    password: 'User123!',
    role: 'user',
    daysAgo: 38,
  },
  {
    name: 'Noah Williams',
    email: 'noah.williams@example.com',
    password: 'User123!',
    role: 'user',
    daysAgo: 12,
  },
  {
    name: 'Sofia Rossi',
    email: 'sofia.rossi@example.com',
    password: 'User123!',
    role: 'user',
    daysAgo: 4,
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

function hashPassword(password: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < password.length; index += 1) {
    hash ^= password.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function toAuthUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function dayFromNow(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function seedUsers(): StoredUser[] {
  return SEED_USERS.map((seed) => ({
    id: uid('usr'),
    name: seed.name,
    email: seed.email,
    role: seed.role,
    createdAt: dayFromNow(seed.daysAgo),
    passwordHash: hashPassword(seed.password),
  }));
}

function isStoredUser(value: unknown): value is StoredUser {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    typeof record.email === 'string' &&
    typeof record.role === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.passwordHash === 'string'
  );
}

function readStoredUsers(): StoredUser[] | null {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(isStoredUser);
  } catch {
    return null;
  }
}

function persistUsers(users: StoredUser[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Persistence is best-effort in the demo environment.
  }
}

export function loadUsers(): StoredUser[] {
  const existing = readStoredUsers();
  if (existing && existing.length > 0) {
    return existing.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }
  const seeded = seedUsers().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  persistUsers(seeded);
  return seeded;
}

export function loadSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.name !== 'string' ||
      (parsed.role !== 'user' && parsed.role !== 'admin')
    ) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role,
      createdAt:
        typeof parsed.createdAt === 'string'
          ? parsed.createdAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function persistSession(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function createUser(
  input: RegisterInput,
  users: StoredUser[],
): { user: AuthUser; users: StoredUser[] } {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const role: UserRole = input.role === 'admin' ? 'admin' : 'user';

  if (name.length < 2) {
    throw new Error('Please enter your full name.');
  }
  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  if (users.some((item) => item.email.toLowerCase() === email)) {
    throw new Error('An account with this email already exists.');
  }

  const stored: StoredUser = {
    id: uid('usr'),
    name,
    email,
    role,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(input.password),
  };

  const next = [stored, ...users];
  persistUsers(next);
  return { user: toAuthUser(stored), users: next };
}

export function authenticate(
  users: StoredUser[],
  email: string,
  password: string,
  role?: UserRole,
): AuthUser {
  const normalized = email.trim().toLowerCase();
  const record = users.find(
    (item) => item.email.toLowerCase() === normalized,
  );
  if (!record || record.passwordHash !== hashPassword(password)) {
    throw new Error('Incorrect email or password.');
  }
  if (role && record.role !== role) {
    throw new Error(
      role === 'admin'
        ? 'This account does not have administrator access.'
        : 'Use the administrator sign-in for this account.',
    );
  }
  return toAuthUser(record);
}

export function setUserRole(
  users: StoredUser[],
  id: string,
  role: UserRole,
): StoredUser[] {
  const next = users.map((item) =>
    item.id === id ? { ...item, role } : item,
  );
  persistUsers(next);
  return next;
}

export function removeUser(users: StoredUser[], id: string): StoredUser[] {
  const next = users.filter((item) => item.id !== id);
  persistUsers(next);
  return next;
}
