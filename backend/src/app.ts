import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { corsOrigins, env, trustProxy } from './config/env.js';
import { query } from './db/pool.js';
import { AppError } from './lib/errors.js';
import { ensureUploadsDir } from './lib/upload.js';
import { registerAuth } from './plugins/auth.js';
import { adminRoutes } from './routes/admin.js';
import { analysisRoutes } from './routes/analyses.js';
import { authRoutes } from './routes/auth.js';

const DATABASE_ERROR_MAP: Record<
  string,
  { statusCode: number; error: string; message: string }
> = {
  '23505': {
    statusCode: 409,
    error: 'Conflict',
    message: 'A record with that value already exists.',
  },
  '23503': {
    statusCode: 409,
    error: 'Conflict',
    message: 'The referenced record is in use or does not exist.',
  },
  '23514': {
    statusCode: 400,
    error: 'ValidationError',
    message: 'A value violates a database constraint.',
  },
  '22001': {
    statusCode: 400,
    error: 'ValidationError',
    message: 'One of the values is too long.',
  },
  '22P02': {
    statusCode: 400,
    error: 'ValidationError',
    message: 'One of the provided identifiers is invalid.',
  },
};

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
    },
    trustProxy,
    bodyLimit: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  });

  await app.register(helmet);
  await app.register(cors, {
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
  });
  await app.register(multipart, {
    limits: {
      fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
      files: 1,
      fields: 10,
    },
  });

  await registerAuth(app);
  await ensureUploadsDir();

  app.get('/health', async (_request, reply) => {
    try {
      await query('SELECT 1');
    } catch (error) {
      app.log.error(error, 'Database health check failed');
      return reply.code(503).send({
        status: 'degraded',
        service: 'backend',
        database: 'unavailable',
        timestamp: new Date().toISOString(),
      });
    }

    return {
      status: 'ok',
      service: 'backend',
      database: 'ok',
      timestamp: new Date().toISOString(),
    };
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send({
      error: 'NotFound',
      message: `Route ${request.method} ${request.url} not found.`,
    });
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply
        .code(error.statusCode)
        .send({ error: error.code, message: error.message });
    }

    if (error instanceof ZodError) {
      const first = error.issues[0];
      const prefix =
        first && first.path.length > 0 ? `${first.path.join('.')}: ` : '';
      return reply.code(400).send({
        error: 'ValidationError',
        message: first
          ? `${prefix}${first.message}`
          : 'The request data is invalid.',
        issues: error.issues,
      });
    }

    const databaseError = error as { code?: unknown };
    if (typeof databaseError.code === 'string') {
      const mapped = DATABASE_ERROR_MAP[databaseError.code];
      if (mapped) {
        return reply
          .code(mapped.statusCode)
          .send({ error: mapped.error, message: mapped.message });
      }
    }

    const requestError = error as {
      statusCode?: number;
      code?: string;
      message?: string;
    };
    const statusCode = requestError.statusCode;
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({
        error: requestError.code ?? 'RequestError',
        message: requestError.message ?? 'The request could not be processed.',
      });
    }

    request.log.error(error);
    return reply.code(500).send({
      error: 'InternalServerError',
      message: 'An unexpected error occurred.',
    });
  });

  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(analysisRoutes, { prefix: '/api/analyses' });
  await app.register(adminRoutes, { prefix: '/api/admin' });

  return app;
}
