import { put } from '@vercel/blob/client';
import { BACKUP_JSON_TYPE } from '@/lib/api/backupUploadLimits';
import type { BackupUploadInstructions } from './contract';

export async function uploadToVercelBlob(
  upload: Extract<BackupUploadInstructions, { transport: 'vercel-blob' }>,
  file: Blob,
  onProgress?: (percentage: number) => void
): Promise<void> {
  await put(upload.pathname, file, {
    access: 'private',
    token: upload.clientToken,
    contentType: BACKUP_JSON_TYPE,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
  });
}
