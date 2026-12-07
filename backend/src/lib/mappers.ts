import type {
  AnalysisDto,
  AnalysisRow,
  AuthUser,
  UserRow,
} from '../types.js';

type AuthUserRow = Pick<
  UserRow,
  'id' | 'name' | 'email' | 'role' | 'created_at'
>;

export function mapAuthUser(row: AuthUserRow): AuthUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: toIso(row.created_at),
  };
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function num(value: number | string | null, fallback = 0): number {
  if (value === null) return fallback;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function mapAnalysis(row: AnalysisRow): AnalysisDto {
  const hasMetrics = row.ai_probability !== null;

  return {
    id: row.id,
    fileName: row.file_name,
    fileSize: num(row.file_size),
    mimeType: row.mime_type,
    createdAt: toIso(row.created_at),
    status: row.status,
    verdict: row.verdict ?? undefined,
    metrics: hasMetrics
      ? {
          aiProbability: num(row.ai_probability),
          humanProbability: num(row.human_probability),
          confidence: num(row.confidence),
          durationSec: num(row.duration_sec),
          sampleRate: num(row.sample_rate),
          channels: num(row.channels),
          bitrate: num(row.bitrate),
          rmsDb: num(row.rms_db),
          spectralCentroidHz: num(row.spectral_centroid_hz),
          zeroCrossingRate: num(row.zero_crossing_rate),
          dynamicRangeDb: num(row.dynamic_range_db),
          spectralFlatness: num(row.spectral_flatness),
          pitchStability: num(row.pitch_stability),
          peak: row.peak === null ? 1 : num(row.peak),
        }
      : undefined,
    modelVersion: row.model_version,
    durationSec: row.duration_sec === null ? undefined : num(row.duration_sec),
    source: 'live',
    error: row.error ?? undefined,
    audioUrl: row.audio_path ? `/api/analyses/${row.id}/audio` : undefined,
    qualityScore:
      row.quality_score === null ? undefined : num(row.quality_score),
  };
}
