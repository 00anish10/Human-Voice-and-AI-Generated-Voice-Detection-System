import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

export const uploadsDir = path.resolve(process.cwd(), env.UPLOAD_DIR);

export interface AudioType {
  mimeType: string;
  extension: string;
}

export interface IncomingFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  size: number;
}

export interface MultipartResult {
  file: IncomingFile;
  fields: Record<string, string>;
}

export async function ensureUploadsDir(): Promise<void> {
  await mkdir(uploadsDir, { recursive: true });
}

export function resolveAudioPath(storedName: string): string {
  const resolved = path.resolve(uploadsDir, storedName);
  if (resolved !== uploadsDir && !resolved.startsWith(uploadsDir + path.sep)) {
    throw new AppError('Invalid audio path.', 400, 'BadRequest');
  }
  return resolved;
}

/**
 * Detects common audio container/codec signatures from the file's leading
 * bytes. Returns null when the payload is not a recognised audio format, so
 * callers can reject spoofed uploads that lie about their MIME type.
 */
export function detectAudioType(buffer: Buffer): AudioType | null {
  if (buffer.length < 12) return null;

  const ascii = (offset: number, length: number): string =>
    buffer.subarray(offset, offset + length).toString('latin1');

  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') {
    return { mimeType: 'audio/wav', extension: '.wav' };
  }
  if (ascii(0, 4) === 'OggS') {
    return { mimeType: 'audio/ogg', extension: '.ogg' };
  }
  if (ascii(0, 4) === 'fLaC') {
    return { mimeType: 'audio/flac', extension: '.flac' };
  }
  if (ascii(4, 4) === 'ftyp') {
    return { mimeType: 'audio/mp4', extension: '.m4a' };
  }
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return { mimeType: 'audio/webm', extension: '.webm' };
  }
  if (ascii(0, 3) === 'ID3') {
    return { mimeType: 'audio/mpeg', extension: '.mp3' };
  }
  // MPEG audio / ADTS AAC frame sync (11 set bits).
  if (buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0) {
    return { mimeType: 'audio/mpeg', extension: '.mp3' };
  }

  return null;
}

export function contentDisposition(fileName: string): string {
  const fallback = fileName
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  return `inline; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(
    fileName,
  )}`;
}

export async function readMultipart(
  request: FastifyRequest,
): Promise<MultipartResult> {
  const fields: Record<string, string> = {};
  let file: IncomingFile | null = null;

  for await (const part of request.parts()) {
    if (part.type === 'file') {
      if (part.fieldname !== 'file' || file) {
        part.file.resume();
        continue;
      }

      const chunks: Buffer[] = [];
      for await (const chunk of part.file) {
        chunks.push(chunk as Buffer);
      }

      if (part.file.truncated) {
        throw new AppError(
          `File exceeds the ${env.MAX_UPLOAD_SIZE_MB}MB limit.`,
          413,
          'PayloadTooLarge',
        );
      }

      const buffer = Buffer.concat(chunks);
      file = {
        buffer,
        fileName: part.filename || 'audio',
        mimeType: part.mimetype || 'application/octet-stream',
        size: buffer.length,
      };
      continue;
    }

    fields[part.fieldname] =
      typeof part.value === 'string' ? part.value : String(part.value);
  }

  if (!file || file.size === 0) {
    throw new AppError('An audio file is required.', 400, 'BadRequest');
  }

  return { file, fields };
}
