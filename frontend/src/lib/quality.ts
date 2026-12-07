import type { Analysis } from '../types';

export type QualityTone = 'good' | 'warn' | 'bad';

export interface QualityCheck {
  label: string;
  met: boolean;
}

export interface QualityIssue {
  severity: 'warn' | 'bad';
  title: string;
  detail: string;
}

export interface QualityReport {
  score: number;
  label: string;
  tone: QualityTone;
  checks: QualityCheck[];
  issues: QualityIssue[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function scale(value: number, start: number, span: number): number {
  return clamp((value - start) / span, 0, 1);
}

function deriveScore(
  durationSec: number,
  rmsDb: number,
  peak: number,
): number {
  const durationScore = clamp(durationSec / 4, 0, 1);
  const loudnessScore = scale(rmsDb, -50, 30);
  const clipPenalty = peak >= 0.995 ? 0.6 : peak >= 0.97 ? 0.85 : 1;
  const silencePenalty = peak < 0.01 ? 0.3 : 1;

  const base = 0.45 * durationScore + 0.55 * loudnessScore;
  return clamp(base * clipPenalty * silencePenalty, 0, 1);
}

export function analyzeQuality(analysis: Analysis): QualityReport | null {
  const metrics = analysis.metrics;
  if (!metrics) return null;

  const peak = typeof metrics.peak === 'number' ? metrics.peak : 1;
  const { durationSec, rmsDb, dynamicRangeDb } = metrics;

  const checks: QualityCheck[] = [
    { label: 'At least 2 seconds of audio', met: durationSec >= 2 },
    { label: 'Audible signal level', met: rmsDb > -40 },
    { label: 'No clipping', met: peak < 0.97 },
    { label: 'Natural dynamic range', met: dynamicRangeDb >= 3 },
  ];

  const issues: QualityIssue[] = [];
  if (peak < 0.01) {
    issues.push({
      severity: 'bad',
      title: 'Near-silent audio',
      detail:
        'Almost no signal was detected. Check that the correct file or microphone was used.',
    });
  }
  if (durationSec < 2) {
    issues.push({
      severity: 'warn',
      title: 'Sample is very short',
      detail:
        'Record or upload at least 2–5 seconds of continuous speech for a more reliable verdict.',
    });
  }
  if (rmsDb <= -40) {
    issues.push({
      severity: 'warn',
      title: 'Low recording volume',
      detail:
        'The signal is quiet. Move closer to the microphone or raise the input level.',
    });
  }
  if (peak >= 0.97) {
    issues.push({
      severity: 'bad',
      title: 'Possible clipping',
      detail:
        'Peaks are near full scale, which can distort the spectral cues the detector relies on.',
    });
  }
  if (dynamicRangeDb < 3 && peak >= 0.01) {
    issues.push({
      severity: 'warn',
      title: 'Limited dynamic range',
      detail:
        'The signal sounds heavily compressed or flat; natural speech usually varies more.',
    });
  }

  const score =
    typeof analysis.qualityScore === 'number'
      ? clamp(analysis.qualityScore, 0, 1)
      : deriveScore(durationSec, rmsDb, peak);

  const tone: QualityTone = score >= 0.72 ? 'good' : score >= 0.4 ? 'warn' : 'bad';
  const label =
    tone === 'good'
      ? 'Good sample'
      : tone === 'warn'
        ? 'Usable, but improvable'
        : 'Poor sample quality';

  return { score, label, tone, checks, issues };
}
