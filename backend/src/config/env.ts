import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),

  // Connection can be supplied either as a full DATABASE_URL or as parts.
  DATABASE_URL: z.string().min(1).optional(),
  DB_NAME: z.string().min(1).optional(),
  DB_USER: z.string().min(1).optional(),
  DB_PASSWORD: z.string().optional(),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),

  JWT_SECRET: z
    .string()
    .min(8)
    .default('dev-only-secret-change-me-in-production'),
  JWT_EXPIRES_IN: z.string().optional(),
  ACCESS_TOKEN_EXPIRE_MINUTES: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_EXPIRE_DAYS: z.coerce.number().int().positive().default(7),

  AI_SERVICE_URL: z.string().url().optional(),

  ADMIN_INVITE_CODE: z.string().default('VERIVOICE-ADMIN'),
  ADMIN_EMAIL: z.string().email().default('admin@verivoice.app'),
  ADMIN_PASSWORD: z.string().min(6).default('Admin123!'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(25),
  UPLOAD_DIR: z.string().default('uploads'),
  DECISION_THRESHOLD: z.coerce.number().min(0.5).max(0.95).default(0.6),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    'Invalid environment configuration:',
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;

function buildDatabaseUrl(): string {
  if (env.DB_NAME && env.DB_USER) {
    const credentials = `${encodeURIComponent(env.DB_USER)}:${encodeURIComponent(
      env.DB_PASSWORD ?? '',
    )}`;
    return `postgresql://${credentials}@${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`;
  }

  return (
    env.DATABASE_URL ??
    'postgresql://voice_user:voice_password@localhost:5432/voice_detection'
  );
}

export const databaseUrl = buildDatabaseUrl();

export const accessTokenExpiresIn =
  env.JWT_EXPIRES_IN ?? `${env.ACCESS_TOKEN_EXPIRE_MINUTES}m`;

export const refreshTokenExpiresInDays = env.REFRESH_TOKEN_EXPIRE_DAYS;

export const trustProxy = env.TRUST_PROXY === 'true';

export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
