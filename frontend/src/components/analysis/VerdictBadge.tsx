import { Bot, HelpCircle, User } from 'lucide-react';
import type { Verdict } from '../../types';
import { verdictMeta } from '../../lib/verdict';
import { Badge } from '../ui/Badge';

const VERDICT_ICONS = {
  human: User,
  ai: Bot,
  uncertain: HelpCircle,
} as const;

export function VerdictBadge({
  verdict,
  className,
}: {
  verdict: Verdict;
  className?: string;
}) {
  const Icon = VERDICT_ICONS[verdict];
  return (
    <Badge
      variant={verdict}
      className={className}
      icon={<Icon className="size-3.5" />}
    >
      {verdictMeta[verdict].label}
    </Badge>
  );
}
