import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Database,
  Download,
  FlaskConical,
  Gauge,
  Info,
  Radio,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Wifi,
} from 'lucide-react';
import type { DataMode, HealthResult, Settings } from '../types';
import { useSettings } from '../context/settings-context';
import { useAnalyses } from '../context/analyses-context';
import { useToast } from '../context/toast-context';
import { createLiveService } from '../lib/liveService';
import { createDemoService } from '../lib/mockService';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Toggle } from '../components/ui/Toggle';
import { downloadJson, formatPercent } from '../lib/format';
import { cn } from '../lib/cn';

const MODES: Array<{
  value: DataMode;
  title: string;
  description: string;
  icon: typeof FlaskConical;
}> = [
  {
    value: 'demo',
    title: 'Demo engine',
    description:
      'Simulated locally in your browser. Great for exploring the UI without a backend.',
    icon: FlaskConical,
  },
  {
    value: 'live',
    title: 'Live API',
    description:
      'Send samples to your Fastify backend and Python detection service for real inference.',
    icon: Radio,
  },
];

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
  const { toast } = useToast();

  const [draft, setDraft] = useState<Settings>(settings);
  const [health, setHealth] = useState<HealthResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

  const patch = (value: Partial<Settings>): void => {
    setDraft((previous) => ({ ...previous, ...value }));
  };

  const save = (): void => {
    updateSettings(draft);
    toast('Settings saved.', 'success');
  };

  const testConnection = async (): Promise<void> => {
    setTesting(true);
    setHealth(null);
    try {
      const service =
        draft.mode === 'live'
          ? createLiveService({ ...draft, mode: 'live' })
          : createDemoService({ ...draft, mode: 'demo' });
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
            Configure the detection engine, preferences and local data.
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
            disabled={!dirty}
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
            <p className="mt-1 text-xs text-mist-500">
              Choose where voice samples are processed.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {MODES.map((option) => {
                const Icon = option.icon;
                const selected = draft.mode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => patch({ mode: option.value })}
                    className={cn(
                      'rounded-xl border p-4 text-left transition',
                      selected
                        ? 'border-brand-400/50 bg-brand-500/[0.08] shadow-[0_10px_34px_-22px_rgba(139,92,246,0.9)]'
                        : 'border-white/5 bg-ink-850/50 hover:border-white/10',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon
                          className={cn(
                            'size-4',
                            selected ? 'text-brand-300' : 'text-mist-500',
                          )}
                        />
                        <span className="text-sm font-medium text-mist-100">
                          {option.title}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'flex size-4 items-center justify-center rounded-full border',
                          selected
                            ? 'border-transparent bg-[linear-gradient(135deg,#7c3aed,#22d3ee)] text-white'
                            : 'border-white/15',
                        )}
                      >
                        {selected ? <Check className="size-3" /> : null}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-mist-500">
                      {option.description}
                    </p>
                  </button>
                );
              })}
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
                  disabled={draft.mode === 'demo'}
                  placeholder="http://localhost:3000"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-850/70 px-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40 disabled:cursor-not-allowed disabled:opacity-50"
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
              <p className="text-[11px] text-mist-500">
                Used for live inference. The Fastify backend should expose{' '}
                <code className="rounded bg-white/5 px-1 py-0.5 font-mono text-[10px] text-mist-300">
                  /api/analyses
                </code>
                .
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
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-human-300" />
              <h3 className="text-sm font-medium text-mist-100">Local data</h3>
            </div>
            <p className="mt-1 text-xs text-mist-500">
              {analyses.length} saved{' '}
              {analyses.length === 1 ? 'analysis' : 'analyses'} with audio stored
              in this browser.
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
              <AboutRow
                label="Engine"
                value={draft.mode === 'demo' ? 'Demo 1.0.0' : 'Fastify API'}
              />
              <AboutRow label="Storage" value="IndexedDB + localStorage" />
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
        description="This removes every saved analysis and its stored audio from this browser. This cannot be undone."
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
    </div>
  );
}
