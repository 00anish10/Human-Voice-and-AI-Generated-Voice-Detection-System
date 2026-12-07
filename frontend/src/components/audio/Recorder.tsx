import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Mic, Square } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatDuration } from '../../lib/format';
import { useToast } from '../../context/toast-context';
import { Button } from '../ui/Button';

const BAR_COUNT = 28;
const MAX_SECONDS = 60;
const IDLE_BARS = Array.from({ length: BAR_COUNT }, () => 0.06);

export interface RecorderProps {
  onRecorded: (file: File) => void;
  disabled?: boolean;
}

export function Recorder({ onRecorded, disabled = false }: RecorderProps) {
  const { toast } = useToast();
  const [supported] = useState(
    () =>
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices) &&
      typeof MediaRecorder !== 'undefined',
  );
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [bars, setBars] = useState<number[]>(IDLE_BARS);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const cleanup = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    analyserRef.current = null;
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const start = async (): Promise<void> => {
    if (disabled || recording) return;

    if (!supported) {
      toast('Recording is not supported in this browser.', 'error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const context = new AudioContext();
      audioContextRef.current = context;
      if (context.state === 'suspended') await context.resume();

      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      source.connect(analyser);
      analyserRef.current = analyser;

      const preferredType = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus',
      )
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const type = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        const extension = type.includes('ogg') ? 'ogg' : 'webm';
        const stamp = new Date()
          .toISOString()
          .slice(0, 19)
          .replace(/[:T]/g, '-');
        const file = new File([blob], `recording-${stamp}.${extension}`, {
          type,
        });

        cleanup();
        setRecording(false);
        setElapsed(0);
        elapsedRef.current = 0;
        setBars(IDLE_BARS);
        onRecorded(file);
      };

      recorder.start();
      setRecording(true);
      setElapsed(0);
      elapsedRef.current = 0;

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 0.1;
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= MAX_SECONDS) {
          const active = mediaRecorderRef.current;
          if (active && active.state !== 'inactive') active.stop();
        }
      }, 100);

      const frequencyData = new Uint8Array(analyser.frequencyBinCount);
      const step = Math.max(1, Math.floor(frequencyData.length / BAR_COUNT));
      let lastFrame = 0;

      const tick = (time: number): void => {
        if (time - lastFrame > 55) {
          lastFrame = time;
          analyser.getByteFrequencyData(frequencyData);
          const next: number[] = [];
          for (let i = 0; i < BAR_COUNT; i += 1) {
            let sum = 0;
            for (let j = 0; j < step; j += 1) {
              sum += frequencyData[i * step + j] ?? 0;
            }
            const average = sum / step / 255;
            next.push(Math.min(1, Math.max(0.06, average * 1.7)));
          }
          setBars(next);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (caught) {
      cleanup();
      setRecording(false);
      const denied =
        caught instanceof DOMException && caught.name === 'NotAllowedError';
      toast(
        denied
          ? 'Microphone access was denied. Enable it in your browser settings.'
          : 'Could not start recording. Check your microphone and try again.',
        'error',
      );
    }
  };

  const stop = (): void => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      cleanup();
    };
  }, [cleanup]);

  if (!supported) {
    return (
      <div className="glass-card rounded-2xl border-dashed px-6 py-10 text-center">
        <Mic className="mx-auto size-6 text-mist-500" />
        <p className="mt-3 text-sm font-medium text-mist-200">
          Recording is unavailable
        </p>
        <p className="mt-1 text-xs text-mist-500">
          This browser does not support microphone recording. Upload a file
          instead.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card flex flex-col items-center rounded-2xl px-6 py-8 text-center">
      <div className="flex h-16 w-full items-center justify-center gap-1">
        {bars.map((value, index) => (
          <span
            key={index}
            className={cn(
              'w-1.5 rounded-full transition-[height] duration-100',
              recording
                ? 'bg-gradient-to-t from-brand-500 to-brand-300'
                : 'bg-ink-600',
            )}
            style={
              {
                height: `${Math.round(value * 100)}%`,
                minHeight: '3px',
              } as CSSProperties
            }
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          if (recording) stop();
          else void start();
        }}
        disabled={disabled}
        aria-label={recording ? 'Stop recording' : 'Start recording'}
        className={cn(
          'relative mt-6 flex size-20 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:pointer-events-none disabled:opacity-50',
          recording
            ? 'bg-danger-500/20 text-danger-400'
            : 'bg-[linear-gradient(135deg,#7c3aed,#8b5cf6_55%,#22d3ee)] text-white shadow-[0_16px_44px_-12px_rgba(139,92,246,0.95)] hover:brightness-110',
        )}
      >
        {recording ? (
          <>
            <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/20" />
            <Square className="size-6 fill-current" />
          </>
        ) : (
          <Mic className="size-7" />
        )}
      </button>

      <p className="mt-4 text-sm font-medium text-mist-100">
        {recording ? 'Recording…' : 'Record a voice sample'}
      </p>
      <p className="mt-1 font-mono text-lg tabular-nums text-mist-200">
        {formatDuration(elapsed)}
        <span className="text-xs text-mist-500"> / {formatDuration(MAX_SECONDS)}</span>
      </p>

      {recording ? (
        <Button
          variant="danger"
          size="sm"
          className="mt-4"
          onClick={stop}
          leftIcon={<Square className="size-3.5 fill-current" />}
        >
          Stop &amp; use recording
        </Button>
      ) : (
        <p className="mt-4 max-w-xs text-xs leading-relaxed text-mist-500">
          Speak naturally for 5–30 seconds. Your recording is sent to VeriVoice
          for analysis and stored securely on your account.
        </p>
      )}
    </div>
  );
}
