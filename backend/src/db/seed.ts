import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { closePool, query } from './pool.js';

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: 'user' | 'admin';
}

async function ensureUser(user: SeedUser): Promise<void> {
  const email = user.email.toLowerCase();

  const existing = await query<{ id: string }>(
    'SELECT id FROM users WHERE lower(email) = $1',
    [email],
  );
  if (existing.rows[0]) {
    console.log(`User already exists, skipped: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(user.password, 10);
  await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)`,
    [user.name, email, passwordHash, user.role],
  );
  console.log(`Created ${user.role}: ${email}`);
}

export async function seedDatabase(): Promise<void> {
  await ensureUser({
    name: 'System Administrator',
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    role: 'admin',
  });

  if (env.NODE_ENV !== 'production') {
    await ensureUser({
      name: 'Demo Member',
      email: 'user@verivoice.app',
      password: 'User123!',
      role: 'user',
    });
  }
}

async function main(): Promise<void> {
  try {
    await seedDatabase();
  } finally {
    await closePool();
  }
}

const invokedDirectly =
  process.argv[1]?.endsWith('seed.ts') ||
  process.argv[1]?.endsWith('seed.js');

if (invokedDirectly) {
  main().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
