import type { AudioFeatures } from '../types.js';

export interface DecodedAudio {
  /** Mono samples in the range [-1, 1] (first channel only). */
  samples: Float32Array;
  sampleRate: number;
  channels: number;
  durationSec: number;
}

interface Spectrogram {
  width: number;
  height: number;
  data: Float32Array;
  fftSize: number;
  sampleRate: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length;

  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wReal = Math.cos(angle);
    const wImag = Math.sin(angle);

    for (let i = 0; i < n; i += len) {
      let curReal = 1;
      let curImag = 0;
      for (let j = 0; j < len / 2; j += 1) {
        const uReal = real[i + j];
        const uImag = imag[i + j];
        const half = i + j + len / 2;
        const vReal = real[half] * curReal - imag[half] * curImag;
        const vImag = real[half] * curImag + imag[half] * curReal;

        real[i + j] = uReal + vReal;
        imag[i + j] = uImag + vImag;
        real[half] = uReal - vReal;
        imag[half] = uImag - vImag;

        const nextReal = curReal * wReal - curImag * wImag;
        curImag = curReal * wImag + curImag * wReal;
        curReal = nextReal;
      }
    }
  }
}

/**
 * Mirrors the browser-side spectrogram used by the client so server-derived
 * features stay on the same scale as the heuristic's calibration.
 */
function computeSpectrogram(
  decoded: DecodedAudio,
  fftSize = 256,
  maxFrames = 420,
): Spectrogram {
  const samples = decoded.samples;
  const half = fftSize / 2;
  const span = Math.max(0, samples.length - fftSize);

  let hop = 128;
  let frames = Math.max(1, Math.floor(span / hop) + 1);
  if (frames > maxFrames) {
    hop = Math.max(1, Math.ceil(span / maxFrames));
    frames = Math.max(1, Math.floor(span / hop) + 1);
  }

  const window = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i += 1) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (fftSize - 1));
  }

  const data = new Float32Array(frames * half);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  let globalMax = 0;

  for (let frame = 0; frame < frames; frame += 1) {
    const offset = frame * hop;
    for (let i = 0; i < fftSize; i += 1) {
      const sample = offset + i < samples.length ? samples[offset + i] : 0;
      real[i] = sample * window[i];
      imag[i] = 0;
    }

    fftInPlace(real, imag);

    for (let bin = 0; bin < half; bin += 1) {
      const magnitude = Math.hypot(real[bin], imag[bin]);
      const db = 20 * Math.log10(magnitude + 1e-9);
      const normalized = Math.min(1, Math.max(0, (db + 90) / 90));
      data[frame * half + bin] = normalized;
      if (normalized > globalMax) globalMax = normalized;
    }
  }

  if (globalMax > 0) {
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.min(1, data[i] / globalMax);
    }
  }

  return {
    width: frames,
    height: half,
    data,
    fftSize,
    sampleRate: decoded.sampleRate,
  };
}

export function computeAudioFeatures(decoded: DecodedAudio): AudioFeatures {
  const channel = decoded.samples;
  let sumSquares = 0;
  let peak = 0;
  let zeroCrossings = 0;

  for (let i = 0; i < channel.length; i += 1) {
    const sample = channel[i];
    sumSquares += sample * sample;
    const abs = Math.abs(sample);
    if (abs > peak) peak = abs;
    if (i > 0 && (channel[i - 1] >= 0) !== (sample >= 0)) {
      zeroCrossings += 1;
    }
  }

  const rms = channel.length > 0 ? Math.sqrt(sumSquares / channel.length) : 0;
  const spectrogram = computeSpectrogram(decoded);
  const { width, height, data } = spectrogram;

  let centroidWeighted = 0;
  let centroidTotal = 0;
  let logSum = 0;
  let linSum = 0;
  let spectralCount = 0;

  const binHz = decoded.sampleRate / spectrogram.fftSize;

  for (let frame = 0; frame < width; frame += 1) {
    for (let bin = 1; bin < height; bin += 1) {
      const magnitude = data[frame * height + bin];
      centroidWeighted += magnitude * bin * binHz;
      centroidTotal += magnitude;
      logSum += Math.log(magnitude + 1e-6);
      linSum += magnitude;
      spectralCount += 1;
    }
  }

  const spectralCentroidHz =
    centroidTotal > 0 ? centroidWeighted / centroidTotal : 0;
  const arithmetic = spectralCount > 0 ? linSum / spectralCount : 0;
  const geometric = spectralCount > 0 ? Math.exp(logSum / spectralCount) : 0;
  const spectralFlatness =
    arithmetic > 0 ? Math.min(1, geometric / arithmetic) : 0;

  return {
    durationSec: decoded.durationSec,
    sampleRate: decoded.sampleRate,
    channels: decoded.channels,
    rmsDb: rms > 0 ? 20 * Math.log10(rms) : -90,
    spectralCentroidHz,
    zeroCrossingRate:
      channel.length > 0 ? zeroCrossings / channel.length : 0,
    dynamicRangeDb: rms > 0 && peak > 0 ? 20 * Math.log10(peak / rms) : 0,
    spectralFlatness,
    peak: clamp(peak, 0, 1),
  };
}
