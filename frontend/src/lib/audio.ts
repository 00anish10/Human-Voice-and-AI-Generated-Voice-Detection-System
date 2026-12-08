export interface WaveformData {
  peaks: number[];
  duration: number;
}

export interface SpectrogramData {
  width: number;
  height: number;
  data: Float32Array;
  fftSize: number;
  sampleRate: number;
  duration: number;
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

export async function decodeAudioFile(file: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const context = new AudioContext();
  try {
    return await context.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await context.close();
  }
}

export function computeWaveform(
  buffer: AudioBuffer,
  buckets = 220,
): WaveformData {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / buckets));
  const peaks: number[] = [];
  let max = 0;

  for (let i = 0; i < buckets; i += 1) {
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j += 1) {
      const value = Math.abs(channel[j]);
      if (value > peak) peak = value;
    }
    peaks.push(peak);
    if (peak > max) max = peak;
  }

  if (max > 0) {
    for (let i = 0; i < peaks.length; i += 1) {
      peaks[i] = Math.min(1, (peaks[i] / max) ** 0.7);
    }
  }

  return { peaks, duration: buffer.duration };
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

export function computeSpectrogram(
  buffer: AudioBuffer,
  options: { fftSize?: number; maxFrames?: number } = {},
): SpectrogramData {
  const fftSize = options.fftSize ?? 256;
  const maxFrames = options.maxFrames ?? 420;
  const channel = buffer.getChannelData(0);
  const half = fftSize / 2;

  let hop = 128;
  let frames = Math.max(1, Math.floor((channel.length - fftSize) / hop) + 1);
  if (frames > maxFrames) {
    hop = Math.ceil((channel.length - fftSize) / maxFrames);
    frames = Math.max(1, Math.floor((channel.length - fftSize) / hop) + 1);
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
      const sample = offset + i < channel.length ? channel[offset + i] : 0;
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
    sampleRate: buffer.sampleRate,
    duration: buffer.duration,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeAudioFeatures(buffer: AudioBuffer): AudioFeatures {
  const channel = buffer.getChannelData(0);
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
  const spectrogram = computeSpectrogram(buffer);
  const { width, height, data } = spectrogram;

  let centroidWeighted = 0;
  let centroidTotal = 0;
  let logSum = 0;
  let linSum = 0;
  let spectralCount = 0;

  const binHz = buffer.sampleRate / spectrogram.fftSize;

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

  const spectralCentroidHz = centroidTotal > 0 ? centroidWeighted / centroidTotal : 0;
  const arithmetic = spectralCount > 0 ? linSum / spectralCount : 0;
  const geometric =
    spectralCount > 0 ? Math.exp(logSum / spectralCount) : 0;
  const spectralFlatness =
    arithmetic > 0 ? Math.min(1, geometric / arithmetic) : 0;

  // Keep every field finite and inside the backend's accepted ranges. Edge
  // cases (near-silent clips, single transients) can otherwise produce values
  // like rmsDb = -400 or dynamicRangeDb = 250 and get rejected on upload.
  return {
    durationSec: clamp(buffer.duration, 1 / Math.max(1, buffer.sampleRate), 3600),
    sampleRate: clamp(buffer.sampleRate, 1, 384_000),
    channels: clamp(buffer.numberOfChannels, 1, 8),
    rmsDb: clamp(rms > 0 ? 20 * Math.log10(rms) : -90, -160, 20),
    spectralCentroidHz: clamp(spectralCentroidHz, 0, 48_000),
    zeroCrossingRate: clamp(
      channel.length > 0 ? zeroCrossings / channel.length : 0,
      0,
      1,
    ),
    dynamicRangeDb: clamp(
      rms > 0 && peak > 0 ? 20 * Math.log10(peak / rms) : 0,
      0,
      160,
    ),
    spectralFlatness: clamp(spectralFlatness, 0, 1),
    peak: clamp(peak, 0, 1),
  };
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([view], { type: 'audio/wav' });
}

export function generateDemoClip(): File {
  const sampleRate = 44_100;
  const duration = 3.4;
  const length = Math.floor(sampleRate * duration);
  const samples = new Float32Array(length);
  const f0 = 132;

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const vibrato = Math.sin(2 * Math.PI * 5.2 * t) * 3.5;
    const phase = 2 * Math.PI * (f0 + vibrato) * t;
    const envelope =
      0.55 + 0.45 * Math.sin(2 * Math.PI * 1.7 * t + 0.5) ** 2;
    const syllable = Math.max(0, Math.sin(2 * Math.PI * 0.85 * t)) ** 1.5;

    const tone =
      Math.sin(phase) * 0.55 +
      Math.sin(phase * 2) * 0.22 +
      Math.sin(phase * 3) * 0.12 +
      Math.sin(phase * 4) * 0.06;

    const breath = (Math.random() * 2 - 1) * 0.015;
    samples[i] = Math.tanh((tone + breath) * envelope * syllable * 0.9);
  }

  const blob = encodeWav(samples, sampleRate);
  return new File([blob], 'demo-voice-sample.wav', { type: 'audio/wav' });
}
