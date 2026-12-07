export type Verdict = 'human' | 'ai' | 'uncertain';

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export type AnalysisStatus = 'queued' | 'processing' | 'completed' | 'failed';

export type DataMode = 'demo' | 'live';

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

export interface Analysis {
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
  source: DataMode;
  error?: string;
  audioUrl?: string;
  qualityScore?: number;
}

export interface Settings {
  mode: DataMode;
  apiBaseUrl: string;
  decisionThreshold: number;
  reduceMotion: boolean;
  autoAnalyze: boolean;
}

export interface Stats {
  total: number;
  human: number;
  ai: number;
  uncertain: number;
  avgConfidence: number;
  avgAiProbability: number;
}

export interface AdminUser extends AuthUser {
  analysisCount: number;
  lastAnalysisAt: string | null;
}

export interface AdminAnalysis extends Analysis {
  ownerName: string;
  ownerEmail: string;
}

export interface AdminStats {
  users: {
    total: number;
    admins: number;
    members: number;
    newThisWeek: number;
  };
  analyses: {
    total: number;
    human: number;
    ai: number;
    uncertain: number;
    failed: number;
    last24h: number;
    avgConfidence: number;
    avgAiProbability: number;
  };
}

export type AnalyzeStage =
  | 'idle'
  | 'decoding'
  | 'features'
  | 'model'
  | 'finalizing'
  | 'done'
  | 'error';

export interface AnalyzeProgress {
  stage: AnalyzeStage;
  percent: number;
  label: string;
}

export interface HealthResult {
  ok: boolean;
  service?: string;
  version?: string;
  latencyMs?: number;
  error?: string;
}

export interface AnalysisService {
  readonly mode: DataMode;
  list(): Promise<Analysis[]>;
  get(id: string): Promise<Analysis | null>;
  analyze(
    file: File,
    onProgress: (progress: AnalyzeProgress) => void,
  ): Promise<Analysis>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  health(): Promise<HealthResult>;
}
