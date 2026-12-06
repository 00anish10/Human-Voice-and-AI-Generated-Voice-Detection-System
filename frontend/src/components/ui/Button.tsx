import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[linear-gradient(120deg,#7c3aed,#8b5cf6_48%,#22d3ee)] text-white shadow-[0_12px_40px_-14px_rgba(139,92,246,0.85)] hover:brightness-110 hover:shadow-[0_18px_54px_-14px_rgba(139,92,246,1)] before:absolute before:inset-0 before:content-[''] before:-translate-x-full before:bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.35),transparent)] before:transition-transform before:duration-700 hover:before:translate-x-full",
  secondary:
    'border border-white/10 bg-white/[0.06] text-mist-100 hover:border-white/15 hover:bg-white/[0.1]',
  outline:
    'border border-white/10 text-mist-200 hover:border-white/20 hover:bg-white/5',
  ghost: 'text-mist-300 hover:bg-white/5 hover:text-mist-100',
  danger:
    'border border-danger-500/30 bg-danger-500/10 text-danger-400 hover:bg-danger-500/20 hover:shadow-[0_12px_34px_-16px_rgba(244,63,94,0.9)]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-sm gap-2',
};

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'relative inline-flex select-none items-center justify-center overflow-hidden rounded-xl font-medium transition-all duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      <span className="contents">
        {loading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </span>
    </button>
  );
}
