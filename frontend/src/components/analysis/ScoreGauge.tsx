import { useId } from 'react';
import type { Verdict } from '../../types';
import { cn } from '../../lib/cn';
import { AnimatedNumber } from '../ui/AnimatedNumber';

const STROKE_GRADIENTS = {
  human: ['#6ee7b7', '#10b981'],
  ai: ['#f9a8d4', '#ec4899'],
  uncertain: ['#fde68a', '#f59e0b'],
} as const;

export interface ScoreGaugeProps {
  value: number;
  verdict: Verdict;
  size?: number;
  label?: string;
  className?: string;
}

export function ScoreGauge({
  value,
  verdict,
  size = 168,
  label = 'AI likelihood',
  className,
}: ScoreGaugeProps) {
  const gradientId = useId().replace(/:/g, '');
  const stroke = Math.max(6, size * 0.055);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value));
  const offset = circumference * (1 - clamped);
  const [from, to] = STROKE_GRADIENTS[verdict];

  return (
    <div
      className={cn(
        'relative inline-flex items-center justify-center',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <div
        className="pointer-events-none absolute inset-3 animate-pulse-slow rounded-full opacity-30 blur-2xl"
        style={{ backgroundColor: to }}
        aria-hidden="true"
      />
      <svg
        width={size}
        height={size}
        className="relative -rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.06)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition:
              'stroke-dashoffset 1000ms cubic-bezier(0.22,1,0.36,1)',
            filter: `drop-shadow(0 0 6px ${to}66)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold tabular-nums leading-none text-mist-100">
          <span style={{ fontSize: size * 0.19 }}>
            <AnimatedNumber value={clamped * 100} />
          </span>
          <span className="text-mist-400" style={{ fontSize: size * 0.1 }}>
            %
          </span>
        </span>
        <span className="mt-1.5 max-w-[80%] text-center text-[10px] uppercase tracking-[0.14em] text-mist-500">
          {label}
        </span>
      </div>
    </div>
  );
}
