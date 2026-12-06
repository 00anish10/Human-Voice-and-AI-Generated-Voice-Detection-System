import { cn } from '../../lib/cn';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/5 bg-ink-850/60 px-4 py-3 text-left transition hover:border-white/10 disabled:pointer-events-none disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-mist-100">
          {label}
        </span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-mist-400">
            {description}
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
          checked
            ? 'bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] shadow-[0_0_14px_-3px_rgba(139,92,246,0.9)]'
            : 'bg-ink-600',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
          )}
        />
      </span>
    </button>
  );
}
