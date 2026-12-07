import { createHash, randomBytes } from 'node:crypto';
import { refreshTokenExpiresInDays } from '../config/env.js';
import { query } from '../db/pool.js';

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export interface IssuedRefreshToken {
  id: string;
  token: string;
  expiresAt: Date;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function buildExpiry(): Date {
  return new Date(
    Date.now() + refreshTokenExpiresInDays * 24 * 60 * 60 * 1000,
  );
}

export async function issueRefreshToken(
  userId: string,
  metadata: SessionMetadata = {},
): Promise<IssuedRefreshToken> {
  const token = randomBytes(48).toString('base64url');
  const expiresAt = buildExpiry();

  const { rows } = await query<{ id: string }>(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [
      userId,
      hashToken(token),
      expiresAt.toISOString(),
      metadata.userAgent ?? null,
      metadata.ipAddress ?? null,
    ],
  );

  return { id: rows[0].id, token, expiresAt };
}

export async function consumeRefreshToken(
  token: string,
): Promise<{ id: string; userId: string } | null> {
  const { rows } = await query<{ id: string; user_id: string }>(
    `UPDATE refresh_tokens
     SET revoked_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
     RETURNING id, user_id`,
    [hashToken(token)],
  );

  const row = rows[0];
  return row ? { id: row.id, userId: row.user_id } : null;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  await query(
    `UPDATE refresh_tokens
     SET revoked_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [hashToken(token)],
  );
}

export async function revokeAllRefreshTokens(userId: string): Promise<void> {
  await query(
    `UPDATE refresh_tokens
     SET revoked_at = now()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
}

export async function pruneExpiredRefreshTokens(): Promise<void> {
  await query(
    `DELETE FROM refresh_tokens
     WHERE expires_at < now() - interval '30 days'`,
  );
}
