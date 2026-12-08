import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, rm, writeFile } from 'node:fs/promises';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';
import { scoreWithAiService } from '../lib/aiClient.js';
import { detectVoice, MODEL_VERSION } from '../lib/detection.js';
import { AppError } from '../lib/errors.js';
import { mapAnalysis } from '../lib/mappers.js';
import { extractWavFeatures } from '../lib/wav.js';
import {
  contentDisposition,
  detectAudioType,
  readMultipart,
  resolveAudioPath,
} from '../lib/upload.js';
import type { AnalysisRow, AudioFeatures, AuthUser } from '../types.js';

// Type/sanity checks only — values are clamped below. Older or edge-case
// clients can legitimately produce out-of-range numbers (e.g. rmsDb = -400 for
// near-silent audio) and those should not fail the whole upload.
const featuresSchema = z.object({
  durationSec: z.number().positive(),
  sampleRate: z.number().positive(),
  channels: z.number().int().positive(),
  rmsDb: z.number(),
  spectralCentroidHz: z.number(),
  zeroCrossingRate: z.number(),
  dynamicRangeDb: z.number(),
  spectralFlatness: z.number(),
  // Default keeps older clients (pre-peak) working; WAV is re-measured anyway.
  peak: z.number().optional().default(1),
});

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

const paramsSchema = z.object({ id: z.string().uuid() });
const thresholdSchema = z.coerce.number().min(0.5).max(0.95).optional();

function parseClientFeatures(
  raw: string | undefined,
  log?: FastifyBaseLogger,
): AudioFeatures {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw ?? '');
  } catch {
    log?.warn('Client sent malformed audio features JSON.');
    throw new AppError(
      'Valid audio features are required.',
      400,
      'ValidationError',
    );
  }

  const result = featuresSchema.safeParse(parsed);
  if (!result.success) {
    log?.warn(
      { issues: result.error.issues },
      'Client audio features failed validation.',
    );
    throw new AppError(
      'Valid audio features are required.',
      400,
      'ValidationError',
    );
  }

  const features = result.data;
  return {
    durationSec: clamp(features.durationSec, 0.01, 60 * 60),
    sampleRate: clamp(features.sampleRate, 1, 384_000),
    channels: Math.round(clamp(features.channels, 1, 8)),
    rmsDb: clamp(features.rmsDb, -160, 20),
    spectralCentroidHz: clamp(features.spectralCentroidHz, 0, 48_000),
    zeroCrossingRate: clamp(features.zeroCrossingRate, 0, 1),
    dynamicRangeDb: clamp(features.dynamicRangeDb, 0, 160),
    spectralFlatness: clamp(features.spectralFlatness, 0, 1),
    peak: clamp(features.peak, 0, 1),
  };
}

async function findAnalysis(
  id: string,
  user: AuthUser,
): Promise<AnalysisRow> {
  // Owner-only on purpose: administrators manage metadata through /api/admin
  // and must never be able to fetch another user's audio.
  const { rows } = await query<AnalysisRow>(
    'SELECT * FROM analyses WHERE id = $1 AND user_id = $2',
    [id, user.id],
  );

  const row = rows[0];
  if (!row) {
    throw new AppError('Analysis not found.', 404, 'NotFound');
  }
  return row;
}

export async function analysisRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const user = request.authUser as AuthUser;
      const { file, fields } = await readMultipart(request);

      const audio = detectAudioType(file.buffer);
      if (!audio) {
        throw new AppError(
          'Unsupported or invalid audio file. Upload WAV, MP3, M4A, OGG, FLAC or WebM.',
          415,
          'UnsupportedMediaType',
        );
      }

      // WAV is decoded and measured on the server so the verdict cannot be
      // forged by tampering with client-side features. Compressed formats fall
      // back to features computed in the browser.
      let features: AudioFeatures;
      if (audio.mimeType === 'audio/wav') {
        const verified = extractWavFeatures(file.buffer);
        if (verified) {
          features = verified;
        } else {
          request.log.warn(
            'WAV could not be decoded server-side; using client features.',
          );
          features = parseClientFeatures(fields.features, request.log);
        }
      } else {
        features = parseClientFeatures(fields.features, request.log);
      }

      const threshold =
        thresholdSchema.parse(fields.threshold) ?? env.DECISION_THRESHOLD;

      const id = randomUUID();
      const storedName = `${id}${audio.extension}`;
      const filePath = resolveAudioPath(storedName);
      await writeFile(filePath, file.buffer);

      const aiProbability = await scoreWithAiService(
        features,
        file.size,
        threshold,
      );
      const detection = detectVoice(
        features,
        file.size,
        threshold,
        aiProbability ?? undefined,
      );
      const metrics = detection.metrics;

      let inserted: AnalysisRow;
      try {
        const { rows } = await query<AnalysisRow>(
          `INSERT INTO analyses (
             id, user_id, file_name, file_size, mime_type, status, verdict,
             ai_probability, human_probability, confidence, duration_sec,
             sample_rate, channels, bitrate, rms_db, spectral_centroid_hz,
             zero_crossing_rate, dynamic_range_db, spectral_flatness,
             pitch_stability, peak, quality_score, model_version, source,
             audio_path
           ) VALUES (
             $1, $2, $3, $4, $5, 'completed', $6,
             $7, $8, $9, $10,
             $11, $12, $13, $14, $15,
             $16, $17, $18,
             $19, $20, $21, $22, 'live', $23
           ) RETURNING *`,
          [
            id,
            user.id,
            file.fileName,
            file.size,
            audio.mimeType,
            detection.verdict,
            metrics.aiProbability,
            metrics.humanProbability,
            metrics.confidence,
            metrics.durationSec,
            metrics.sampleRate,
            metrics.channels,
            metrics.bitrate,
            metrics.rmsDb,
            metrics.spectralCentroidHz,
            metrics.zeroCrossingRate,
            metrics.dynamicRangeDb,
            metrics.spectralFlatness,
            metrics.pitchStability,
            metrics.peak,
            detection.qualityScore,
            MODEL_VERSION,
            storedName,
          ],
        );
        inserted = rows[0];
      } catch (error) {
        await rm(filePath, { force: true });
        throw error;
      }

      return reply.code(201).send(mapAnalysis(inserted));
    },
  );

  app.get(
    '/',
    { preHandler: app.authenticate },
    async (request) => {
      const user = request.authUser as AuthUser;
      const { rows } = await query<AnalysisRow>(
        `SELECT * FROM analyses
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 200`,
        [user.id],
      );
      return rows.map(mapAnalysis);
    },
  );

  app.get(
    '/:id',
    { preHandler: app.authenticate },
    async (request) => {
      const { id } = paramsSchema.parse(request.params);
      const row = await findAnalysis(id, request.authUser as AuthUser);
      return mapAnalysis(row);
    },
  );

  app.get(
    '/:id/audio',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { id } = paramsSchema.parse(request.params);
      const row = await findAnalysis(id, request.authUser as AuthUser);

      if (!row.audio_path) {
        throw new AppError(
          'Audio is not available for this analysis.',
          404,
          'NotFound',
        );
      }

      const filePath = resolveAudioPath(row.audio_path);
      try {
        await access(filePath);
      } catch {
        throw new AppError(
          'Audio file is no longer available.',
          404,
          'NotFound',
        );
      }

      reply.type(row.mime_type || 'application/octet-stream');
      reply.header('Content-Disposition', contentDisposition(row.file_name));
      return reply.send(createReadStream(filePath));
    },
  );

  app.delete(
    '/:id',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { id } = paramsSchema.parse(request.params);
      const row = await findAnalysis(id, request.authUser as AuthUser);

      await query('DELETE FROM analyses WHERE id = $1', [id]);

      if (row.audio_path) {
        await rm(resolveAudioPath(row.audio_path), { force: true });
      }

      return reply.code(204).send();
    },
  );

  app.delete(
    '/',
    { preHandler: app.authenticate },
    async (request) => {
      const user = request.authUser as AuthUser;
      const { rows } = await query<{ audio_path: string | null }>(
        'SELECT audio_path FROM analyses WHERE user_id = $1',
        [user.id],
      );

      await query('DELETE FROM analyses WHERE user_id = $1', [user.id]);
      await Promise.all(
        rows
          .filter((row) => row.audio_path)
          .map((row) =>
            rm(resolveAudioPath(row.audio_path as string), { force: true }),
          ),
      );

      return { ok: true, deleted: rows.length };
    },
  );
}
