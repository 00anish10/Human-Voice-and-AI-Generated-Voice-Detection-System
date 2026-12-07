import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  History,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { Analysis, Verdict } from '../types';
import { useAnalyses } from '../context/analyses-context';
import { useToast } from '../context/toast-context';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { AnalysisRow } from '../components/analysis/AnalysisRow';
import { downloadCsv, downloadJson } from '../lib/format';
import { cn } from '../lib/cn';

type VerdictFilter = 'all' | Verdict;
type SortOption = 'newest' | 'oldest' | 'confidence';

const FILTERS: Array<{ value: VerdictFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'human', label: 'Human' },
  { value: 'ai', label: 'AI' },
  { value: 'uncertain', label: 'Uncertain' },
];

const ACTIVE_FILTER_CLASSES: Record<VerdictFilter, string> = {
  all: 'border-white/15 bg-white/10 text-mist-100',
  human: 'border-human-500/30 bg-human-500/10 text-human-300',
  ai: 'border-ai-500/30 bg-ai-500/10 text-ai-300',
  uncertain: 'border-warn-500/30 bg-warn-500/10 text-warn-400',
};

export default function HistoryPage() {
  const { analyses, loading, error, refresh, remove, clear } = useAnalyses();
  const { toast } = useToast();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VerdictFilter>('all');
  const [sort, setSort] = useState<SortOption>('newest');
  const [pendingDelete, setPendingDelete] = useState<Analysis | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const counts = useMemo(() => {
    return {
      all: analyses.length,
      human: analyses.filter((item) => item.verdict === 'human').length,
      ai: analyses.filter((item) => item.verdict === 'ai').length,
      uncertain: analyses.filter((item) => item.verdict === 'uncertain').length,
    };
  }, [analyses]);

  const filtered = useMemo(() => {
    let list = analyses.slice();
    const trimmed = query.trim().toLowerCase();
    if (trimmed) {
      list = list.filter((item) =>
        item.fileName.toLowerCase().includes(trimmed),
      );
    }
    if (filter !== 'all') {
      list = list.filter((item) => item.verdict === filter);
    }
    list.sort((a, b) => {
      if (sort === 'oldest') {
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      }
      if (sort === 'confidence') {
        return (b.metrics?.confidence ?? 0) - (a.metrics?.confidence ?? 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return list;
  }, [analyses, query, filter, sort]);

  const exportAll = (): void => {
    if (analyses.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`veri-voice-history-${stamp}.json`, analyses);
    toast('History exported as JSON.', 'success');
  };

  const exportCsv = (): void => {
    if (filtered.length === 0) return;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(
      `veri-voice-history-${stamp}.csv`,
      [
        'File name',
        'Uploaded',
        'Verdict',
        'Status',
        'AI probability',
        'Human probability',
        'Confidence',
        'Duration (s)',
        'Sample rate (Hz)',
        'Size (bytes)',
        'Model',
      ],
      filtered.map((item) => [
        item.fileName,
        item.createdAt,
        item.verdict ?? '',
        item.status,
        item.metrics?.aiProbability ?? '',
        item.metrics?.humanProbability ?? '',
        item.metrics?.confidence ?? '',
        item.metrics?.durationSec ?? '',
        item.metrics?.sampleRate ?? '',
        item.fileSize,
        item.modelVersion,
      ]),
    );
    toast('History exported as CSV.', 'success');
  };

  const handleDelete = async (): Promise<void> => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await remove(pendingDelete.id);
      toast('Analysis deleted.', 'success');
      setPendingDelete(null);
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Could not delete analysis.',
        'error',
      );
    } finally {
      setBusy(false);
    }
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-gradient text-xl font-semibold tracking-tight sm:text-2xl">
            Analysis history
          </h2>
          <p className="mt-1 text-sm text-mist-400">
            {analyses.length > 0
              ? `${analyses.length} saved ${analyses.length === 1 ? 'analysis' : 'analyses'}`
              : 'No analyses saved yet'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            loading={loading}
            leftIcon={<RefreshCw className="size-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportAll}
            disabled={analyses.length === 0}
            leftIcon={<Download className="size-4" />}
          >
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            leftIcon={<FileSpreadsheet className="size-4" />}
          >
            CSV
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmClear(true)}
            disabled={analyses.length === 0}
            leftIcon={<Trash2 className="size-4" />}
          >
            Clear all
          </Button>
        </div>
      </div>

      {error && analyses.length > 0 ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-danger-500/30 bg-danger-500/10 p-4 text-xs text-danger-400 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-start gap-2 leading-relaxed">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            Showing the last loaded results. {error}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void refresh()}
            loading={loading}
            leftIcon={<RefreshCw className="size-4" />}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <Card className="p-3 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist-500" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by file name…"
                className="h-10 w-full rounded-xl border border-white/10 bg-ink-850/70 pl-9 pr-3 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40"
              />
            </div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-mist-500" />
              <select
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value as SortOption)
                }
                className="h-10 rounded-xl border border-white/10 bg-ink-850 px-3 text-xs text-mist-200 focus:border-brand-400/50 focus:outline-none focus:ring-1 focus:ring-brand-400/40"
                aria-label="Sort analyses"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="confidence">Highest confidence</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition',
                    active
                      ? ACTIVE_FILTER_CLASSES[option.value]
                      : 'border-transparent text-mist-400 hover:bg-white/5 hover:text-mist-200',
                  )}
                >
                  {option.label}
                  <span className="text-[10px] opacity-70">
                    {counts[option.value]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {error && analyses.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <AlertTriangle className="size-6 text-danger-400" />
            <div>
              <p className="text-sm font-medium text-mist-100">
                Could not load history
              </p>
              <p className="mt-1 text-xs text-mist-400">{error}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void refresh()}
              leftIcon={<RefreshCw className="size-4" />}
            >
              Retry
            </Button>
          </div>
        ) : loading && analyses.length === 0 ? (
          <div className="divide-y divide-white/5">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-3 px-4 py-3">
                <div className="size-10 animate-pulse rounded-xl bg-white/5" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/2 animate-pulse rounded bg-white/5" />
                  <div className="h-2.5 w-1/3 animate-pulse rounded bg-white/5" />
                </div>
                <div className="h-6 w-16 animate-pulse rounded-full bg-white/5" />
              </div>
            ))}
          </div>
        ) : analyses.length === 0 ? (
          <EmptyState
            icon={<History className="size-6" />}
            title="Your history is empty"
            description="Analyses you run will be saved here so you can revisit verdicts and feature breakdowns."
            action={
              <Link to="/analyze">
                <Button size="sm">Run an analysis</Button>
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="size-6" />}
            title="No matching analyses"
            description="Try a different search term or clear the verdict filter."
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="divide-y divide-white/5">
              {filtered.map((analysis) => (
                <AnalysisRow
                  key={analysis.id}
                  analysis={analysis}
                  onDelete={setPendingDelete}
                />
              ))}
            </div>
            <div className="border-t border-white/5 px-4 py-3 text-center text-[11px] text-mist-500">
              Showing {filtered.length} of {analyses.length}
            </div>
          </>
        )}
      </Card>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete this analysis?"
        description={
          pendingDelete
            ? `"${pendingDelete.fileName}" and its stored audio will be permanently removed.`
            : undefined
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setPendingDelete(null)}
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
    </div>
  );
}
