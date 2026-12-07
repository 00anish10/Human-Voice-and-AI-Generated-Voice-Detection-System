-- 003_analysis_quality.sql
-- Persist signal headroom and overall sample quality for each analysis.

ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS peak DOUBLE PRECISION
    CHECK (peak IS NULL OR (peak >= 0 AND peak <= 1));

ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS quality_score DOUBLE PRECISION
    CHECK (quality_score IS NULL OR (quality_score >= 0 AND quality_score <= 1));
