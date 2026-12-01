import { createHash, randomUUID } from 'node:crypto';
import { BACKUP_JSON_TYPE, BACKUP_MAX_BYTES } from './backupUploadLimits';
import type { BackupUploadSession } from '@/lib/backupStorage/contract';
import { getBackupStorage } from '@/lib/backupStorage/storage.server';
import { logError } from '@/lib/logger';

export class BackupInputError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function tooLarge() {
  return new BackupInputError('PAYLOAD_TOO_LARGE', 'Backup exceeds the 10 MiB limit.', 413);
}

function backupUploadKey(userId: string, uploadId: string) {
  // Never use a browser-supplied URL, storage key, or user ID for storage access.
  const owner = createHash('sha256').update(userId).digest('hex');
  return `backup-imports/${owner}/${uploadId}.json`;
}

function requireBackupStorage() {
  const storage = getBackupStorage();
  if (!storage) {
    throw new BackupInputError(
      'BACKUP_STORAGE_UNAVAILABLE',
      'Large backup uploads are not configured. Contact your administrator.',
      503
    );
  }
  return storage;
}

export async function createBackupUpload(userId: string): Promise<BackupUploadSession> {
  const storage = requireBackupStorage();
  const uploadId = randomUUID();
  const instructions = await storage.createUpload(backupUploadKey(userId, uploadId), {
    contentType: BACKUP_JSON_TYPE,
    maximumSizeInBytes: BACKUP_MAX_BYTES,
    expiresAt: Date.now() + 5 * 60 * 1000,
    retentionDays: 1,
  });
  return { uploadId, ...instructions };
}

export async function readBackupJson(stream: ReadableStream<Uint8Array> | null): Promise<unknown> {
  if (stream) {
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    let bytes = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > BACKUP_MAX_BYTES) {
          await reader.cancel().catch(() => {});
          throw tooLarge();
        }
        chunks.push(decoder.decode(value, { stream: true }));
      }
      chunks.push(decoder.decode());
    } finally {
      reader.releaseLock();
    }
    try {
      return JSON.parse(chunks.join('')) as unknown;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  throw new BackupInputError('BAD_REQUEST', 'Invalid backup JSON.', 400);
}

export async function readUploadedBackup(userId: string, uploadId: string): Promise<unknown> {
  if (
    uploadId.length !== 36 ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uploadId)
  ) {
    throw new BackupInputError('BAD_REQUEST', 'Invalid backup upload ID.', 400);
  }
  const storage = requireBackupStorage();

  try {
    const result = await storage.open(backupUploadKey(userId, uploadId));
    if (!result) {
      throw new BackupInputError('NOT_FOUND', 'Backup upload not found. Upload the file again.', 404);
    }
    try {
      if (result.size !== undefined && result.size > BACKUP_MAX_BYTES) {
        await result.stream.cancel().catch(() => {});
        throw tooLarge();
      }
      return await readBackupJson(result.stream);
    } finally {
      try {
        await result.remove();
      } catch {
        // Storage retention handles uploads whose immediate cleanup fails.
        logError('[Backup Import] Could not delete temporary upload.');
      }
    }
  } catch (error) {
    if (error instanceof BackupInputError) throw error;
    logError('[Backup Import] Could not read temporary upload.');
    throw new BackupInputError('BACKUP_STORAGE_UNAVAILABLE', 'Could not read the backup upload. Try again.', 503);
  }
}
