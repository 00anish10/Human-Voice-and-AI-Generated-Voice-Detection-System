import { useRef, useState } from 'react';
import { FileAudio, UploadCloud } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useToast } from '../../context/toast-context';
import { Button } from '../ui/Button';

const ACCEPTED_EXTENSIONS = [
  'wav',
  'mp3',
  'm4a',
  'ogg',
  'flac',
  'webm',
  'aac',
  'opus',
];

const MAX_SIZE_MB = 25;

export interface AudioDropzoneProps {
  onFile: (file: File) => void;
  disabled?: boolean;
}

export function AudioDropzone({ onFile, disabled = false }: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { toast } = useToast();

  const validateAndEmit = (file: File | undefined): void => {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isAudio =
      file.type.startsWith('audio/') || ACCEPTED_EXTENSIONS.includes(extension);

    if (!isAudio) {
      toast('Unsupported file type. Choose a WAV, MP3, M4A, OGG or FLAC file.', 'error');
      return;
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      toast(`File is too large. Maximum size is ${MAX_SIZE_MB} MB.`, 'error');
      return;
    }

    if (file.size === 0) {
      toast('That file appears to be empty.', 'error');
      return;
    }

    onFile(file);
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (disabled) return;
        validateAndEmit(event.dataTransfer.files[0]);
      }}
      className={cn(
        'relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition',
        dragging
          ? 'border-brand-400/70 bg-brand-500/10'
          : 'border-white/10 bg-ink-850/40 hover:border-white/20',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <div
        className={cn(
          'flex size-14 items-center justify-center rounded-2xl border border-white/5 bg-white/[0.03] text-brand-300 transition',
          dragging && 'scale-110 border-brand-400/40 text-brand-200',
        )}
      >
        <UploadCloud className="size-6" />
      </div>

      <p className="mt-4 text-sm font-medium text-mist-100">
        {dragging ? 'Drop to upload' : 'Drop an audio file here'}
      </p>
      <p className="mt-1 text-xs text-mist-500">
        WAV, MP3, M4A, OGG, FLAC or WebM · up to {MAX_SIZE_MB} MB
      </p>

      <Button
        variant="secondary"
        size="sm"
        className="mt-4"
        disabled={disabled}
        leftIcon={<FileAudio className="size-4" />}
        onClick={() => inputRef.current?.click()}
      >
        Browse files
      </Button>

      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm,.aac,.opus"
        className="hidden"
        onChange={(event) => {
          validateAndEmit(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
}
