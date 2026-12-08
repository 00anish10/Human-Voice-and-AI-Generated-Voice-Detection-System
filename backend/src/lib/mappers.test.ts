import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnalysisRow, UserRow } from '../types.js';
import { mapAnalysis, mapAuthUser } from './mappers.js';

function makeRow(partial: Partial<AnalysisRow> = {}): AnalysisRow {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    user_id: '22222222-2222-2222-2222-222222222222',
    file_name: 'clip.wav',
    file_size: '1234',
    mime_type: 'audio/wav',
    status: 'completed',
    verdict: 'human',
    ai_probability: 0.2,
    human_probability: 0.8,
    confidence: 0.6,
    duration_sec: 2,
    sample_rate: 48_000,
    channels: 1,
    bitrate: 40,
    rms_db: -20,
    spectral_centroid_hz: 2_000,
    zero_crossing_rate: 0.1,
    dynamic_range_db: 12,
    spectral_flatness: 0.2,
    pitch_stability: 0.56,
    peak: null,
    quality_score: null,
    model_version: 'heuristic-1.0.0',
    source: 'live',
    error: null,
    audio_path: 'clip.wav',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    ...partial,
  };
}

test('maps a full analysis row', () => {
  const dto = mapAnalysis(makeRow());

  assert.equal(dto.id, '11111111-1111-1111-1111-111111111111');
  assert.equal(dto.fileSize, 1234);
  assert.equal(dto.audioUrl, `/api/analyses/${dto.id}/audio`);
  assert.equal(dto.metrics?.aiProbability, 0.2);
  assert.equal(dto.metrics?.peak, 1);
  assert.equal(dto.qualityScore, undefined);
  assert.equal(dto.source, 'live');
});

test('omits metrics and audio when not present', () => {
  const dto = mapAnalysis(
    makeRow({
      status: 'failed',
      verdict: null,
      ai_probability: null,
      human_probability: null,
      confidence: null,
      duration_sec: null,
      error: 'decode failed',
      audio_path: null,
    }),
  );

  assert.equal(dto.status, 'failed');
  assert.equal(dto.verdict, undefined);
  assert.equal(dto.metrics, undefined);
  assert.equal(dto.durationSec, undefined);
  assert.equal(dto.audioUrl, undefined);
  assert.equal(dto.error, 'decode failed');
});

test('maps a user row to the public shape', () => {
  const row: UserRow = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Jane Doe',
    email: 'jane@example.com',
    password_hash: 'hash',
    role: 'admin',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-02T00:00:00.000Z'),
  };

  const user = mapAuthUser(row);
  assert.deepEqual(user, {
    id: row.id,
    name: 'Jane Doe',
    email: 'jane@example.com',
    role: 'admin',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
});
