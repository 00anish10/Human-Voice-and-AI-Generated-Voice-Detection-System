import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Download,
  FileAudio,
  Info,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { Analysis, AnalyzeProgress, AnalyzeStage } from '../types';
import { useAnalyses } from '../context/analyses-context';
import { useSettings } from '../context/settings-context';
import { useToast } from '../context/toast-context';
import { AudioDropzone } from '../components/audio/AudioDropzone';
import { Recorder } from '../components/audio/Recorder';
import { AudioPlayer } from '../components/audio/AudioPlayer';
import { VerdictCard } from '../components/analysis/VerdictCard';
import { MetricsGrid } from '../components/analysis/MetricsGrid';
import { QualityPanel } from '../components/analysis/QualityPanel';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Spinner } from '../components/ui/Spinner';
import { generateDemoClip } from '../lib/audio';
import { downloadJson, formatBytes } from '../lib/format';
import { cn } from '../lib/cn';

const STAGES: Array<{ key: AnalyzeStage; label: string }> = [
  { key: 'decoding', label: 'Decoding audio' },
  { key: 'features', label: 'Extracting acoustic features' },
  { key: 'model', label: 'Running detection model' },
  { key: 'finalizing', label: 'Finalizing result' },
];

const IN_PROGRESS: AnalyzeStage[] = [
  'decoding',
  'features',
  'model',
  'finalizing',
];

const INITIAL_PROGRESS: AnalyzeProgress = {
  stage: 'idle',
  percent: 0,
  label: 'Waiting for a sample',
};

export default function AnalyzePage() {
  const { analyze } = useAnalyses();
  const { settings } = useSettings();
  const { toast } = useToast();

  const [tab, setTab] = useState<'upload' | 'record'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] =
    useState<AnalyzeProgress>(INITIAL_PROGRESS);
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const isAnalyzing = IN_PROGRESS.includes(progress.stage);
  const stageIndex = STAGES.findIndex((stage) => stage.key === progress.stage);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const startAnalysis = useCallback(
    async (target: File): Promise<void> => {
      setFile(target);
      setResult(null);
      setError(null);
      setProgress({ stage: 'decoding', percent: 6, label: 'Preparing audio' });

      try {
        const analysis = await analyze(target, setProgress);
        setResult(analysis);
        toast('Analysis complete.', 'success');
      } catch (caught) {
        const message =
          caught instanceof Error
            ? caught.message
            : 'Analysis failed. Please try again.';
        setError(message);
        setProgress({ stage: 'error', percent: 0, label: message });
        toast(message, 'error');
      }
    },
    [analyze, toast],
  );

  const reset = useCallback(() => {
    setFile(null);
    setResult(null);
    setError(null);
    setProgress(INITIAL_PROGRESS);
  }, []);

  const handleFile = useCallback(
    (selected: File) => {
      setFile(selected);
      setResult(null);
      setError(null);
      setProgress(INITIAL_PROGRESS);
      if (settings.autoAnalyze) void startAnalysis(selected);
    },
    [settings.autoAnalyze, startAnalysis],
  );

  const handleDemo = (): void => {
    handleFile(generateDemoClip());
    toast('Loaded a generated demo sample.', 'info');
  };

  const downloadReport = (): void => {
    if (!result) return;
    const base = result.fileName.replace(/\.[^.]+$/, '');
    downloadJson(`${base}-report.json`, result);
    toast('Report downloaded.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-gradient text-xl font-semibold tracking-tight sm:text-2xl">
            Analyze a voice sample
          </h2>
          <p className="mt-1 text-sm text-mist-400">
            Detect whether speech is human or AI-generated in seconds.
          </p>
        </div>
        <Badge variant="brand">Live engine</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.02fr_1fr]">
        <Card className="h-fit p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-white/5 bg-ink-900/70 p-0.5">
              <button
                type="button"
                onClick={() => setTab('upload')}
                disabled={isAnalyzing}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50',
                  tab === 'upload'
                    ? 'bg-white/5 text-mist-100'
                    : 'text-mist-400 hover:text-mist-200',
                )}
              >
                Upload file
              </button>
              <button
                type="button"
                onClick={() => setTab('record')}
                disabled={isAnalyzing}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50',
                  tab === 'record'
                    ? 'bg-white/5 text-mist-100'
                    : 'text-mist-400 hover:text-mist-200',
                )}
              >
                Record audio
              </button>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleDemo}
              disabled={isAnalyzing}
              leftIcon={<Sparkles className="size-4" />}
            >
              Demo sample
            </Button>
          </div>

          {tab === 'upload' ? (
            <AudioDropzone onFile={handleFile} disabled={isAnalyzing} />
          ) : (
            <Recorder onRecorded={handleFile} disabled={isAnalyzing} />
          )}

          {file ? (
            <div className="mt-4 rounded-xl border border-white/5 bg-ink-850/60 p-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-white/5 bg-ink-900 text-brand-300">
                  <FileAudio className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-mist-100">
                    {file.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-mist-500">
                    {formatBytes(file.size)} · {file.type || 'audio'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={reset}
                  disabled={isAnalyzing}
                  className="rounded-lg p-2 text-mist-500 transition hover:bg-white/5 hover:text-mist-100 disabled:pointer-events-none disabled:opacity-40"
                  aria-label="Remove selected file"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-3">
                {result ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={reset}
                    leftIcon={<RotateCcw className="size-4" />}
                  >
                    Analyze another sample
                  </Button>
                ) : (
                  <Button
                    fullWidth
                    onClick={() => void startAnalysis(file)}
                    loading={isAnalyzing}
                    disabled={isAnalyzing}
                    leftIcon={
                      !isAnalyzing ? <Activity className="size-4" /> : undefined
                    }
                  >
                    {isAnalyzing ? 'Analyzing…' : 'Analyze sample'}
                  </Button>
                )}
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/5 bg-ink-850/30 p-3 text-[11px] leading-relaxed text-mist-500">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <p>
              Your sample is decoded locally, then sent to the VeriVoice API for
              analysis. Results and audio are stored securely and only visible to
              your account.
            </p>
          </div>
        </Card>

        <div className="min-h-[420px]">
          {error ? (
            <Card className="flex h-full min-h-[420px] flex-col items-center justify-center p-6 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-danger-500/20 bg-danger-500/10 text-danger-400">
                <AlertTriangle className="size-6" />
              </div>
              <p className="mt-4 text-sm font-medium text-mist-100">
                Analysis failed
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-mist-400">
                {error}
              </p>
              <div className="mt-4 flex gap-2">
                {file ? (
                  <Button
                    size="sm"
                    onClick={() => void startAnalysis(file)}
                    leftIcon={<RotateCcw className="size-4" />}
                  >
                    Try again
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" onClick={reset}>
                  Choose another
                </Button>
              </div>
            </Card>
          ) : result ? (
            <div className="space-y-4">
              <VerdictCard analysis={result} />

              <Card className="p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-mist-100">
                    Audio preview
                  </h3>
                  <span className="text-[11px] text-mist-500">
                    {formatBytes(result.fileSize)}
                  </span>
                </div>
                <AudioPlayer src={previewUrl} title={result.fileName} />
              </Card>

              {result.metrics ? (
                <Card className="p-4 sm:p-5">
                  <h3 className="mb-3 text-sm font-medium text-mist-100">
                    Acoustic features
                  </h3>
                  <MetricsGrid metrics={result.metrics} />
                </Card>
              ) : null}

              <QualityPanel analysis={result} />

              <div className="flex flex-col gap-2 sm:flex-row">
                <Link to={`/history/${result.id}`} className="flex-1">
                  <Button
                    variant="secondary"
                    fullWidth
                    rightIcon={<ChevronRight className="size-4" />}
                  >
                    View full report
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={downloadReport}
                  leftIcon={<Download className="size-4" />}
                >
                  Download JSON
                </Button>
                <Button
                  variant="ghost"
                  onClick={reset}
                  leftIcon={<RotateCcw className="size-4" />}
                >
                  New
                </Button>
              </div>
            </div>
          ) : isAnalyzing ? (
            <Card className="flex h-full min-h-[420px] flex-col p-6">
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <div className="relative flex size-16 items-center justify-center rounded-full border border-brand-500/20 bg-brand-500/10">
                  <Spinner className="size-6" />
                  <span className="absolute inset-0 animate-ping rounded-full border border-brand-400/20" />
                </div>
                <div className="mt-5 flex h-8 items-end gap-1">
                  {Array.from({ length: 9 }, (_, index) => (
                    <span
                      key={index}
                      className="w-1.5 rounded-full bg-[linear-gradient(180deg,#a78bfa,#22d3ee)] animate-bar"
                      style={{
                        height: '100%',
                        animationDelay: `${index * 0.09}s`,
                      }}
                    />
                  ))}
                </div>
                <p className="mt-4 max-w-xs truncate text-sm font-medium text-mist-100">
                  Analyzing {file?.name ?? 'sample'}
                </p>
                <p className="mt-1 text-xs text-mist-500">
                  Extracting acoustic signatures and running the detector…
                </p>

                <div className="mt-5 w-full max-w-sm">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="truncate text-mist-400">
                      {progress.label}
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-mist-300">
                      {Math.round(progress.percent)}%
                    </span>
                  </div>
                  <ProgressBar value={progress.percent} />
                </div>

                <ul className="mt-6 w-full max-w-sm space-y-2.5 text-left">
                  {STAGES.map((stage, index) => {
                    const done = stageIndex === -1 || index < stageIndex;
                    const active = index === stageIndex;
                    return (
                      <li key={stage.key} className="flex items-center gap-2.5">
                        {done ? (
                          <CheckCircle2 className="size-4 shrink-0 text-human-400" />
                        ) : active ? (
                          <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-brand-400 border-t-transparent" />
                        ) : (
                          <span className="flex size-4 shrink-0 items-center justify-center">
                            <span className="size-1.5 rounded-full bg-ink-600" />
                          </span>
                        )}
                        <span
                          className={cn(
                            'text-xs',
                            done || active
                              ? 'text-mist-200'
                              : 'text-mist-500',
                          )}
                        >
                          {stage.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Card>
          ) : (
            <Card className="flex h-full min-h-[420px] flex-col items-center justify-center p-6">
              <EmptyState
                icon={<Sparkles className="size-6" />}
                title="Your verdict will appear here"
                description="Upload a file or record a sample, then run the detector. You'll get a confidence gauge, probability split and full acoustic breakdown."
              />
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <Badge variant="neutral">Spectral analysis</Badge>
                <Badge variant="neutral">Prosody cues</Badge>
                <Badge variant="neutral">Confidence score</Badge>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
