import type { FastifyInstance, FastifyRequest } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { accessTokenExpiresIn, env } from '../config/env.js';
import { query } from '../db/pool.js';
import { AppError } from '../lib/errors.js';
import { mapAuthUser } from '../lib/mappers.js';
import type { AuthUser, UserRole, UserRow } from '../types.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
    requireAdmin: (request: FastifyRequest) => Promise<void>;
  }

  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; role: UserRole; email: string };
    user: { sub: string; role: UserRole; email: string };
  }
}

const USER_COLUMNS =
  'id, name, email, password_hash, role, created_at, updated_at';

export async function registerAuth(app: FastifyInstance): Promise<void> {
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: accessTokenExpiresIn },
  });

  const authenticate = async (request: FastifyRequest): Promise<void> => {
    try {
      await request.jwtVerify();
    } catch {
      throw new AppError(
        'Authentication required.',
        401,
        'Unauthorized',
      );
    }

    const { rows } = await query<UserRow>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
      [request.user.sub],
    );

    const row = rows[0];
    if (!row) {
      throw new AppError(
        'Your session is no longer valid.',
        401,
        'Unauthorized',
      );
    }

    request.authUser = mapAuthUser(row);
  };

  app.decorate('authenticate', authenticate);

  app.decorate(
    'requireAdmin',
    async (request: FastifyRequest): Promise<void> => {
      await authenticate(request);
      if (request.authUser?.role !== 'admin') {
        throw new AppError(
          'Administrator access required.',
          403,
          'Forbidden',
        );
      }
    },
  );
}
