import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { cn } from '../../lib/cn';

const TONE_COLORS = {
  brand: '#a78bfa',
  human: '#34d399',
  ai: '#f472b6',
} as const;

export interface WaveformCanvasProps {
  peaks: number[];
  progress?: number;
  onSeek?: (fraction: number) => void;
  tone?: keyof typeof TONE_COLORS;
  className?: string;
  height?: number;
}

export function WaveformCanvas({
  peaks,
  progress = 0,
  onSeek,
  tone = 'brand',
  className,
  height = 112,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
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

    if (peaks.length === 0) return;

    const gradient = context.createLinearGradient(0, 0, width, 0);
    if (tone === 'brand') {
      gradient.addColorStop(0, '#7c3aed');
      gradient.addColorStop(0.5, '#a78bfa');
      gradient.addColorStop(1, '#22d3ee');
    } else {
      gradient.addColorStop(0, TONE_COLORS[tone]);
      gradient.addColorStop(1, TONE_COLORS[tone]);
    }

    const gap = Math.max(1, (width / peaks.length) * 0.32);
    const barWidth = Math.max(1, width / peaks.length - gap);
    const middle = heightPx / 2;
    const idleColor = 'rgba(148, 163, 184, 0.2)';
    const ratio = Math.max(0, Math.min(1, progress));
    const radius = Math.min(barWidth / 2, 2);

    for (let index = 0; index < peaks.length; index += 1) {
      const x = index * (barWidth + gap);
      const barHeight = Math.max(2, peaks[index] * heightPx * 0.92);
      const y = middle - barHeight / 2;
      context.fillStyle =
        (index + 0.5) / peaks.length <= ratio ? gradient : idleColor;
      context.beginPath();
      context.roundRect(x, y, barWidth, barHeight, radius);
      context.fill();
    }
  }, [peaks, progress, tone, resizeTick]);

  const seekFromEvent = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): void => {
    if (!onSeek) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width),
    );
    onSeek(fraction);
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className={cn(
        'w-full touch-none',
        onSeek && 'cursor-pointer',
        className,
      )}
      onPointerDown={(event) => {
        if (!onSeek) return;
        draggingRef.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        seekFromEvent(event);
      }}
      onPointerMove={(event) => {
        if (draggingRef.current) seekFromEvent(event);
      }}
      onPointerUp={(event) => {
        draggingRef.current = false;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
      aria-label={onSeek ? 'Audio waveform seek bar' : 'Audio waveform'}
    />
  );
}
