import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Download,
  HardDrive,
  History,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { Analysis } from '../types';
import { useAnalyses } from '../context/analyses-context';
import { useToast } from '../context/toast-context';
import { api } from '../lib/api';
import { AudioPlayer } from '../components/audio/AudioPlayer';
import { FactorBreakdown } from '../components/analysis/FactorBreakdown';
import { VerdictCard } from '../components/analysis/VerdictCard';
import { MetricsGrid } from '../components/analysis/MetricsGrid';
import { QualityPanel } from '../components/analysis/QualityPanel';
import { VerdictBadge } from '../components/analysis/VerdictBadge';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { Modal } from '../components/ui/Modal';
import {
  downloadJson,
  formatBytes,
  formatDate,
  formatDuration,
  formatPercent,
} from '../lib/format';
import { cn } from '../lib/cn';

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-xs text-mist-500">{label}</dt>
      <dd
        className={cn(
          'max-w-[65%] truncate text-right text-xs text-mist-200',
          mono && 'font-mono',
        )}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

interface RemoteState {
  id: string;
  analysis: Analysis | null;
  error: string | null;
  loading: boolean;
}

export default function AnalysisDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getById, getRemote, loading, remove } = useAnalyses();
  const { toast } = useToast();

  const cached = id ? getById(id) : undefined;
  const [remote, setRemote] = useState<RemoteState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const analysis =
    cached ??
    (remote && remote.id === id ? (remote.analysis ?? undefined) : undefined);

  const remoteLoading = Boolean(
    id && !cached && (!remote || remote.id !== id || remote.loading),
  );
  const remoteError =
    remote && remote.id === id ? (remote.error ?? null) : null;

  useEffect(() => {
    if (!id || cached) return;

    let cancelled = false;
    setRemote({ id, analysis: null, error: null, loading: true });

    getRemote(id)
      .then((item) => {
        if (cancelled) return;
        setRemote({ id, analysis: item, error: null, loading: false });
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setRemote({
          id,
          analysis: null,
          error:
            caught instanceof Error
              ? caught.message
              : 'Could not load this analysis.',
          loading: false,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [id, cached, getRemote, reloadKey]);

  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<
    'loading' | 'ready' | 'unavailable'
  >('loading');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    if (!analysis) return;

    if (!analysis.audioUrl) {
      setAudioSrc(null);
      setAudioState('unavailable');
      return;
    }

    setAudioState('loading');

    const load = async (): Promise<void> => {
      try {
        const blob = await api.getBlob(analysis.audioUrl as string);
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setAudioSrc(createdUrl);
        setAudioState('ready');
      } catch {
        if (cancelled) return;
        setAudioSrc(null);
        setAudioState('unavailable');
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [analysis]);

  const handleDelete = async (): Promise<void> => {
    if (!analysis) return;
    setBusy(true);
    try {
      await remove(analysis.id);
      toast('Analysis deleted.', 'success');
      navigate('/history');
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not delete analysis.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = (): void => {
    if (!analysis) return;
    const base = analysis.fileName.replace(/\.[^.]+$/, '');
    downloadJson(`${base}-report.json`, analysis);
    toast('Report downloaded.', 'success');
  };

  if (!analysis) {
    if (loading || remoteLoading) {
      return (
        <Card className="flex min-h-[320px] items-center justify-center p-8">
          <div className="flex flex-col items-center gap-3">
            <Spinner />
            <p className="text-sm text-mist-400">Loading analysis…</p>
          </div>
        </Card>
      );
    }

    if (remoteError) {
      return (
        <Card>
          <EmptyState
            icon={<AlertTriangle className="size-6" />}
            title="Could not load analysis"
            description={remoteError}
            action={
              <Button
                size="sm"
                leftIcon={<RefreshCw className="size-4" />}
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </Button>
            }
          />
        </Card>
      );
    }

    return (
      <Card>
        <EmptyState
          icon={<History className="size-6" />}
          title="Analysis not found"
          description="This report may have been deleted or the link is incorrect."
          action={
            <Link to="/history">
              <Button size="sm" leftIcon={<ArrowLeft className="size-4" />}>
                Back to history
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/history"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-mist-400 transition hover:text-mist-200"
        >
          <ArrowLeft className="size-3.5" /> Back to history
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-gradient truncate text-xl font-semibold tracking-tight sm:text-2xl">
                {analysis.fileName}
              </h2>
              {analysis.verdict ? (
                <VerdictBadge verdict={analysis.verdict} />
              ) : (
                <Badge variant="neutral" className="capitalize">
                  {analysis.status}
                </Badge>
              )}
              <Badge variant="brand">Live</Badge>
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mist-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" />
                {formatDate(analysis.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1">
                <HardDrive className="size-3.5" />
                {formatBytes(analysis.fileSize)}
              </span>
              {analysis.durationSec ? (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {formatDuration(analysis.durationSec)}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={downloadReport}
              leftIcon={<Download className="size-4" />}
            >
              Report
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              leftIcon={<Trash2 className="size-4" />}
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      {analysis.metrics && analysis.verdict ? (
        <VerdictCard analysis={analysis} />
      ) : (
        <Card className="flex items-center gap-3 p-5">
          <Spinner />
          <div>
            <p className="text-sm font-medium capitalize text-mist-100">
              Analysis {analysis.status}
            </p>
            <p className="mt-0.5 text-xs text-mist-400">
              {analysis.error ??
                'This analysis has not finished processing yet. Refresh the history to check again.'}
            </p>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-4 sm:p-5">
            <h3 className="mb-3 text-sm font-medium text-mist-100">
              Audio preview
            </h3>
            {audioState === 'unavailable' ? (
              <div className="rounded-xl border border-white/5 bg-ink-850/50 p-6 text-center text-xs text-mist-400">
                Stored audio is unavailable for this analysis. It may have been
                removed from the server.
              </div>
            ) : audioState === 'loading' ? (
              <div className="flex items-center justify-center rounded-xl border border-white/5 bg-ink-850/50 py-10">
                <div className="flex flex-col items-center gap-2">
                  <Spinner />
                  <p className="text-xs text-mist-500">Loading stored audio…</p>
                </div>
              </div>
            ) : (
              <AudioPlayer src={audioSrc} title={analysis.fileName} />
            )}
          </Card>

          {analysis.metrics ? (
            <Card className="p-4 sm:p-5">
              <h3 className="mb-3 text-sm font-medium text-mist-100">
                Acoustic features
              </h3>
              <MetricsGrid metrics={analysis.metrics} />
            </Card>
          ) : null}

          <QualityPanel analysis={analysis} />

          {analysis.metrics ? (
            <Card className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium text-mist-100">
                  Why this verdict
                </h3>
                <Badge variant="neutral">Signal contributions</Badge>
              </div>
              <FactorBreakdown metrics={analysis.metrics} />
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-medium text-mist-100">File details</h3>
            <dl className="mt-3 space-y-2.5">
              <InfoRow label="File name" value={analysis.fileName} />
              <InfoRow label="Type" value={analysis.mimeType || 'unknown'} />
              <InfoRow label="Size" value={formatBytes(analysis.fileSize)} />
              <InfoRow label="Uploaded" value={formatDate(analysis.createdAt)} />
              <InfoRow
                label="Duration"
                value={
                  analysis.durationSec
                    ? formatDuration(analysis.durationSec)
                    : '—'
                }
              />
              <InfoRow label="Analysis ID" value={analysis.id} mono />
            </dl>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-medium text-mist-100">Engine</h3>
            <dl className="mt-3 space-y-2.5">
              <InfoRow label="Model" value={analysis.modelVersion} />
              <InfoRow label="Source" value="Live API" />
              <InfoRow label="Status" value={analysis.status} />
              {analysis.metrics ? (
                <InfoRow
                  label="Confidence"
                  value={formatPercent(analysis.metrics.confidence, 0)}
                />
              ) : null}
            </dl>
          </Card>

          <div className="rounded-2xl border border-white/5 bg-ink-850/30 p-4 text-[11px] leading-relaxed text-mist-500">
            Verdicts are probabilistic and intended to support — not replace —
            human judgement. Short or noisy clips can be harder to classify
            reliably.
          </div>
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this analysis?"
        description={`"${analysis.fileName}" and its stored audio will be permanently removed.`}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setConfirmDelete(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDelete()}
              loading={busy}
              leftIcon={<Trash2 className="size-4" />}
            >
              Delete
            </Button>
          </div>
        }
      />
    </div>
  );
}
