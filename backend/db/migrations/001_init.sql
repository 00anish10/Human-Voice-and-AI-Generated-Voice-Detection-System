-- 001_init.sql
-- Core schema for the Human vs AI Voice Detection system.

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email         TEXT NOT NULL CHECK (position('@' IN email) > 1),
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique
  ON users (lower(email));

CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
CREATE INDEX IF NOT EXISTS users_created_at_idx ON users (created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_set_updated_at ON users;
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS analyses (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  file_name             TEXT NOT NULL,
  file_size             BIGINT NOT NULL CHECK (file_size >= 0),
  mime_type             TEXT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'completed'
                          CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  verdict               TEXT CHECK (verdict IN ('human', 'ai', 'uncertain')),
  ai_probability        DOUBLE PRECISION CHECK (ai_probability BETWEEN 0 AND 1),
  human_probability     DOUBLE PRECISION CHECK (human_probability BETWEEN 0 AND 1),
  confidence            DOUBLE PRECISION CHECK (confidence BETWEEN 0 AND 1),
  duration_sec          DOUBLE PRECISION CHECK (duration_sec >= 0),
  sample_rate           INTEGER CHECK (sample_rate > 0),
  channels              INTEGER CHECK (channels > 0),
  bitrate               DOUBLE PRECISION,
  rms_db                DOUBLE PRECISION,
  spectral_centroid_hz  DOUBLE PRECISION,
  zero_crossing_rate    DOUBLE PRECISION,
  dynamic_range_db      DOUBLE PRECISION,
  spectral_flatness     DOUBLE PRECISION,
  pitch_stability       DOUBLE PRECISION,
  model_version         TEXT NOT NULL DEFAULT 'heuristic-1.0.0',
  source                TEXT NOT NULL DEFAULT 'live',
  error                 TEXT,
  audio_path            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS analyses_user_created_idx
  ON analyses (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS analyses_verdict_idx ON analyses (verdict);
CREATE INDEX IF NOT EXISTS analyses_created_at_idx ON analyses (created_at DESC);

-- Convenience view for reporting in pgAdmin.
CREATE OR REPLACE VIEW analysis_overview AS
SELECT
  a.id,
  a.file_name,
  a.status,
  a.verdict,
  round((a.ai_probability * 100)::numeric, 2) AS ai_probability_pct,
  a.duration_sec,
  a.created_at,
  u.id   AS user_id,
  u.name AS user_name,
  u.email AS user_email
FROM analyses a
JOIN users u ON u.id = a.user_id;
