import pg from 'pg';
import type { QueryResult, QueryResultRow } from 'pg';
import { databaseUrl, env } from '../config/env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: databaseUrl,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error', error);
});

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function closePool(): Promise<void> {
  await pool.end();
}
