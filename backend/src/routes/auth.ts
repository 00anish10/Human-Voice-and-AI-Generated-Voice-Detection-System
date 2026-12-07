import { rm } from 'node:fs/promises';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { AppError } from '../lib/errors.js';
import { mapAuthUser } from '../lib/mappers.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { resolveAudioPath } from '../lib/upload.js';
import {
  consumeRefreshToken,
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
  type SessionMetadata,
} from '../lib/refreshTokens.js';
import type { UserRow } from '../types.js';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  role: z.enum(['user', 'admin']).optional(),
  inviteCode: z.string().max(120).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
  expectedRole: z.enum(['user', 'admin']).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(500),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(20).max(500).optional(),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: passwordSchema,
});

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(72),
});

const AUTH_RATE_LIMIT = {
  rateLimit: { max: 10, timeWindow: '1 minute' },
};

interface SessionResponse {
  token: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: ReturnType<typeof mapAuthUser>;
}

function signToken(app: FastifyInstance, row: UserRow): string {
  return app.jwt.sign({
    sub: row.id,
    role: row.role,
    email: row.email,
  });
}

function sessionMetadata(request: FastifyRequest): SessionMetadata {
  const userAgent = request.headers['user-agent'];
  return {
    ipAddress: request.ip,
    userAgent:
      typeof userAgent === 'string' ? userAgent.slice(0, 300) : undefined,
  };
}

async function createSession(
  app: FastifyInstance,
  row: UserRow,
  request: FastifyRequest,
): Promise<SessionResponse> {
  const refresh = await issueRefreshToken(row.id, sessionMetadata(request));

  return {
    token: signToken(app, row),
    refreshToken: refresh.token,
    tokenType: 'Bearer',
    expiresIn: env.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    user: mapAuthUser(row),
  };
}

function noStore(reply: {
  header: (name: string, value: string) => unknown;
}): void {
  reply.header('Cache-Control', 'no-store');
  reply.header('Pragma', 'no-cache');
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/register',
    { config: AUTH_RATE_LIMIT },
    async (request, reply) => {
      const body = registerSchema.parse(request.body);
      const email = body.email.toLowerCase();
      const role = body.role ?? 'user';

      if (role === 'admin' && body.inviteCode !== env.ADMIN_INVITE_CODE) {
        throw new AppError(
          'A valid administrator invite code is required.',
          403,
          'Forbidden',
        );
      }

      const passwordHash = await hashPassword(body.password);
      const { rows } = await query<UserRow>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (lower(email)) DO NOTHING
         RETURNING id, name, email, password_hash, role, created_at, updated_at`,
        [body.name, email, passwordHash, role],
      );

      const row = rows[0];
      if (!row) {
        throw new AppError(
          'An account with this email already exists.',
          409,
          'Conflict',
        );
      }

      noStore(reply);
      return reply.code(201).send(await createSession(app, row, request));
    },
  );

  app.post('/login', { config: AUTH_RATE_LIMIT }, async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const email = body.email.toLowerCase();

    const { rows } = await query<UserRow>(
      'SELECT * FROM users WHERE lower(email) = $1',
      [email],
    );

    const row = rows[0];
    if (!row) {
      throw new AppError('Incorrect email or password.', 401, 'Unauthorized');
    }

    const valid = await verifyPassword(body.password, row.password_hash);
    if (!valid) {
      throw new AppError('Incorrect email or password.', 401, 'Unauthorized');
    }

    if (body.expectedRole && row.role !== body.expectedRole) {
      throw new AppError(
        body.expectedRole === 'admin'
          ? 'This account does not have administrator access.'
          : 'Please use the administrator sign-in for this account.',
        403,
        'Forbidden',
      );
    }

    noStore(reply);
    return createSession(app, row, request);
  });

  app.post(
    '/refresh',
    { config: AUTH_RATE_LIMIT },
    async (request, reply) => {
      const { refreshToken } = refreshSchema.parse(request.body);
      const consumed = await consumeRefreshToken(refreshToken);

      if (!consumed) {
        throw new AppError(
          'Your session has expired. Please sign in again.',
          401,
          'Unauthorized',
        );
      }

      const { rows } = await query<UserRow>(
        'SELECT * FROM users WHERE id = $1',
        [consumed.userId],
      );
      const row = rows[0];
      if (!row) {
        throw new AppError(
          'Your session is no longer valid.',
          401,
          'Unauthorized',
        );
      }

      noStore(reply);
      return createSession(app, row, request);
    },
  );

  app.get(
    '/me',
    { preHandler: app.authenticate },
    async (request, reply) => {
      noStore(reply);
      return request.authUser;
    },
  );

  app.post('/logout', async (request, reply) => {
    const parsed = logoutSchema.safeParse(request.body ?? {});
    if (parsed.success && parsed.data.refreshToken) {
      await revokeRefreshToken(parsed.data.refreshToken);
    }
    noStore(reply);
    return { ok: true };
  });

  app.post(
    '/logout-all',
    { preHandler: app.authenticate },
    async (request, reply) => {
      await revokeAllRefreshTokens(request.authUser!.id);
      noStore(reply);
      return { ok: true };
    },
  );

  app.patch(
    '/profile',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const body = profileSchema.parse(request.body);
      const { rows } = await query<UserRow>(
        `UPDATE users SET name = $2, updated_at = now()
         WHERE id = $1
         RETURNING id, name, email, password_hash, role, created_at, updated_at`,
        [request.authUser!.id, body.name],
      );

      const row = rows[0];
      if (!row) {
        throw new AppError('User not found.', 404, 'NotFound');
      }

      noStore(reply);
      return mapAuthUser(row);
    },
  );

  app.post(
    '/password',
    { preHandler: app.authenticate, config: AUTH_RATE_LIMIT },
    async (request, reply) => {
      const body = changePasswordSchema.parse(request.body);

      if (body.currentPassword === body.newPassword) {
        throw new AppError(
          'Choose a password that is different from your current one.',
          400,
          'BadRequest',
        );
      }

      const { rows } = await query<UserRow>(
        'SELECT * FROM users WHERE id = $1',
        [request.authUser!.id],
      );
      const row = rows[0];
      if (!row) {
        throw new AppError('User not found.', 404, 'NotFound');
      }

      const valid = await verifyPassword(
        body.currentPassword,
        row.password_hash,
      );
      if (!valid) {
        throw new AppError(
          'Your current password is incorrect.',
          400,
          'BadRequest',
        );
      }

      const passwordHash = await hashPassword(body.newPassword);
      await query(
        'UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1',
        [row.id, passwordHash],
      );
      await revokeAllRefreshTokens(row.id);

      noStore(reply);
      return createSession(
        app,
        { ...row, password_hash: passwordHash },
        request,
      );
    },
  );

  app.post(
    '/account/delete',
    { preHandler: app.authenticate, config: AUTH_RATE_LIMIT },
    async (request, reply) => {
      const body = deleteAccountSchema.parse(request.body);
      const user = request.authUser!;

      const { rows } = await query<UserRow>(
        'SELECT * FROM users WHERE id = $1',
        [user.id],
      );
      const row = rows[0];
      if (!row) {
        throw new AppError('User not found.', 404, 'NotFound');
      }

      const valid = await verifyPassword(body.password, row.password_hash);
      if (!valid) {
        throw new AppError(
          'Your password is incorrect.',
          400,
          'BadRequest',
        );
      }

      const { rows: audioRows } = await query<{ audio_path: string | null }>(
        'SELECT audio_path FROM analyses WHERE user_id = $1',
        [user.id],
      );

      // Cascades to analyses and refresh tokens.
      await query('DELETE FROM users WHERE id = $1', [user.id]);
      await Promise.all(
        audioRows
          .filter((audioRow) => audioRow.audio_path)
          .map((audioRow) =>
            rm(resolveAudioPath(audioRow.audio_path as string), {
              force: true,
            }),
          ),
      );

      noStore(reply);
      return reply.code(204).send();
    },
  );
}
