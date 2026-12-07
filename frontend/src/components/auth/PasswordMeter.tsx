import { Check, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { analysePassword } from '../../lib/password';

const TEXT_TONE = [
  'text-danger-400',
  'text-danger-400',
  'text-warn-400',
  'text-brand-300',
  'text-human-400',
] as const;

const BAR_TONE = [
  'bg-danger-500',
  'bg-danger-500',
  'bg-warn-500',
  'bg-brand-400',
  'bg-human-500',
] as const;

export function PasswordMeter({ password }: { password: string }) {
  const analysis = analysePassword(password);
  if (!password) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-mist-500">
          Password strength
        </span>
        <span className={cn('text-[11px] font-medium', TEXT_TONE[analysis.score])}>
          {analysis.label}
        </span>
      </div>
      <div
        className="flex gap-1"
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={analysis.score}
        aria-valuetext={analysis.label}
      >
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              index < analysis.score ? BAR_TONE[analysis.score] : 'bg-white/10',
            )}
          />
        ))}
      </div>
      <ul className="grid gap-1 text-[11px] sm:grid-cols-2">
        {analysis.checks.map((check) => (
          <li
            key={check.label}
            className={cn(
              'flex items-center gap-1.5',
              check.met ? 'text-mist-300' : 'text-mist-500',
            )}
          >
            {check.met ? (
              <Check className="size-3 shrink-0 text-human-400" />
            ) : (
              <X className="size-3 shrink-0 text-mist-600" />
            )}
            {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
