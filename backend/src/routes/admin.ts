import { rm } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { AppError } from '../lib/errors.js';
import { mapAnalysis, mapAuthUser } from '../lib/mappers.js';
import { hashPassword } from '../lib/password.js';
import { revokeAllRefreshTokens } from '../lib/refreshTokens.js';
import { resolveAudioPath } from '../lib/upload.js';
import type { AnalysisRow, AuthUser, UserRow } from '../types.js';

const userIdSchema = z.object({ id: z.string().uuid() });
const analysisIdSchema = z.object({ id: z.string().uuid() });
const roleSchema = z.object({ role: z.enum(['user', 'admin']) });

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  role: z.enum(['user', 'admin']).default('user'),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
  password: passwordSchema.optional(),
  role: z.enum(['user', 'admin']).optional(),
});

const USER_LIST_COLUMNS = 'id, name, email, role, created_at, updated_at';

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  created_at: Date;
  updated_at: Date;
  analysis_count: number;
  last_analysis_at: Date | null;
}

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', app.requireAdmin);

  app.get('/users', async () => {
    const { rows } = await query<AdminUserRow>(
      `SELECT
         u.id, u.name, u.email, u.role, u.created_at, u.updated_at,
         count(a.id)::int AS analysis_count,
         max(a.created_at) AS last_analysis_at
       FROM users u
       LEFT JOIN analyses a ON a.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
    );

    return rows.map((row) => ({
      ...mapAuthUser(row),
      analysisCount: row.analysis_count,
      lastAnalysisAt: row.last_analysis_at
        ? new Date(row.last_analysis_at).toISOString()
        : null,
    }));
  });

  app.post('/users', async (request, reply) => {
    const body = createUserSchema.parse(request.body);
    const email = body.email.toLowerCase();

    const passwordHash = await hashPassword(body.password);
    const { rows } = await query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (lower(email)) DO NOTHING
       RETURNING ${USER_LIST_COLUMNS}`,
      [body.name, email, passwordHash, body.role],
    );

    if (!rows[0]) {
      throw new AppError(
        'An account with that email already exists.',
        409,
        'Conflict',
      );
    }

    return reply.code(201).send({
      ...mapAuthUser(rows[0]),
      analysisCount: 0,
      lastAnalysisAt: null,
    });
  });

  app.patch('/users/:id', async (request) => {
    const { id } = userIdSchema.parse(request.params);
    const body = updateUserSchema.parse(request.body);
    const admin = request.authUser as AuthUser;

    const { rows: targetRows } = await query<UserRow>(
      `SELECT ${USER_LIST_COLUMNS} FROM users WHERE id = $1`,
      [id],
    );
    const target = targetRows[0];
    if (!target) {
      throw new AppError('User not found.', 404, 'NotFound');
    }

    const nextRole = body.role ?? target.role;

    if (id === admin.id && nextRole !== admin.role) {
      throw new AppError(
        'You cannot change your own administrator role.',
        400,
        'BadRequest',
      );
    }

    if (target.role === 'admin' && nextRole !== 'admin') {
      const { rows: countRows } = await query<{ count: number }>(
        "SELECT count(*)::int AS count FROM users WHERE role = 'admin'",
      );
      if ((countRows[0]?.count ?? 0) <= 1) {
        throw new AppError(
          'At least one administrator must remain.',
          400,
          'BadRequest',
        );
      }
    }

    const passwordHash = body.password
      ? await hashPassword(body.password)
      : null;

    const { rows } = await query<UserRow>(
      `UPDATE users
         SET name = $2,
             email = $3,
             role = $4,
             password_hash = COALESCE($5, password_hash),
             updated_at = now()
       WHERE id = $1
       RETURNING ${USER_LIST_COLUMNS}`,
      [
        id,
        body.name ?? target.name,
        (body.email ?? target.email).toLowerCase(),
        nextRole,
        passwordHash,
      ],
    );

    // A password reset or role change must invalidate existing sessions.
    if (passwordHash !== null || nextRole !== target.role) {
      await revokeAllRefreshTokens(id);
    }

    return mapAuthUser(rows[0]);
  });

  app.patch('/users/:id/role', async (request) => {
    const { id } = userIdSchema.parse(request.params);
    const { role } = roleSchema.parse(request.body);
    const admin = request.authUser as AuthUser;

    if (id === admin.id && role !== admin.role) {
      throw new AppError(
        'You cannot change your own administrator role.',
        400,
        'BadRequest',
      );
    }

    const { rows: targetRows } = await query<UserRow>(
      `SELECT ${USER_LIST_COLUMNS} FROM users WHERE id = $1`,
      [id],
    );
    const target = targetRows[0];
    if (!target) {
      throw new AppError('User not found.', 404, 'NotFound');
    }

    if (target.role === 'admin' && role !== 'admin') {
      const { rows: countRows } = await query<{ count: number }>(
        "SELECT count(*)::int AS count FROM users WHERE role = 'admin'",
      );
      if ((countRows[0]?.count ?? 0) <= 1) {
        throw new AppError(
          'At least one administrator must remain.',
          400,
          'BadRequest',
        );
      }
    }

    const { rows } = await query<UserRow>(
      `UPDATE users SET role = $2 WHERE id = $1
       RETURNING ${USER_LIST_COLUMNS}`,
      [id, role],
    );

    if (target.role !== role) {
      await revokeAllRefreshTokens(id);
    }

    return mapAuthUser(rows[0]);
  });

  app.delete('/users/:id', async (request) => {
    const { id } = userIdSchema.parse(request.params);
    const admin = request.authUser as AuthUser;

    if (id === admin.id) {
      throw new AppError(
        'You cannot delete your own account.',
        400,
        'BadRequest',
      );
    }

    const { rows } = await query<{ audio_path: string | null }>(
      'SELECT audio_path FROM analyses WHERE user_id = $1',
      [id],
    );

    const result = await query('DELETE FROM users WHERE id = $1', [id]);
    if (result.rowCount === 0) {
      throw new AppError('User not found.', 404, 'NotFound');
    }

    await Promise.all(
      rows
        .filter((row) => row.audio_path)
        .map((row) =>
          rm(resolveAudioPath(row.audio_path as string), { force: true }),
        ),
    );

    return { ok: true };
  });

  app.get('/analyses', async () => {
    const { rows } = await query<
      AnalysisRow & { owner_name: string; owner_email: string }
    >(
      `SELECT a.*, u.name AS owner_name, u.email AS owner_email
       FROM analyses a
       JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT 500`,
    );

    return rows.map((row) => {
      const dto = mapAnalysis(row);
      // Admins see metadata only — never a playback URL for someone's audio.
      return {
        ...dto,
        audioUrl: undefined,
        ownerName: row.owner_name,
        ownerEmail: row.owner_email,
      };
    });
  });

  app.delete('/analyses/:id', async (request) => {
    const { id } = analysisIdSchema.parse(request.params);

    const { rows } = await query<{ audio_path: string | null }>(
      'SELECT audio_path FROM analyses WHERE id = $1',
      [id],
    );
    if (!rows[0]) {
      throw new AppError('Analysis not found.', 404, 'NotFound');
    }

    await query('DELETE FROM analyses WHERE id = $1', [id]);
    if (rows[0].audio_path) {
      await rm(resolveAudioPath(rows[0].audio_path), { force: true });
    }

    return { ok: true };
  });

  app.get('/stats', async () => {
    const [{ rows: userRows }, { rows: analysisRows }] = await Promise.all([
      query<{
        total: number;
        admins: number;
        members: number;
        new_this_week: number;
      }>(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE role = 'admin')::int AS admins,
           count(*) FILTER (WHERE role = 'user')::int AS members,
           count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int
             AS new_this_week
         FROM users`,
      ),
      query<{
        total: number;
        human: number;
        ai: number;
        uncertain: number;
        failed: number;
        avg_confidence: number;
        avg_ai_probability: number;
        last_24h: number;
      }>(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE verdict = 'human')::int AS human,
           count(*) FILTER (WHERE verdict = 'ai')::int AS ai,
           count(*) FILTER (WHERE verdict = 'uncertain')::int AS uncertain,
           count(*) FILTER (WHERE status = 'failed')::int AS failed,
           coalesce(avg(confidence), 0)::float8 AS avg_confidence,
           coalesce(avg(ai_probability), 0)::float8 AS avg_ai_probability,
           count(*) FILTER (WHERE created_at >= now() - interval '24 hours')::int
             AS last_24h
         FROM analyses`,
      ),
    ]);

    const users = userRows[0];
    const analyses = analysisRows[0];

    return {
      users: {
        total: users.total,
        admins: users.admins,
        members: users.members,
        newThisWeek: users.new_this_week,
      },
      analyses: {
        total: analyses.total,
        human: analyses.human,
        ai: analyses.ai,
        uncertain: analyses.uncertain,
        failed: analyses.failed,
        last24h: analyses.last_24h,
        avgConfidence: analyses.avg_confidence,
        avgAiProbability: analyses.avg_ai_probability,
      },
    };
  });
}
