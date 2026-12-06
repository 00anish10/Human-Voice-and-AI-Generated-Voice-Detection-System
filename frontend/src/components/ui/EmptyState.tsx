import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 py-14 text-center',
        className,
      )}
    >
      {icon ? (
        <div className="relative">
          <div className="absolute inset-0 rounded-2xl bg-brand-500/30 blur-xl" />
          <div className="relative flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-[linear-gradient(135deg,rgba(139,92,246,0.28),rgba(34,211,238,0.08))] text-brand-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]">
            {icon}
          </div>
        </div>
      ) : null}
      <div className="space-y-1">
        <h3 className="text-base font-medium text-mist-100">{title}</h3>
        {description ? (
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-mist-400">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
