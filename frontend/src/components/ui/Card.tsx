import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({ className, interactive = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'glass-card rounded-2xl',
        interactive &&
          'transition-all duration-300 hover:-translate-y-1 hover:border-white/15 hover:shadow-[0_34px_90px_-46px_rgba(139,92,246,0.65)]',
        className,
      )}
      {...props}
    />
  );
}
