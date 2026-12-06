import { useEffect, useRef, useState } from 'react';
import type { SpectrogramData } from '../../lib/audio';
import { cn } from '../../lib/cn';

const STOPS: Array<[number, [number, number, number]]> = [
  [0, [4, 6, 12]],
  [0.22, [30, 27, 75]],
  [0.45, [76, 29, 149]],
  [0.68, [139, 92, 246]],
  [0.85, [236, 72, 153]],
  [1, [255, 241, 250]],
];

function colorAt(value: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, value));
  for (let i = 0; i < STOPS.length - 1; i += 1) {
    const [start, startColor] = STOPS[i];
    const [end, endColor] = STOPS[i + 1];
    if (clamped <= end) {
      const span = end - start || 1;
      const t = (clamped - start) / span;
      return [
        Math.round(startColor[0] + (endColor[0] - startColor[0]) * t),
        Math.round(startColor[1] + (endColor[1] - startColor[1]) * t),
        Math.round(startColor[2] + (endColor[2] - startColor[2]) * t),
      ];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

export interface SpectrogramProps {
  data: SpectrogramData | null;
  progress?: number;
  className?: string;
  height?: number;
}

export function Spectrogram({
  data,
  progress = 0,
  className,
  height = 112,
}: SpectrogramProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const [resizeTick, setResizeTick] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      setResizeTick((tick) => tick + 1);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!data || data.width === 0 || data.height === 0) {
      offscreenRef.current = null;
      return;
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = data.width;
    offscreen.height = data.height;
    const context = offscreen.getContext('2d');
    if (!context) return;

    const image = context.createImageData(data.width, data.height);
    for (let x = 0; x < data.width; x += 1) {
      for (let y = 0; y < data.height; y += 1) {
        const bin = data.height - 1 - y;
        const value = data.data[x * data.height + bin] ?? 0;
        const [r, g, b] = colorAt(value);
        const offset = (y * data.width + x) * 4;
        image.data[offset] = r;
        image.data[offset + 1] = g;
        image.data[offset + 2] = b;
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    offscreenRef.current = offscreen;
    setResizeTick((tick) => tick + 1);
  }, [data]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const width = canvas.clientWidth;
    const heightPx = canvas.clientHeight;
    if (width === 0 || heightPx === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(heightPx * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, heightPx);

    const offscreen = offscreenRef.current;
    if (!offscreen) {
      context.fillStyle = 'rgba(148, 163, 184, 0.08)';
      context.fillRect(0, 0, width, heightPx);
      return;
    }

    context.imageSmoothingEnabled = false;
    context.drawImage(offscreen, 0, 0, width, heightPx);

    const playheadX = Math.max(0, Math.min(1, progress)) * width;
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    context.fillRect(playheadX, 0, 1.5, heightPx);
  }, [data, progress, resizeTick]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className={cn(
        'w-full rounded-lg border border-white/5 bg-ink-950',
        className,
      )}
      aria-label="Audio spectrogram"
    />
  );
}
