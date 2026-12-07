import type { AudioFeatures } from '../types.js';
import { computeAudioFeatures, type DecodedAudio } from './audioFeatures.js';

const FORMAT_PCM = 1;
const FORMAT_FLOAT = 3;
const FORMAT_EXTENSIBLE = 0xfffe;

interface WavFormat {
  audioFormat: number;
  channels: number;
  sampleRate: number;
  blockAlign: number;
  bitsPerSample: number;
}

function readInt24LE(buffer: Buffer, offset: number): number {
  const value =
    buffer[offset] | (buffer[offset + 1] << 8) | (buffer[offset + 2] << 16);
  return value & 0x800000 ? value - 0x1000000 : value;
}

/**
 * Parses uncompressed (PCM / IEEE float) WAV data into mono samples. Returns
 * null for compressed WAV variants, malformed files, or unsupported layouts so
 * callers can fall back to client-reported features.
 */
export function decodeWav(buffer: Buffer): DecodedAudio | null {
  if (
    buffer.length < 44 ||
    buffer.toString('latin1', 0, 4) !== 'RIFF' ||
    buffer.toString('latin1', 8, 12) !== 'WAVE'
  ) {
    return null;
  }

  let format: WavFormat | null = null;
  let dataOffset = -1;
  let dataSize = 0;
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('latin1', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;

    if (id === 'fmt ') {
      if (size < 16 || body + 16 > buffer.length) return null;
      let audioFormat = buffer.readUInt16LE(body);
      const channels = buffer.readUInt16LE(body + 2);
      const sampleRate = buffer.readUInt32LE(body + 4);
      const blockAlign = buffer.readUInt16LE(body + 12);
      const bitsPerSample = buffer.readUInt16LE(body + 14);

      if (
        audioFormat === FORMAT_EXTENSIBLE &&
        size >= 40 &&
        body + 26 <= buffer.length
      ) {
        audioFormat = buffer.readUInt16LE(body + 24);
      }

      format = { audioFormat, channels, sampleRate, blockAlign, bitsPerSample };
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = Math.min(size, buffer.length - body);
    }

    const advance = body + size + (size % 2);
    if (advance <= offset) break;
    offset = advance;
  }

  if (!format || dataOffset < 0) return null;

  const { audioFormat, channels, sampleRate, bitsPerSample } = format;
  if (audioFormat !== FORMAT_PCM && audioFormat !== FORMAT_FLOAT) return null;
  if (channels < 1 || channels > 8) return null;
  if (sampleRate < 1 || sampleRate > 384_000) return null;
  if (![8, 16, 24, 32].includes(bitsPerSample)) return null;

  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  const frames = Math.floor(dataSize / blockAlign);
  if (frames <= 0) return null;

  const samples = new Float32Array(frames);
  const isFloat = audioFormat === FORMAT_FLOAT;

  for (let frame = 0; frame < frames; frame += 1) {
    const base = dataOffset + frame * blockAlign;
    let value: number;

    if (isFloat) {
      value = buffer.readFloatLE(base);
    } else if (bitsPerSample === 8) {
      value = (buffer[base] - 128) / 128;
    } else if (bitsPerSample === 16) {
      value = buffer.readInt16LE(base) / 32_768;
    } else if (bitsPerSample === 24) {
      value = readInt24LE(buffer, base) / 8_388_608;
    } else {
      value = buffer.readInt32LE(base) / 2_147_483_648;
    }

    samples[frame] = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
  }

  return {
    samples,
    sampleRate,
    channels,
    durationSec: frames / sampleRate,
  };
}

/** Fully derives acoustic features from a WAV file, or null if unsupported. */
export function extractWavFeatures(buffer: Buffer): AudioFeatures | null {
  const decoded = decodeWav(buffer);
  return decoded ? computeAudioFeatures(decoded) : null;
}
