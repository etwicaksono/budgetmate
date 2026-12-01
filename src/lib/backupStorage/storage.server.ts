import type { BackupUploadInstructions } from './contract';
import { createVercelBlobStorage } from './vercelBlob.server';

interface BackupUploadPolicy {
  contentType: string;
  maximumSizeInBytes: number;
  expiresAt: number;
  retentionDays: number;
}

interface StoredBackup {
  stream: ReadableStream<Uint8Array>;
  size?: number;
  remove(): Promise<void>;
}

export interface BackupStorage {
  createUpload(key: string, policy: BackupUploadPolicy): Promise<BackupUploadInstructions>;
  /** Open a private object by the server-derived key, without serving a stale copy. */
  open(key: string): Promise<StoredBackup | null>;
}

export function getBackupStorage(): BackupStorage | null {
  const provider = process.env['BACKUP_STORAGE_PROVIDER'] ?? 'vercel-blob';
  switch (provider) {
    case 'vercel-blob': {
      const token = process.env['BLOB_READ_WRITE_TOKEN'];
      return token ? createVercelBlobStorage(token) : null;
    }
    default:
      return null;
  }
}
