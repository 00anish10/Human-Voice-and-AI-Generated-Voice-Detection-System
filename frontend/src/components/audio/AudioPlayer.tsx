import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import {
  computeSpectrogram,
  computeWaveform,
  decodeAudioFile,
  type SpectrogramData,
} from '../../lib/audio';
import { cn } from '../../lib/cn';
import { formatDuration } from '../../lib/format';
import { Spinner } from '../ui/Spinner';
import { WaveformCanvas } from './WaveformCanvas';
import { Spectrogram } from './Spectrogram';

export interface AudioPlayerProps {
  src: string | null;
  title?: string;
  className?: string;
}

export function AudioPlayer({ src, title, className }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [loading, setLoading] = useState(Boolean(src));
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [spectrogram, setSpectrogram] = useState<SpectrogramData | null>(null);
  const [view, setView] = useState<'waveform' | 'spectrogram'>('waveform');

  useEffect(() => {
    let cancelled = false;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPeaks([]);
    setSpectrogram(null);

    if (!src) {
      setLoading(false);
      setError('Audio preview is unavailable for this analysis.');
      return;
    }

    setLoading(true);
    setError(null);

    const load = async (): Promise<void> => {
      try {
        const response = await fetch(src);
        if (!response.ok) throw new Error('Unable to read audio');
        const blob = await response.blob();
        const buffer = await decodeAudioFile(blob);
        if (cancelled) return;

        setDuration(buffer.duration);
        setPeaks(computeWaveform(buffer).peaks);
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });

        const spec = computeSpectrogram(buffer);
        if (cancelled) return;
        setSpectrogram(spec);
      } catch {
        if (!cancelled) {
          setError('Audio preview is unavailable for this analysis.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = (): void => {
      const audio = audioRef.current;
      if (audio) setCurrentTime(audio.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  const togglePlay = async (): Promise<void> => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setError('Playback was blocked by the browser.');
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const seek = (fraction: number): void => {
    const audio = audioRef.current;
    if (!audio || duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, fraction));
    audio.currentTime = clamped * duration;
    setCurrentTime(clamped * duration);
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div
      className={cn(
        'glass-card rounded-2xl p-4 sm:p-5',
        className,
      )}
    >
      <audio
        ref={audioRef}
        src={src ?? undefined}
        preload="metadata"
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(duration);
        }}
        onPause={() => setPlaying(false)}
      />

      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="truncate text-sm font-medium text-mist-200">
          {title ?? 'Audio preview'}
        </p>
        <div className="flex items-center gap-1 rounded-lg border border-white/5 bg-ink-900/70 p-0.5">
          <button
            type="button"
            onClick={() => setView('waveform')}
            className={cn(
              'rounded-md p-1.5 transition',
              view === 'waveform'
                ? 'bg-brand-500/15 text-brand-300'
                : 'text-mist-500 hover:text-mist-200',
            )}
            aria-label="Show waveform"
            aria-pressed={view === 'waveform'}
          >
            <Activity className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('spectrogram')}
            className={cn(
              'rounded-md p-1.5 transition',
              view === 'spectrogram'
                ? 'bg-brand-500/15 text-brand-300'
                : 'text-mist-500 hover:text-mist-200',
            )}
            aria-label="Show spectrogram"
            aria-pressed={view === 'spectrogram'}
          >
            <Waves className="size-4" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-[112px] items-center justify-center rounded-lg bg-ink-950/40 px-1">
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <Spinner />
            <p className="text-xs text-mist-500">Decoding audio…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <AlertTriangle className="size-5 text-warn-400" />
            <p className="text-xs text-mist-400">{error}</p>
          </div>
        ) : view === 'waveform' ? (
          <WaveformCanvas
            peaks={peaks}
            progress={progress}
            onSeek={seek}
            tone="brand"
            height={112}
          />
        ) : (
          <Spectrogram data={spectrogram} progress={progress} height={112} />
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={loading || Boolean(error) || !src}
          className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_55%,#22d3ee)] text-white shadow-[0_10px_28px_-10px_rgba(139,92,246,0.9)] transition hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? (
            <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/30" />
          ) : null}
          {playing ? (
            <Pause className="size-4 fill-current" />
          ) : (
            <Play className="ml-0.5 size-4 fill-current" />
          )}
        </button>

        <span className="w-10 shrink-0 font-mono text-[11px] tabular-nums text-mist-400">
          {formatDuration(currentTime)}
        </span>

        <input
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={progress}
          onChange={(event) => seek(Number(event.target.value))}
          disabled={loading || Boolean(error) || !src}
          aria-label="Seek"
          className="h-1 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-brand-400 disabled:opacity-40"
        />

        <span className="w-10 shrink-0 text-right font-mono text-[11px] tabular-nums text-mist-400">
          {formatDuration(duration)}
        </span>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => setMuted((previous) => !previous)}
            className="rounded-md p-1.5 text-mist-400 transition hover:bg-white/5 hover:text-mist-100"
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted || volume === 0 ? (
              <VolumeX className="size-4" />
            ) : (
              <Volume2 className="size-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(event) => {
              setVolume(Number(event.target.value));
              setMuted(false);
            }}
            aria-label="Volume"
            className="h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/10 accent-brand-400"
          />
        </div>
      </div>
    </div>
  );
}
