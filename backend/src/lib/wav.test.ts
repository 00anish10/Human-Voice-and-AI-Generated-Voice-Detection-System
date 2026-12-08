import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeWav, extractWavFeatures } from './wav.js';

interface WavOptions {
  sampleRate?: number;
  channels?: number;
  samples: number[];
  audioFormat?: number;
}

function buildWav({
  sampleRate = 8_000,
  channels = 1,
  samples,
  audioFormat = 1,
}: WavOptions): Buffer {
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0, 'latin1');
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8, 'latin1');
  buffer.write('fmt ', 12, 'latin1');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(audioFormat, 20);
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'latin1');
  buffer.writeUInt32LE(dataSize, 40);

  samples.forEach((sample, index) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    buffer.writeInt16LE(Math.round(clamped * 32_767), 44 + index * 2);
  });

  return buffer;
}

function sine(frames: number, sampleRate: number, frequency: number): number[] {
  return Array.from({ length: frames }, (_, index) =>
    Math.sin((2 * Math.PI * frequency * index) / sampleRate) * 0.8,
  );
}

test('decodes PCM16 WAV into mono samples', () => {
  const wav = buildWav({ samples: sine(4_000, 8_000, 440) });
  const decoded = decodeWav(wav);

  assert.ok(decoded);
  assert.equal(decoded.sampleRate, 8_000);
  assert.equal(decoded.channels, 1);
  assert.equal(decoded.samples.length, 4_000);
  assert.ok(Math.abs(decoded.durationSec - 0.5) < 0.001);
});

test('derives finite features from a WAV', () => {
  const wav = buildWav({ samples: sine(4_000, 8_000, 440) });
  const features = extractWavFeatures(wav);

  assert.ok(features);
  assert.ok(Math.abs(features.durationSec - 0.5) < 0.01);
  assert.equal(features.sampleRate, 8_000);
  assert.equal(features.channels, 1);
  assert.ok(features.peak > 0.5 && features.peak <= 1);
  for (const value of [
    features.rmsDb,
    features.spectralCentroidHz,
    features.zeroCrossingRate,
    features.dynamicRangeDb,
    features.spectralFlatness,
  ]) {
    assert.ok(Number.isFinite(value), `expected a finite value, got ${value}`);
  }
});

test('rejects compressed, truncated and non-WAV payloads', () => {
  const compressed = buildWav({
    samples: sine(100, 8_000, 440),
    audioFormat: 2,
  });
  assert.equal(decodeWav(compressed), null);

  const truncated = buildWav({ samples: sine(100, 8_000, 440) }).subarray(0, 20);
  assert.equal(decodeWav(truncated), null);

  assert.equal(decodeWav(Buffer.from('not a wav file at all', 'latin1')), null);
});
