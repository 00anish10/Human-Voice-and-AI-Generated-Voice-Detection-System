export type UserRole = 'user' | 'admin';

export type Verdict = 'human' | 'ai' | 'uncertain';

export type AnalysisStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface AnalysisMetrics {
  aiProbability: number;
  humanProbability: number;
  confidence: number;
  durationSec: number;
  sampleRate: number;
  channels: number;
  bitrate: number;
  rmsDb: number;
  spectralCentroidHz: number;
  zeroCrossingRate: number;
  dynamicRangeDb: number;
  spectralFlatness: number;
  pitchStability: number;
  peak: number;
}

export interface AnalysisDto {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  createdAt: string;
  status: AnalysisStatus;
  verdict?: Verdict;
  metrics?: AnalysisMetrics;
  modelVersion: string;
  durationSec?: number;
  source: 'live';
  error?: string;
  audioUrl?: string;
  qualityScore?: number;
}

export interface AnalysisRow {
  id: string;
  user_id: string;
  file_name: string;
  file_size: string;
  mime_type: string;
  status: AnalysisStatus;
  verdict: Verdict | null;
  ai_probability: number | null;
  human_probability: number | null;
  confidence: number | null;
  duration_sec: number | null;
  sample_rate: number | null;
  channels: number | null;
  bitrate: number | null;
  rms_db: number | null;
  spectral_centroid_hz: number | null;
  zero_crossing_rate: number | null;
  dynamic_range_db: number | null;
  spectral_flatness: number | null;
  pitch_stability: number | null;
  peak: number | null;
  quality_score: number | null;
  model_version: string;
  source: string;
  error: string | null;
  audio_path: string | null;
  created_at: Date;
}

export interface AudioFeatures {
  durationSec: number;
  sampleRate: number;
  channels: number;
  rmsDb: number;
  spectralCentroidHz: number;
  zeroCrossingRate: number;
  dynamicRangeDb: number;
  spectralFlatness: number;
  peak: number;
}
