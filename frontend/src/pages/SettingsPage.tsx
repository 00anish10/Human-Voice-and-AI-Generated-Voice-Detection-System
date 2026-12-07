import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Gauge,
  Info,
  KeyRound,
  LogOut,
  Radio,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  User,
  Wifi,
} from 'lucide-react';
import type { HealthResult, Settings } from '../types';
import { useSettings } from '../context/settings-context';
import { useAnalyses } from '../context/analyses-context';
import { useAuth } from '../context/auth-context';
import { useToast } from '../context/toast-context';
import { createLiveService } from '../lib/liveService';
import { validatePassword } from '../lib/password';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Toggle } from '../components/ui/Toggle';
import { PasswordMeter } from '../components/auth/PasswordMeter';
import { downloadJson, formatPercent } from '../lib/format';
import { cn } from '../lib/cn';

const FIELD_CLASS =
  'h-10 w-full rounded-xl border border-white/10 bg-ink-850/70 px-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40 disabled:cursor-not-allowed disabled:opacity-60';

function AboutRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-mist-500">{label}</dt>
      <dd className="text-right text-mist-200">{value}</dd>
    </div>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { analyses, clear } = useAnalyses();
  const {
    user,
    updateProfile,
    changePassword,
    logoutAll,
    deleteAccount,
  } = useAuth();
  const { toast } = useToast();

  const [draft, setDraft] = useState<Settings>(settings);
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    setProfileName(user?.name ?? '');
  }, [user?.name]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

  const apiUrlError = useMemo(() => {
    const value = draft.apiBaseUrl.trim();
    if (!value) return 'Enter the API base URL.';
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return 'Use an http:// or https:// URL.';
      }
    } catch {
      return 'Enter a valid URL, for example http://localhost:3000.';
    }
    return null;
  }, [draft.apiBaseUrl]);

  const patch = (value: Partial<Settings>): void => {
    setDraft((previous) => ({ ...previous, ...value }));
  };

  const save = (): void => {
    if (apiUrlError) {
      toast(apiUrlError, 'error');
      return;
    }
    updateSettings({
      ...draft,
      apiBaseUrl: draft.apiBaseUrl.trim().replace(/\/+$/, ''),
    });
    toast('Settings saved.', 'success');
  };

  const testConnection = async (): Promise<void> => {
    if (apiUrlError) {
      toast(apiUrlError, 'error');
      return;
    }
    setTesting(true);
    setHealth(null);
    try {
      const service = createLiveService({
        ...draft,
        apiBaseUrl: draft.apiBaseUrl.trim(),
        mode: 'live',
      });
      const result = await service.health();
      setHealth(result);
      toast(
        result.ok
          ? 'Connection successful.'
          : (result.error ?? 'Connection failed.'),
        result.ok ? 'success' : 'error',
      );
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : 'Connection failed.';
      setHealth({ ok: false, error: message });
      toast(message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const exportAll = (): void => {
    if (analyses.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`veri-voice-history-${stamp}.json`, analyses);
    toast('History exported as JSON.', 'success');
  };

  const handleClear = async (): Promise<void> => {
    setBusy(true);
    try {
      await clear();
      setConfirmClear(false);
      toast('History cleared.', 'success');
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not clear history.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const resetToDefaults = (): void => {
    resetSettings();
    toast('Settings reset to defaults.', 'info');
  };

  const handleProfile = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (!user) return;
    const name = profileName.trim();
    if (name.length < 2) {
      toast('Enter a name with at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile(name);
      toast('Profile updated.', 'success');
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not update profile.',
        'error',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePassword = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    const policyError = validatePassword(newPassword);
    if (policyError) {
      toast(policyError, 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('New passwords do not match.', 'error');
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password updated. Other sessions were signed out.', 'success');
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not update password.',
        'error',
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSignOutAll = async (): Promise<void> => {
    setSigningOutAll(true);
    try {
      await logoutAll();
      toast('Signed out of all sessions.', 'info');
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not sign out.',
        'error',
      );
    } finally {
      setSigningOutAll(false);
    }
  };

  const handleDeleteAccount = async (): Promise<void> => {
    if (!deletePassword) {
      toast('Enter your password to confirm.', 'error');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteAccount(deletePassword);
      setConfirmDeleteAccount(false);
      setDeletePassword('');
      toast('Your account and all data were deleted.', 'success');
    } catch (caught) {
      toast(
        caught instanceof Error
          ? caught.message
          : 'Could not delete your account.',
        'error',
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const threshold = draft.decisionThreshold;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-gradient text-xl font-semibold tracking-tight sm:text-2xl">
              Settings
            </h2>
            {dirty ? <Badge variant="warn">Unsaved changes</Badge> : null}
          </div>
          <p className="mt-1 text-sm text-mist-400">
            Configure the detection engine, your account and stored data.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDraft(settings)}
            disabled={!dirty}
          >
            Discard
          </Button>
          <Button
            size="sm"
            onClick={save}
            disabled={!dirty || Boolean(apiUrlError)}
            leftIcon={<Save className="size-4" />}
          >
            Save changes
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Radio className="size-4 text-brand-300" />
              <h3 className="text-sm font-medium text-mist-100">
                Detection engine
              </h3>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-brand-400/20 bg-brand-500/[0.06] p-4">
              <Radio className="mt-0.5 size-4 shrink-0 text-brand-300" />
              <div>
                <p className="text-sm font-medium text-mist-100">
                  Live detection API
                </p>
                <p className="mt-1 text-xs leading-relaxed text-mist-500">
                  Samples are analyzed by the Fastify backend and stored in
                  PostgreSQL. Signed-in accounts can only access their own
                  analyses.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <label
                htmlFor="api-url"
                className="text-xs font-medium text-mist-300"
              >
                API base URL
              </label>
              <div className="flex gap-2">
                <input
                  id="api-url"
                  type="url"
                  value={draft.apiBaseUrl}
                  onChange={(event) =>
                    patch({ apiBaseUrl: event.target.value })
                  }
                  placeholder="http://localhost:3000"
                  aria-invalid={Boolean(apiUrlError)}
                  aria-describedby="api-url-help"
                  className={cn(FIELD_CLASS, 'min-w-0 flex-1')}
                />
                <Button
                  variant="outline"
                  onClick={() => void testConnection()}
                  loading={testing}
                  leftIcon={!testing ? <Wifi className="size-4" /> : undefined}
                >
                  Test
                </Button>
              </div>
              <p
                id="api-url-help"
                className={cn(
                  'text-[11px]',
                  apiUrlError ? 'text-danger-400' : 'text-mist-500',
                )}
              >
                {apiUrlError ? (
                  apiUrlError
                ) : (
                  <>
                    Base URL of the Fastify backend. It must expose{' '}
                    <code className="rounded bg-white/5 px-1 py-0.5 font-mono text-[10px] text-mist-300">
                      /api/analyses
                    </code>{' '}
                    and JWT authentication endpoints.
                  </>
                )}
              </p>

              {health ? (
                <div
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                    health.ok
                      ? 'border-human-500/30 bg-human-500/10 text-human-300'
                      : 'border-danger-500/30 bg-danger-500/10 text-danger-400',
                  )}
                >
                  {health.ok ? (
                    <CheckCircle2 className="size-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="size-4 shrink-0" />
                  )}
                  <span className="min-w-0 truncate">
                    {health.ok
                      ? `Connected · ${health.service ?? 'service'}${
                          health.latencyMs
                            ? ` · ${health.latencyMs} ms`
                            : ''
                        }`
                      : (health.error ?? 'Connection failed')}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="mt-5 rounded-xl border border-white/5 bg-ink-850/40 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gauge className="size-4 text-warn-400" />
                  <span className="text-sm font-medium text-mist-100">
                    Decision threshold
                  </span>
                </div>
                <span className="font-mono text-sm tabular-nums text-mist-200">
                  {formatPercent(threshold, 0)}
                </span>
              </div>

              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.01}
                value={threshold}
                onChange={(event) =>
                  patch({ decisionThreshold: Number(event.target.value) })
                }
                aria-label="Decision threshold"
                className="mt-3 w-full cursor-pointer"
              />

              <div className="mt-2 flex h-2 overflow-hidden rounded-full">
                <div
                  className="bg-human-400/60"
                  style={{ width: `${(1 - threshold) * 100}%` }}
                />
                <div
                  className="bg-warn-400/60"
                  style={{ width: `${(threshold * 2 - 1) * 100}%` }}
                />
                <div
                  className="bg-ai-400/60"
                  style={{ width: `${(1 - threshold) * 100}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[10px] text-mist-500">
                <span>Human ≤ {formatPercent(1 - threshold, 0)}</span>
                <span>Uncertain</span>
                <span>AI ≥ {formatPercent(threshold, 0)}</span>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
                Samples with an AI likelihood above the threshold are flagged as
                AI-generated. A wider middle band produces more “uncertain”
                verdicts. Applies to new analyses.
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Settings2 className="size-4 text-brand-300" />
              <h3 className="text-sm font-medium text-mist-100">Preferences</h3>
            </div>
            <div className="mt-3 space-y-2">
              <Toggle
                checked={draft.reduceMotion}
                onChange={(checked) => patch({ reduceMotion: checked })}
                label="Reduce motion"
                description="Minimize animations and transitions across the interface."
              />
              <Toggle
                checked={draft.autoAnalyze}
                onChange={(checked) => patch({ autoAnalyze: checked })}
                label="Auto-analyze on select"
                description="Start the detector immediately after choosing or recording a sample."
              />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <User className="size-4 text-brand-300" />
              <h3 className="text-sm font-medium text-mist-100">Profile</h3>
            </div>
            <p className="mt-1 text-xs text-mist-500">
              The name shown across your workspace.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => void handleProfile(event)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-name"
                    className="text-xs font-medium text-mist-300"
                  >
                    Display name
                  </label>
                  <input
                    id="profile-name"
                    value={profileName}
                    onChange={(event) => setProfileName(event.target.value)}
                    maxLength={120}
                    autoComplete="name"
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-email"
                    className="text-xs font-medium text-mist-300"
                  >
                    Email
                  </label>
                  <input
                    id="profile-email"
                    value={user?.email ?? ''}
                    readOnly
                    disabled
                    className={FIELD_CLASS}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Badge variant={user?.role === 'admin' ? 'brand' : 'neutral'}>
                  {user?.role === 'admin' ? 'Administrator' : 'Member'}
                </Badge>
                <Button
                  type="submit"
                  size="sm"
                  loading={savingProfile}
                  disabled={!user || profileName.trim() === user.name}
                  leftIcon={<Save className="size-4" />}
                >
                  Save profile
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-brand-300" />
              <h3 className="text-sm font-medium text-mist-100">Security</h3>
            </div>
            <p className="mt-1 text-xs text-mist-500">
              Changing your password signs out every other session.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => void handlePassword(event)}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="current-password"
                  className="text-xs font-medium text-mist-300"
                >
                  Current password
                </label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  maxLength={72}
                  className={FIELD_CLASS}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="text-xs font-medium text-mist-300"
                  >
                    New password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={72}
                    className={FIELD_CLASS}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="confirm-new-password"
                    className="text-xs font-medium text-mist-300"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={72}
                    className={FIELD_CLASS}
                  />
                </div>
              </div>
              <PasswordMeter password={newPassword} />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  loading={changingPassword}
                  disabled={
                    !currentPassword || !newPassword || !confirmPassword
                  }
                  leftIcon={<KeyRound className="size-4" />}
                >
                  Update password
                </Button>
              </div>
            </form>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/5 pt-4">
              <div>
                <p className="text-xs font-medium text-mist-200">
                  Sign out everywhere
                </p>
                <p className="mt-0.5 text-[11px] text-mist-500">
                  Revokes all refresh tokens on every device.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleSignOutAll()}
                loading={signingOutAll}
                leftIcon={<LogOut className="size-4" />}
              >
                Sign out all
              </Button>
            </div>
          </Card>

          <Card className="border-danger-500/20 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-danger-400" />
              <h3 className="text-sm font-medium text-mist-100">Danger zone</h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-mist-500">
              Permanently delete your account along with every saved analysis,
              stored audio file and refresh token. This cannot be undone.
            </p>
            <div className="mt-3 flex justify-end">
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteAccount(true)}
                leftIcon={<Trash2 className="size-4" />}
              >
                Delete account
              </Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-human-300" />
              <h3 className="text-sm font-medium text-mist-100">Stored data</h3>
            </div>
            <p className="mt-1 text-xs text-mist-500">
              {analyses.length} saved{' '}
              {analyses.length === 1 ? 'analysis' : 'analyses'} with audio stored
              securely on the server.
            </p>
            <div className="mt-3 space-y-2">
              <Button
                variant="outline"
                size="sm"
                fullWidth
                onClick={exportAll}
                disabled={analyses.length === 0}
                leftIcon={<Download className="size-4" />}
              >
                Export all analyses
              </Button>
              <Button
                variant="danger"
                size="sm"
                fullWidth
                onClick={() => setConfirmClear(true)}
                disabled={analyses.length === 0}
                leftIcon={<Trash2 className="size-4" />}
              >
                Clear history
              </Button>
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                onClick={resetToDefaults}
                leftIcon={<RotateCcw className="size-4" />}
              >
                Reset settings
              </Button>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Info className="size-4 text-mist-500" />
              <h3 className="text-sm font-medium text-mist-100">About</h3>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <AboutRow label="App version" value="v0.1.0" />
              <AboutRow label="Engine" value="Fastify API" />
              <AboutRow label="Storage" value="PostgreSQL + server disk" />
              <AboutRow label="Stack" value="React 19 · TS · Tailwind 4" />
            </dl>
            <p className="mt-3 border-t border-white/5 pt-3 text-[11px] leading-relaxed text-mist-500">
              VeriVoice is a research prototype. Detection results are
              probabilistic and should not be used as the sole basis for
              high-stakes decisions.
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all history?"
        description="This removes every saved analysis and its uploaded audio from the server. This cannot be undone."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setConfirmClear(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleClear()}
              loading={busy}
              leftIcon={<Trash2 className="size-4" />}
            >
              Clear everything
            </Button>
          </div>
        }
      />

      <Modal
        open={confirmDeleteAccount}
        onClose={() => {
          if (deletingAccount) return;
          setConfirmDeleteAccount(false);
          setDeletePassword('');
        }}
        title="Delete your account?"
        description="This permanently removes your account, all saved analyses and stored audio. Enter your password to confirm."
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmDeleteAccount(false);
                setDeletePassword('');
              }}
              disabled={deletingAccount}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDeleteAccount()}
              loading={deletingAccount}
              disabled={!deletePassword}
              leftIcon={<Trash2 className="size-4" />}
            >
              Delete forever
            </Button>
          </div>
        }
      >
        <label
          htmlFor="delete-password"
          className="text-xs font-medium text-mist-300"
        >
          Password
        </label>
        <input
          id="delete-password"
          type="password"
          value={deletePassword}
          onChange={(event) => setDeletePassword(event.target.value)}
          autoComplete="current-password"
          maxLength={72}
          disabled={deletingAccount}
          className={cn(FIELD_CLASS, 'mt-1.5')}
        />
      </Modal>
    </div>
  );
}
