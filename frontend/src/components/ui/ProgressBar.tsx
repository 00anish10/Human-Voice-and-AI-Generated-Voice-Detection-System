import { cn } from '../../lib/cn';

export interface ProgressBarProps {
  value: number;
  className?: string;
  barClassName?: string;
  label?: string;
  animated?: boolean;
}

export function ProgressBar({
  value,
  className,
  barClassName,
  label,
  animated = true,
}: ProgressBarProps) {
  const percent = Math.max(0, Math.min(100, value));

  return (
    <div
      className={cn(
        'relative h-1.5 w-full overflow-hidden rounded-full bg-white/5',
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn(
          'relative h-full overflow-hidden rounded-full bg-[linear-gradient(90deg,#7c3aed,#8b5cf6,#22d3ee)] bg-[length:200%_100%] transition-[width] duration-700 ease-out',
          animated && 'animate-gradient',
          barClassName,
        )}
        style={{ width: `${percent}%` }}
      >
        {animated ? (
          <span className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)] bg-[length:200%_100%] animate-shimmer" />
        ) : null}
      </div>
    </div>
  );
}
