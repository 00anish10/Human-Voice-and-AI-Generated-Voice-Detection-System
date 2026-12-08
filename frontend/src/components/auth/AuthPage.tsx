import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import type { UserRole } from '../../types';
import { useAuth } from '../../context/auth-context';
import { validatePassword } from '../../lib/password';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { PasswordMeter } from './PasswordMeter';

const INPUT_CLASS =
  'h-11 w-full rounded-xl border border-white/10 bg-ink-850/70 pl-10 pr-10 text-sm text-mist-100 placeholder:text-mist-500 transition focus:border-brand-400/60 focus:outline-none focus:ring-2 focus:ring-brand-400/25';

interface FieldProps {
  id: string;
  label: string;
  icon: ReactNode;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  trailing?: ReactNode;
}

function Field({
  id,
  label,
  icon,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  maxLength,
  trailing,
}: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-medium text-mist-300">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mist-500">
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          required
          className={INPUT_CLASS}
        />
        {trailing ? (
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
            {trailing}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const DEMO_CREDENTIALS = {
  user: { email: 'user@verivoice.app', password: 'User123!' },
  admin: { email: 'admin@verivoice.app', password: 'Admin123!' },
} as const;

const DEMO_ACCOUNTS = [
  { label: 'Member', ...DEMO_CREDENTIALS.user },
  { label: 'Administrator', ...DEMO_CREDENTIALS.admin },
];

export interface AuthPageProps {
  mode: 'login' | 'register';
  role: UserRole;
}

export function AuthPage({ mode, role }: AuthPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, register } = useAuth();
  const isAdmin = role === 'admin';
  const isLogin = mode === 'login';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;

    const state = location.state as { from?: unknown } | null;
    const from = typeof state?.from === 'string' ? state.from : null;
    const safeFrom =
      from &&
      from.startsWith('/') &&
      !from.startsWith('//') &&
      (user.role === 'admin' || !from.startsWith('/admin'))
        ? from
        : null;

    navigate(safeFrom ?? (user.role === 'admin' ? '/admin' : '/'), {
      replace: true,
    });
  }, [user, navigate, location.state]);

  const title = isLogin
    ? isAdmin
      ? 'Administrator sign in'
      : 'Welcome back'
    : isAdmin
      ? 'Create admin account'
      : 'Create your account';

  const subtitle = isLogin
    ? isAdmin
      ? 'Access the operations console to manage users and monitor analyses.'
      : 'Sign in to run analyses and review your history. Admins are taken to the console automatically.'
    : isAdmin
      ? 'Set up an administrator account with full console access.'
      : 'Start detecting human and AI-generated voices in seconds.';

  const submitLabel = isLogin
    ? isAdmin
      ? 'Sign in to console'
      : 'Sign in'
    : isAdmin
      ? 'Create admin account'
      : 'Create account';

  const loginPath = '/login';
  const registerPath = isAdmin ? '/admin/register' : '/register';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (!isLogin) {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (isAdmin && !inviteCode.trim()) {
        setError('Enter the administrator invite code.');
        return;
      }
      const passwordError = validatePassword(password);
      if (passwordError) {
        setError(passwordError);
        return;
      }
      if (password !== confirm) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        // One sign-in form for everyone; the account's role decides where we
        // land afterwards (admins go to the console).
        await login(email, password);
      } else {
        await register({
          name,
          email,
          password,
          role,
          inviteCode: isAdmin ? inviteCode.trim() : undefined,
        });
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Something went wrong. Please try again.',
      );
      setSubmitting(false);
    }
  };

  return (
    <Card className="animate-rise p-6 sm:p-8">
      <div className="mb-6">
        <Badge
          variant={isAdmin ? 'brand' : 'neutral'}
          icon={
            isAdmin ? (
              <ShieldCheck className="size-3.5" />
            ) : (
              <Sparkles className="size-3.5" />
            )
          }
        >
          {isAdmin ? 'Administrator' : isLogin ? 'Sign in' : 'Member'}
        </Badge>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight text-mist-100">
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-mist-400">
          {subtitle}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-danger-500/30 bg-danger-500/10 px-3 py-2.5 text-xs text-danger-400"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      ) : null}

      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        {!isLogin ? (
          <Field
            id="name"
            label="Full name"
            icon={<User className="size-4" />}
            value={name}
            onChange={setName}
            placeholder="Jordan Lee"
            autoComplete="name"
          />
        ) : null}

        <Field
          id="email"
          label="Email address"
          type="email"
          icon={<Mail className="size-4" />}
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          autoComplete="email"
        />

        <Field
          id="password"
          label="Password"
          type={showPassword ? 'text' : 'password'}
          icon={<Lock className="size-4" />}
          value={password}
          onChange={setPassword}
          placeholder="••••••••"
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          maxLength={72}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              className="rounded-lg p-1.5 text-mist-500 transition hover:bg-white/5 hover:text-mist-200"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          }
        />

        {!isLogin ? <PasswordMeter password={password} /> : null}

        {!isLogin ? (
          <Field
            id="confirm-password"
            label="Confirm password"
            type={showPassword ? 'text' : 'password'}
            icon={<Lock className="size-4" />}
            value={confirm}
            onChange={setConfirm}
            placeholder="••••••••"
            autoComplete="new-password"
            maxLength={72}
          />
        ) : null}

        {!isLogin && isAdmin ? (
          <div className="space-y-1">
            <Field
              id="invite-code"
              label="Administrator invite code"
              icon={<KeyRound className="size-4" />}
              value={inviteCode}
              onChange={setInviteCode}
              placeholder="VERIVOICE-ADMIN"
              autoComplete="off"
            />
            <p className="text-[11px] text-mist-500">
              Provided by an existing administrator. Required for admin
              registration.
            </p>
          </div>
        ) : null}

        <Button
          type="submit"
          fullWidth
          size="lg"
          loading={submitting}
          rightIcon={!submitting ? <ArrowRight className="size-4" /> : undefined}
        >
          {submitLabel}
        </Button>
      </form>

      {isLogin && import.meta.env.DEV ? (
        <div className="mt-5 space-y-2 rounded-xl border border-white/5 bg-ink-850/50 p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-mist-500">
            Test accounts
          </p>
          {DEMO_ACCOUNTS.map((account) => (
            <div
              key={account.email}
              className="flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-mist-300">
                  {account.label}
                </p>
                <p className="truncate font-mono text-[11px] text-mist-400">
                  {account.email} · {account.password}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
                className="shrink-0 text-[11px] font-medium text-brand-300 transition hover:text-brand-200"
              >
                Use
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-white/5" />
        <span className="text-[10px] uppercase tracking-[0.18em] text-mist-500">
          {isLogin ? 'New to VeriVoice' : 'Already registered'}
        </span>
        <span className="h-px flex-1 bg-white/5" />
      </div>

      <div className="space-y-2 text-center text-xs text-mist-400">
        {isLogin ? (
          <p>
            Need an account?{' '}
            <Link
              to={registerPath}
              className="font-medium text-brand-300 transition hover:text-brand-200"
            >
              {isAdmin ? 'Create admin account' : 'Create one'}
            </Link>
          </p>
        ) : (
          <p>
            Already have an account?{' '}
            <Link
              to={loginPath}
              className="font-medium text-brand-300 transition hover:text-brand-200"
            >
              Sign in
            </Link>
          </p>
        )}
        {!isLogin ? (
          <p>
            {isAdmin ? (
              <Link
                to="/register"
                className="text-mist-500 transition hover:text-mist-300"
              >
                Member registration
              </Link>
            ) : (
              <Link
                to="/admin/register"
                className="text-mist-500 transition hover:text-mist-300"
              >
                Admin registration
              </Link>
            )}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
