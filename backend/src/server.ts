import 'dotenv/config';

import { buildApp } from './app.js';
import { env } from './config/env.js';
import { runMigrations } from './db/migrate.js';
import { closePool } from './db/pool.js';
import { seedDatabase } from './db/seed.js';
import { pruneExpiredRefreshTokens } from './lib/refreshTokens.js';

const PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000;

function warnAboutProductionDefaults(): void {
  if (env.NODE_ENV !== 'production') return;
  if (env.JWT_SECRET === 'dev-only-secret-change-me-in-production') {
    console.warn(
      'SECURITY: JWT_SECRET is still the development default. Set a long random secret in production.',
    );
  }
  if (env.ADMIN_INVITE_CODE === 'VERIVOICE-ADMIN') {
    console.warn(
      'SECURITY: ADMIN_INVITE_CODE is still the default value. Change it in production.',
    );
  }
  if (env.ADMIN_PASSWORD === 'Admin123!') {
    console.warn(
      'SECURITY: ADMIN_PASSWORD is still the default value. Change it in production.',
    );
  }
}

async function main(): Promise<void> {
  warnAboutProductionDefaults();

  try {
    await runMigrations();
    await seedDatabase();
  } catch (error) {
    console.error('Failed to prepare the database:', error);
    await closePool();
    process.exit(1);
  }

  const app = await buildApp();

  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (error) {
    app.log.error(error);
    await closePool();
    process.exit(1);
  }

  const prune = (): void => {
    pruneExpiredRefreshTokens().catch((error: unknown) => {
      app.log.warn({ err: error }, 'Failed to prune expired refresh tokens');
    });
  };
  prune();
  const pruneTimer = setInterval(prune, PRUNE_INTERVAL_MS);
  pruneTimer.unref();

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`Received ${signal}, shutting down...`);
    clearInterval(pruneTimer);
    await app.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void main();
