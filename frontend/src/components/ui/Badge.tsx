import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeVariant =
  | 'human'
  | 'ai'
  | 'uncertain'
  | 'neutral'
  | 'brand'
  | 'warn'
  | 'danger';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  human:
    'border-human-400/30 bg-human-500/10 text-human-300 shadow-[0_0_24px_-12px_rgba(52,211,153,0.9)]',
  ai: 'border-ai-400/30 bg-ai-500/10 text-ai-300 shadow-[0_0_24px_-12px_rgba(236,72,153,0.9)]',
  uncertain:
    'border-warn-400/30 bg-warn-500/10 text-warn-400 shadow-[0_0_24px_-12px_rgba(251,191,36,0.9)]',
  neutral: 'border-white/10 bg-white/5 text-mist-300',
  brand:
    'border-brand-400/30 bg-brand-500/10 text-brand-200 shadow-[0_0_24px_-12px_rgba(139,92,246,0.9)]',
  warn: 'border-warn-400/30 bg-warn-500/10 text-warn-400',
  danger: 'border-danger-400/30 bg-danger-500/10 text-danger-400',
};

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm',
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
