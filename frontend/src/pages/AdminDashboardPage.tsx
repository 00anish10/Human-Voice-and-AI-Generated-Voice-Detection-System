import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  AudioLines,
  Bot,
  ChevronRight,
  Database,
  Gauge,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type {
  AdminAnalysis,
  AdminStats,
  AdminUser,
  UserRole,
  Verdict,
} from '../types';
import { useAuth } from '../context/auth-context';
import { useToast } from '../context/toast-context';
import { AnimatedBackground } from '../components/ui/AnimatedBackground';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Spinner } from '../components/ui/Spinner';
import { VerdictBadge } from '../components/analysis/VerdictBadge';
import { MetricsGrid } from '../components/analysis/MetricsGrid';
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatPercent,
  formatRelative,
} from '../lib/format';
import { api } from '../lib/api';
import { computeStats } from '../lib/verdict';
import { cn } from '../lib/cn';

type AdminTab = 'overview' | 'users' | 'analyses';
type UserFilter = 'all' | UserRole;
type VerdictFilter = 'all' | Verdict;

const WEEK_AGO_MS = Date.now() - 7 * 86_400_000;

const FIELD_CLASS =
  'h-10 w-full rounded-xl border border-white/10 bg-ink-850/70 px-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40 disabled:cursor-not-allowed disabled:opacity-60';

interface UserFormState {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

const EMPTY_USER_FORM: UserFormState = {
  name: '',
  email: '',
  password: '',
  role: 'user',
};

const TABS: Array<{
  key: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'analyses', label: 'Analyses', icon: AudioLines },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <Badge
      variant={role === 'admin' ? 'brand' : 'neutral'}
      icon={
        role === 'admin' ? (
          <ShieldCheck className="size-3" />
        ) : (
          <User className="size-3" />
        )
      }
    >
      {role === 'admin' ? 'Admin' : 'Member'}
    </Badge>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof Users;
  tone: 'brand' | 'human' | 'ai' | 'aurora';
}) {
  const Icon = icon;
  const tones = {
    brand: 'border-brand-500/20 bg-brand-500/10 text-brand-300',
    human: 'border-human-500/20 bg-human-500/10 text-human-300',
    ai: 'border-ai-500/20 bg-ai-500/10 text-ai-300',
    aurora: 'border-aurora-400/20 bg-aurora-500/10 text-aurora-300',
  } as const;

  return (
    <Card interactive className="group relative overflow-hidden p-4">
      <div className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-brand-500/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
      <div
        className={cn(
          'flex size-9 items-center justify-center rounded-xl border',
          tones[tone],
        )}
      >
        <Icon className="size-4" />
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-mist-100">
        <AnimatedNumber value={value} />
      </p>
      <p className="mt-0.5 text-xs text-mist-500">{label}</p>
      <p className="mt-2 text-[11px] text-mist-500">{hint}</p>
    </Card>
  );
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [analyses, setAnalyses] = useState<AdminAnalysis[]>([]);
  const [statsData, setStatsData] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingUserId, setActingUserId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [analysisQuery, setAnalysisQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<AdminUser | null>(null);
  const [pendingDeleteAnalysis, setPendingDeleteAnalysis] =
    useState<AdminAnalysis | null>(null);
  const [viewingAnalysis, setViewingAnalysis] =
    useState<AdminAnalysis | null>(null);
  const [userModal, setUserModal] = useState<{
    mode: 'create' | 'edit';
    user?: AdminUser;
  } | null>(null);
  const [userForm, setUserForm] = useState<UserFormState>(EMPTY_USER_FORM);
  const [savingUser, setSavingUser] = useState(false);
  const [deletingAnalysis, setDeletingAnalysis] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const [nextUsers, nextAnalyses, nextStats] = await Promise.all([
        api.get<AdminUser[]>('/api/admin/users'),
        api.get<AdminAnalysis[]>('/api/admin/analyses'),
        api.get<AdminStats>('/api/admin/stats'),
      ]);
      setUsers(nextUsers);
      setAnalyses(nextAnalyses);
      setStatsData(nextStats);
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : 'Could not load administrator data.';
      setError(message);
      toast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => computeStats(analyses), [analyses]);

  const admins = useMemo(
    () => users.filter((item) => item.role === 'admin'),
    [users],
  );
  const members = useMemo(
    () => users.filter((item) => item.role === 'user'),
    [users],
  );
  const newThisWeek =
    statsData?.users.newThisWeek ??
    users.filter((item) => new Date(item.createdAt).getTime() >= WEEK_AGO_MS)
      .length;

  const filteredUsers = useMemo(() => {
    const trimmed = userQuery.trim().toLowerCase();
    return users.filter((item) => {
      if (userFilter !== 'all' && item.role !== userFilter) return false;
      if (!trimmed) return true;
      return (
        item.name.toLowerCase().includes(trimmed) ||
        item.email.toLowerCase().includes(trimmed)
      );
    });
  }, [users, userQuery, userFilter]);

  const filteredAnalyses = useMemo(() => {
    const trimmed = analysisQuery.trim().toLowerCase();
    return analyses.filter((item) => {
      if (verdictFilter !== 'all' && item.verdict !== verdictFilter) {
        return false;
      }
      if (!trimmed) return true;
      return item.fileName.toLowerCase().includes(trimmed);
    });
  }, [analyses, analysisQuery, verdictFilter]);

  const activity = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return {
        key: date.toISOString(),
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        count: 0,
      };
    });
    for (const analysis of analyses) {
      const date = new Date(analysis.createdAt);
      date.setHours(0, 0, 0, 0);
      const match = days.find((day) => day.key === date.toISOString());
      if (match) match.count += 1;
    }
    return days;
  }, [analyses]);

  const maxActivity = Math.max(1, ...activity.map((day) => day.count));
  const totalUsers = statsData?.users.total ?? users.length;
  const adminShare = totalUsers > 0 ? admins.length / totalUsers : 0;
  const totalAnalyses = statsData?.analyses.total ?? stats.total;
  const aiDetected = statsData?.analyses.ai ?? stats.ai;
  const humanDetected = statsData?.analyses.human ?? stats.human;
  const uncertainDetected = statsData?.analyses.uncertain ?? stats.uncertain;
  const failedAnalyses = statsData?.analyses.failed ?? 0;
  const last24h = statsData?.analyses.last24h ?? 0;
  const avgConfidence =
    statsData?.analyses.avgConfidence ?? stats.avgConfidence;
  const detectionRate =
    totalAnalyses > 0 ? aiDetected / totalAnalyses : 0;
  const recentAnalyses = analyses.slice(0, 5);
  const recentUsers = users.slice(0, 5);

  if (!user) return null;

  const handleRole = async (target: AdminUser): Promise<void> => {
    if (target.id === user.id) {
      toast('You cannot change your own role.', 'error');
      return;
    }
    if (target.role === 'admin' && admins.length <= 1) {
      toast('At least one administrator is required.', 'error');
      return;
    }
    const nextRole: UserRole = target.role === 'admin' ? 'user' : 'admin';
    setActingUserId(target.id);
    try {
      const updated = await api.patch<AdminUser>(
        `/api/admin/users/${target.id}/role`,
        { role: nextRole },
      );
      setUsers((previous) =>
        previous.map((item) =>
          item.id === updated.id
            ? { ...item, ...updated, analysisCount: item.analysisCount }
            : item,
        ),
      );
      toast(
        `${target.name} is now ${nextRole === 'admin' ? 'an administrator' : 'a member'}.`,
        'success',
      );
      await load();
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not update the role.',
        'error',
      );
    } finally {
      setActingUserId(null);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!pendingDelete) return;
    if (pendingDelete.id === user.id) {
      toast('You cannot remove your own account.', 'error');
      return;
    }
    setDeleting(true);
    try {
      await api.delete(`/api/admin/users/${pendingDelete.id}`);
      toast(`${pendingDelete.name}'s account was removed.`, 'success');
      setPendingDelete(null);
      await load();
    } catch (caught) {
      toast(
        caught instanceof Error
          ? caught.message
          : 'Could not remove the account.',
        'error',
      );
    } finally {
      setDeleting(false);
    }
  };

  const openCreateUser = (): void => {
    setUserForm(EMPTY_USER_FORM);
    setUserModal({ mode: 'create' });
  };

  const openEditUser = (member: AdminUser): void => {
    setUserForm({
      name: member.name,
      email: member.email,
      password: '',
      role: member.role,
    });
    setUserModal({ mode: 'edit', user: member });
  };

  const handleSaveUser = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (!userModal) return;
    if (userForm.name.trim().length < 2) {
      toast('Enter a name with at least 2 characters.', 'error');
      return;
    }
    if (userModal.mode === 'create' && userForm.password.length < 8) {
      toast('Password must be at least 8 characters.', 'error');
      return;
    }
    setSavingUser(true);
    try {
      if (userModal.mode === 'create') {
        await api.post('/api/admin/users', {
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          password: userForm.password,
          role: userForm.role,
        });
        toast('User created.', 'success');
      } else if (userModal.user) {
        await api.patch(`/api/admin/users/${userModal.user.id}`, {
          name: userForm.name.trim(),
          email: userForm.email.trim(),
          role: userForm.role,
          ...(userForm.password ? { password: userForm.password } : {}),
        });
        toast('User updated.', 'success');
      }
      setUserModal(null);
      await load();
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not save the user.',
        'error',
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteAnalysis = async (): Promise<void> => {
    if (!pendingDeleteAnalysis) return;
    setDeletingAnalysis(true);
    try {
      await api.delete(`/api/admin/analyses/${pendingDeleteAnalysis.id}`);
      toast('Analysis removed.', 'success');
      setPendingDeleteAnalysis(null);
      setViewingAnalysis(null);
      await load();
    } catch (caught) {
      toast(
        caught instanceof Error
          ? caught.message
          : 'Could not remove the analysis.',
        'error',
      );
    } finally {
      setDeletingAnalysis(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      <AnimatedBackground />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1500px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-ink-900/40 p-4 backdrop-blur-xl lg:flex">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="relative flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_55%,#22d3ee)] text-white shadow-[0_10px_30px_-10px_rgba(139,92,246,0.9)]">
              <AudioLines className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-mist-100">
                VeriVoice
              </p>
              <p className="truncate text-[11px] uppercase tracking-[0.18em] text-mist-500">
                Admin console
              </p>
            </div>
          </div>

          <nav className="mt-6 flex flex-1 flex-col gap-1">
            <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-mist-500">
              Operations
            </p>
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    'group relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-sm font-medium transition',
                    active
                      ? 'bg-[linear-gradient(100deg,rgba(139,92,246,0.18),rgba(34,211,238,0.08))] text-brand-100'
                      : 'text-mist-400 hover:bg-white/5 hover:text-mist-100',
                  )}
                >
                  <span
                    className={cn(
                      'absolute inset-y-2 left-0 w-0.5 rounded-full bg-[linear-gradient(180deg,#a78bfa,#22d3ee)] transition-opacity',
                      active ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <Icon
                    className={cn(
                      'size-4',
                      active ? 'text-brand-300' : 'text-mist-500',
                    )}
                  />
                  {item.label}
                </button>
              );
            })}

            <Link
              to="/"
              className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-mist-400 transition hover:bg-white/5 hover:text-mist-100"
            >
              <ArrowUpRight className="size-4 text-mist-500" />
              Back to app
            </Link>
          </nav>

          <div className="glass-card rounded-xl p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-xs font-semibold text-white">
                {initials(user.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-mist-100">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-mist-500">
                  {user.email}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              fullWidth
              className="mt-2 justify-start"
              onClick={() => {
                void logout();
                toast('Signed out.', 'info');
              }}
              leftIcon={<LogOut className="size-4" />}
            >
              Sign out
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-white/5 bg-ink-950/60 backdrop-blur-xl">
            <div className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-2 lg:hidden">
                <div className="flex size-8 items-center justify-center rounded-lg bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-white">
                  <AudioLines className="size-4" />
                </div>
                <span className="text-sm font-semibold text-mist-100">Admin</span>
              </div>
              <div className="hidden min-w-0 flex-1 lg:block">
                <h1 className="truncate text-sm font-semibold text-mist-100">
                  Administrator console
                </h1>
                <p className="truncate text-xs text-mist-500">
                  Signed in as {user.name}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <Link to="/">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<ArrowUpRight className="size-4" />}
                  >
                    <span className="hidden sm:inline">User app</span>
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void logout();
                    toast('Signed out.', 'info');
                  }}
                  leftIcon={<LogOut className="size-4" />}
                >
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </div>
            </div>

            <div className="flex gap-1 overflow-x-auto border-t border-white/5 px-3 py-2 lg:hidden">
              {TABS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                      active
                        ? 'bg-brand-500/15 text-brand-200'
                        : 'text-mist-400 hover:bg-white/5 hover:text-mist-200',
                    )}
                  >
                    <Icon className="size-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {error ? (
              <div
                role="alert"
                className="mb-5 flex flex-col gap-3 rounded-2xl border border-danger-500/30 bg-danger-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2 text-xs text-danger-400">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span className="leading-relaxed">{error}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void load()}
                  loading={loading}
                  leftIcon={<RefreshCw className="size-4" />}
                >
                  Retry
                </Button>
              </div>
            ) : null}

            {tab === 'overview' ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-mist-500">
                      Overview
                    </p>
                    <h2 className="mt-1 text-gradient text-2xl font-semibold tracking-tight">
                      Platform at a glance
                    </h2>
                    <p className="mt-1 text-sm text-mist-400">
                      Accounts, analyses and engine health across the workspace.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void load()}
                    loading={loading}
                    leftIcon={<RefreshCw className="size-4" />}
                  >
                    Refresh data
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard
                    label="Total users"
                    value={totalUsers}
                    hint={`${newThisWeek} joined this week`}
                    icon={Users}
                    tone="brand"
                  />
                  <StatCard
                    label="Administrators"
                    value={admins.length}
                    hint={`${Math.round(adminShare * 100)}% of accounts`}
                    icon={ShieldCheck}
                    tone="aurora"
                  />
                  <StatCard
                    label="Analyses run"
                    value={totalAnalyses}
                    hint={`${humanDetected} human · ${uncertainDetected} uncertain · ${last24h} today`}
                    icon={AudioLines}
                    tone="human"
                  />
                  <StatCard
                    label="AI detected"
                    value={aiDetected}
                    hint={`${Math.round(detectionRate * 100)}%${
                      failedAnalyses > 0 ? ` · ${failedAnalyses} failed` : ''
                    }`}
                    icon={Bot}
                    tone="ai"
                  />
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                  <Card className="p-5 lg:col-span-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-mist-100">
                          Analysis activity
                        </h3>
                        <p className="mt-0.5 text-xs text-mist-500">
                          Samples processed over the last 7 days
                        </p>
                      </div>
                      <Badge variant="neutral" icon={<Activity className="size-3" />}>
                        {totalAnalyses} total
                      </Badge>
                    </div>

                    <div className="mt-6 flex h-40 items-end gap-2">
                      {activity.map((day) => (
                        <div
                          key={day.key}
                          className="group flex flex-1 flex-col items-center gap-2"
                        >
                          <div className="relative flex w-full flex-1 items-end">
                            <div
                              className="w-full rounded-t-lg bg-[linear-gradient(180deg,#a78bfa,#22d3ee)] transition-all duration-500 group-hover:brightness-110"
                              style={{
                                height: `${Math.max(4, (day.count / maxActivity) * 100)}%`,
                              }}
                              title={`${day.count} analyses`}
                            />
                          </div>
                          <span className="text-[10px] text-mist-500">
                            {day.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card className="p-5">
                    <h3 className="text-sm font-medium text-mist-100">
                      Role distribution
                    </h3>
                    <p className="mt-0.5 text-xs text-mist-500">
                      Across {totalUsers} accounts
                    </p>

                    <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="bg-[linear-gradient(90deg,#7c3aed,#22d3ee)]"
                        style={{ width: `${adminShare * 100}%` }}
                        title={`Admins: ${admins.length}`}
                      />
                      <div
                        className="bg-mist-400/40"
                        style={{ width: `${(1 - adminShare) * 100}%` }}
                        title={`Members: ${members.length}`}
                      />
                    </div>

                    <ul className="mt-4 space-y-2.5 text-sm">
                      <li className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-mist-400">
                          <span className="size-2 rounded-full bg-brand-400" />
                          Administrators
                        </span>
                        <span className="tabular-nums text-mist-200">
                          {admins.length}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-mist-400">
                          <span className="size-2 rounded-full bg-mist-400" />
                          Members
                        </span>
                        <span className="tabular-nums text-mist-200">
                          {members.length}
                        </span>
                      </li>
                    </ul>

                    <div className="mt-4 rounded-xl border border-white/5 bg-ink-850/50 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-mist-500">
                        New this week
                      </p>
                      <p className="mt-1 text-lg font-semibold text-mist-100">
                        +{newThisWeek}
                      </p>
                    </div>
                  </Card>

                  <Card className="overflow-hidden lg:col-span-2">
                    <div className="flex items-center justify-between border-b border-white/5 px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <AudioLines className="size-4 text-mist-500" />
                        <div>
                          <h3 className="text-sm font-medium text-mist-100">
                            Recent analyses
                          </h3>
                          <p className="mt-0.5 text-xs text-mist-500">
                            Latest samples from members
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('analyses')}
                        className="flex items-center gap-1 text-xs font-medium text-brand-300 transition hover:text-brand-200"
                      >
                        View all <ChevronRight className="size-3.5" />
                      </button>
                    </div>
                    {loading && analyses.length === 0 ? (
                      <div className="flex items-center justify-center py-12">
                        <Spinner />
                      </div>
                    ) : recentAnalyses.length === 0 ? (
                      <EmptyState
                        icon={<AudioLines className="size-6" />}
                        title="No analyses yet"
                        description="Analyses run by signed-in members will appear here."
                      />
                    ) : (
                      <div className="divide-y divide-white/5">
                        {recentAnalyses.map((analysis) => (
                          <button
                            key={analysis.id}
                            type="button"
                            onClick={() => setViewingAnalysis(analysis)}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.02]"
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-500/15 bg-brand-500/10 text-brand-300">
                              <AudioLines className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-mist-100">
                                {analysis.fileName}
                              </p>
                              <p className="truncate text-[11px] text-mist-500">
                                {analysis.ownerName} ·{' '}
                                {formatRelative(analysis.createdAt)}
                              </p>
                            </div>
                            {analysis.metrics ? (
                              <span className="hidden items-center gap-1 font-mono text-xs tabular-nums text-mist-300 sm:flex">
                                <span className="text-[10px] uppercase text-mist-500">
                                  AI
                                </span>
                                {formatPercent(
                                  analysis.metrics.aiProbability,
                                  0,
                                )}
                              </span>
                            ) : null}
                            {analysis.verdict ? (
                              <VerdictBadge verdict={analysis.verdict} />
                            ) : (
                              <Badge variant="neutral" className="capitalize">
                                {analysis.status}
                              </Badge>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="p-5">
                    <div className="flex items-center gap-2">
                      <Gauge className="size-4 text-aurora-300" />
                      <h3 className="text-sm font-medium text-mist-100">
                        System status
                      </h3>
                    </div>
                    <dl className="mt-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <dt className="text-mist-500">Engine</dt>
                        <dd className="flex items-center gap-1.5 text-mist-200">
                          <span className="size-2 rounded-full bg-human-400" />
                          Live API
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-mist-500">Model</dt>
                        <dd className="font-mono text-mist-200">
                          heuristic-1.0.0
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-mist-500">Storage</dt>
                        <dd className="flex items-center gap-1.5 text-mist-200">
                          <Database className="size-3.5 text-mist-500" />
                          PostgreSQL
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-mist-500">Avg. confidence</dt>
                        <dd className="tabular-nums text-mist-200">
                          {totalAnalyses > 0
                            ? formatPercent(avgConfidence, 0)
                            : '—'}
                        </dd>
                      </div>
                    </dl>
                    <Link
                      to="/settings"
                      className="mt-4 flex items-center justify-between rounded-xl border border-white/5 bg-ink-850/50 px-3 py-2 text-xs text-mist-300 transition hover:border-white/10 hover:text-mist-100"
                    >
                      Configure engine
                      <ChevronRight className="size-4 text-mist-500" />
                    </Link>
                  </Card>
                </div>

                <Card className="overflow-hidden">
                  <div className="flex items-center justify-between border-b border-white/5 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Users className="size-4 text-mist-500" />
                      <h3 className="text-sm font-medium text-mist-100">
                        Recent sign-ups
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="flex items-center gap-1 text-xs font-medium text-brand-300 transition hover:text-brand-200"
                    >
                      Manage users <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-white/5">
                    {recentUsers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 px-4 py-3"
                      >
                        <div className="flex size-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,rgba(139,92,246,0.3),rgba(34,211,238,0.15))] text-[11px] font-semibold text-brand-100">
                          {initials(member.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-mist-100">
                            {member.name}
                          </p>
                          <p className="truncate text-[11px] text-mist-500">
                            {member.email}
                          </p>
                        </div>
                        <RoleBadge role={member.role} />
                        <p className="hidden w-32 text-right text-[11px] text-mist-500 sm:block">
                          {formatDate(member.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            ) : null}

            {tab === 'users' ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-mist-500">
                      Accounts
                    </p>
                    <h2 className="mt-1 text-gradient text-2xl font-semibold tracking-tight">
                      User management
                    </h2>
                    <p className="mt-1 text-sm text-mist-400">
                      Promote members to admins, revoke access or remove accounts.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand" icon={<ShieldCheck className="size-3" />}>
                      {admins.length} admins
                    </Badge>
                    <Badge variant="neutral" icon={<Users className="size-3" />}>
                      {members.length} members
                    </Badge>
                    <Button
                      size="sm"
                      onClick={openCreateUser}
                      leftIcon={<Plus className="size-4" />}
                    >
                      Add user
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void load()}
                      loading={loading}
                      leftIcon={<RefreshCw className="size-4" />}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>

                <Card className="p-3 sm:p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                      <input
                        type="search"
                        value={userQuery}
                        onChange={(event) => setUserQuery(event.target.value)}
                        placeholder="Search by name or email…"
                        className="h-10 w-full rounded-xl border border-white/10 bg-ink-850/70 pl-9 pr-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { value: 'all', label: 'All' },
                          { value: 'admin', label: 'Admins' },
                          { value: 'user', label: 'Members' },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setUserFilter(option.value)}
                          className={cn(
                            'rounded-lg border px-2.5 py-1 text-xs font-medium transition',
                            userFilter === option.value
                              ? 'border-white/15 bg-white/10 text-mist-100'
                              : 'border-transparent text-mist-400 hover:bg-white/5 hover:text-mist-200',
                          )}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </Card>

                <Card className="overflow-hidden">
                  <div className="hidden grid-cols-[1fr_auto_auto_auto_auto] items-center gap-4 border-b border-white/5 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500 sm:grid">
                    <span>Account</span>
                    <span className="text-center">Role</span>
                    <span className="text-center">Analyses</span>
                    <span className="text-center">Joined</span>
                    <span className="text-right">Actions</span>
                  </div>

                  {filteredUsers.length === 0 ? (
                    <EmptyState
                      icon={<Search className="size-6" />}
                      title="No matching users"
                      description="Try a different name or email, or clear the role filter."
                    />
                  ) : (
                    <div className="divide-y divide-white/5">
                      {filteredUsers.map((member) => {
                        const isSelf = member.id === user.id;
                        const rowBusy = actingUserId === member.id;
                        return (
                          <div
                            key={member.id}
                            className="flex flex-col gap-3 px-4 py-3 sm:grid sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center sm:gap-4"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,rgba(139,92,246,0.3),rgba(34,211,238,0.15))] text-[11px] font-semibold text-brand-100">
                                {initials(member.name)}
                              </div>
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 truncate text-sm font-medium text-mist-100">
                                  {member.name}
                                  {isSelf ? (
                                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-mist-400">
                                      You
                                    </span>
                                  ) : null}
                                </p>
                                <p className="truncate text-[11px] text-mist-500">
                                  {member.email}
                                </p>
                              </div>
                            </div>

                            <div className="flex sm:justify-center">
                              <RoleBadge role={member.role} />
                            </div>

                            <p
                              className="text-[11px] text-mist-500 sm:text-center"
                              title={
                                member.lastAnalysisAt
                                  ? `Last analysis ${formatDate(member.lastAnalysisAt)}`
                                  : 'No analyses yet'
                              }
                            >
                              {member.analysisCount}
                            </p>

                            <p className="text-[11px] text-mist-500 sm:text-center">
                              {formatDate(member.createdAt)}
                            </p>

                            <div className="flex items-center gap-1.5 sm:justify-end">
                              <button
                                type="button"
                                onClick={() => openEditUser(member)}
                                className="rounded-lg p-2 text-mist-500 transition hover:bg-white/5 hover:text-mist-200"
                                aria-label={`Edit ${member.name}`}
                              >
                                <Pencil className="size-4" />
                              </button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isSelf || actingUserId !== null}
                                loading={rowBusy}
                                onClick={() => void handleRole(member)}
                                leftIcon={
                                  member.role === 'admin' ? (
                                    <User className="size-3.5" />
                                  ) : (
                                    <ShieldCheck className="size-3.5" />
                                  )
                                }
                              >
                                {member.role === 'admin'
                                  ? 'Make member'
                                  : 'Make admin'}
                              </Button>
                              <button
                                type="button"
                                disabled={isSelf || actingUserId !== null}
                                onClick={() => setPendingDelete(member)}
                                className="rounded-lg p-2 text-mist-500 transition hover:bg-danger-500/10 hover:text-danger-400 disabled:pointer-events-none disabled:opacity-30"
                                aria-label={`Delete ${member.name}`}
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="border-t border-white/5 px-4 py-3 text-center text-[11px] text-mist-500">
                    Showing {filteredUsers.length} of {users.length} accounts
                  </div>
                </Card>
              </div>
            ) : null}

            {tab === 'analyses' ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.18em] text-mist-500">
                      Monitoring
                    </p>
                    <h2 className="mt-1 text-gradient text-2xl font-semibold tracking-tight">
                      Analyses
                    </h2>
                    <p className="mt-1 text-sm text-mist-400">
                      Review every voice sample processed in this workspace.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand" icon={<AudioLines className="size-3" />}>
                      {totalAnalyses} records
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void load()}
                      loading={loading}
                      leftIcon={<RefreshCw className="size-4" />}
                    >
                      Refresh
                    </Button>
                  </div>
                </div>

                <Card className="p-3 sm:p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
                      <input
                        type="search"
                        value={analysisQuery}
                        onChange={(event) => setAnalysisQuery(event.target.value)}
                        placeholder="Search by file name…"
                        className="h-10 w-full rounded-xl border border-white/10 bg-ink-850/70 pl-9 pr-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { value: 'all', label: 'All' },
                          { value: 'human', label: 'Human' },
                          { value: 'ai', label: 'AI' },
                          { value: 'uncertain', label: 'Uncertain' },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setVerdictFilter(option.value)}
                          className={cn(
                            'rounded-lg border px-2.5 py-1 text-xs font-medium transition',
                            verdictFilter === option.value
                              ? 'border-white/15 bg-white/10 text-mist-100'
                              : 'border-transparent text-mist-400 hover:bg-white/5 hover:text-mist-200',
                          )}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </Card>

                <Card className="overflow-hidden">
                  {loading && analyses.length === 0 ? (
                    <div className="flex items-center justify-center py-16">
                      <Spinner />
                    </div>
                  ) : filteredAnalyses.length === 0 ? (
                    <EmptyState
                      icon={<AudioLines className="size-6" />}
                      title="No analyses found"
                      description={
                        analyses.length === 0
                          ? 'Run a voice sample from the user app to see it here.'
                          : 'Try a different search term or verdict filter.'
                      }
                      action={
                        analyses.length === 0 ? (
                          <Link to="/analyze">
                            <Button size="sm">Run an analysis</Button>
                          </Link>
                        ) : undefined
                      }
                    />
                  ) : (
                    <>
                      <div className="divide-y divide-white/5">
                        {filteredAnalyses.map((analysis) => (
                          <div
                            key={analysis.id}
                            className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[0.02]"
                          >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-500/15 bg-brand-500/10 text-brand-300">
                              <AudioLines className="size-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-mist-100">
                                {analysis.fileName}
                              </p>
                              <p className="truncate text-[11px] text-mist-500">
                                {analysis.ownerName} ·{' '}
                                {formatDate(analysis.createdAt)}
                              </p>
                            </div>
                            {analysis.metrics ? (
                              <p className="hidden w-16 text-right font-mono text-xs tabular-nums text-mist-300 sm:block">
                                {formatPercent(
                                  analysis.metrics.aiProbability,
                                  0,
                                )}
                              </p>
                            ) : null}
                            {analysis.verdict ? (
                              <VerdictBadge verdict={analysis.verdict} />
                            ) : (
                              <Badge variant="neutral" className="capitalize">
                                {analysis.status}
                              </Badge>
                            )}
                            <button
                              type="button"
                              onClick={() => setViewingAnalysis(analysis)}
                              className="rounded-lg p-2 text-mist-500 transition hover:bg-white/5 hover:text-mist-200"
                              aria-label={`View ${analysis.fileName}`}
                            >
                              <ChevronRight className="size-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="border-t border-white/5 px-4 py-3 text-center text-[11px] text-mist-500">
                        Showing {filteredAnalyses.length} of {analyses.length}
                      </div>
                    </>
                  )}
                </Card>
              </div>
            ) : null}
          </main>
        </div>
      </div>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Remove this account?"
        description={
          pendingDelete
            ? `"${pendingDelete.name}" (${pendingDelete.email}) will lose access immediately. This cannot be undone.`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setPendingDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDelete()}
              loading={deleting}
              leftIcon={<Trash2 className="size-4" />}
            >
              Remove account
            </Button>
          </div>
        }
      />

      <Modal
        open={Boolean(userModal)}
        onClose={() => {
          if (!savingUser) setUserModal(null);
        }}
        title={userModal?.mode === 'create' ? 'Add a user' : 'Edit user'}
        description={
          userModal?.mode === 'create'
            ? 'Create a member or administrator account.'
            : userModal?.user?.email
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setUserModal(null)}
              disabled={savingUser}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="admin-user-form"
              loading={savingUser}
              leftIcon={
                userModal?.mode === 'create' ? (
                  <Plus className="size-4" />
                ) : (
                  <Pencil className="size-4" />
                )
              }
            >
              {userModal?.mode === 'create' ? 'Create user' : 'Save changes'}
            </Button>
          </div>
        }
      >
        <form
          id="admin-user-form"
          className="space-y-3"
          onSubmit={(event) => void handleSaveUser(event)}
        >
          <div className="space-y-1.5">
            <label
              htmlFor="admin-user-name"
              className="text-xs font-medium text-mist-300"
            >
              Name
            </label>
            <input
              id="admin-user-name"
              className={FIELD_CLASS}
              value={userForm.name}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  name: event.target.value,
                }))
              }
              placeholder="Jane Doe"
              required
              minLength={2}
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-user-email"
              className="text-xs font-medium text-mist-300"
            >
              Email
            </label>
            <input
              id="admin-user-email"
              type="email"
              className={FIELD_CLASS}
              value={userForm.email}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              placeholder="jane@example.com"
              required
              maxLength={254}
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-user-role"
              className="text-xs font-medium text-mist-300"
            >
              Role
            </label>
            <select
              id="admin-user-role"
              className={FIELD_CLASS}
              value={userForm.role}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  role: event.target.value as UserRole,
                }))
              }
            >
              <option value="user">Member</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-user-password"
              className="text-xs font-medium text-mist-300"
            >
              {userModal?.mode === 'create'
                ? 'Password'
                : 'New password (optional)'}
            </label>
            <input
              id="admin-user-password"
              type="password"
              className={FIELD_CLASS}
              value={userForm.password}
              onChange={(event) =>
                setUserForm((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
              placeholder={
                userModal?.mode === 'create'
                  ? 'At least 8 characters'
                  : 'Leave blank to keep current password'
              }
              autoComplete="new-password"
              required={userModal?.mode === 'create'}
              minLength={8}
              maxLength={72}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewingAnalysis)}
        onClose={() => setViewingAnalysis(null)}
        title={viewingAnalysis?.fileName ?? 'Analysis'}
        description={
          viewingAnalysis
            ? `${viewingAnalysis.ownerName} (${viewingAnalysis.ownerEmail}) · ${formatDate(viewingAnalysis.createdAt)}`
            : undefined
        }
        className="max-w-2xl"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (!viewingAnalysis) return;
                setPendingDeleteAnalysis(viewingAnalysis);
                setViewingAnalysis(null);
              }}
              leftIcon={<Trash2 className="size-4" />}
            >
              Delete record
            </Button>
            <Button variant="ghost" onClick={() => setViewingAnalysis(null)}>
              Close
            </Button>
          </div>
        }
      >
        {viewingAnalysis ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs text-amber-200/90">
              Audio playback is disabled for administrators. This view shows
              metadata only.
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-mist-500">Size</dt>
                <dd className="text-mist-200">
                  {formatBytes(viewingAnalysis.fileSize)}
                </dd>
              </div>
              <div>
                <dt className="text-mist-500">Type</dt>
                <dd className="text-mist-200">{viewingAnalysis.mimeType}</dd>
              </div>
              <div>
                <dt className="text-mist-500">Duration</dt>
                <dd className="text-mist-200">
                  {formatDuration(
                    viewingAnalysis.durationSec ??
                      viewingAnalysis.metrics?.durationSec ??
                      0,
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-mist-500">Verdict</dt>
                <dd className="text-mist-200">
                  {viewingAnalysis.verdict ?? viewingAnalysis.status}
                </dd>
              </div>
              <div>
                <dt className="text-mist-500">AI probability</dt>
                <dd className="text-mist-200">
                  {viewingAnalysis.metrics
                    ? formatPercent(
                        viewingAnalysis.metrics.aiProbability,
                        0,
                      )
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-mist-500">Quality</dt>
                <dd className="text-mist-200">
                  {typeof viewingAnalysis.qualityScore === 'number'
                    ? formatPercent(viewingAnalysis.qualityScore, 0)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-mist-500">Model</dt>
                <dd className="text-mist-200">
                  {viewingAnalysis.modelVersion}
                </dd>
              </div>
            </dl>
            {viewingAnalysis.metrics ? (
              <MetricsGrid metrics={viewingAnalysis.metrics} />
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(pendingDeleteAnalysis)}
        onClose={() => setPendingDeleteAnalysis(null)}
        title="Delete this analysis?"
        description={
          pendingDeleteAnalysis
            ? `"${pendingDeleteAnalysis.fileName}" from ${pendingDeleteAnalysis.ownerName} and its stored audio will be removed. This cannot be undone.`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setPendingDeleteAnalysis(null)}
              disabled={deletingAnalysis}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDeleteAnalysis()}
              loading={deletingAnalysis}
              leftIcon={<Trash2 className="size-4" />}
            >
              Delete analysis
            </Button>
          </div>
        }
      />
    </div>
  );
}
