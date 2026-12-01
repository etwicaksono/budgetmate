import { BackupUploadSessionSchema } from './contract';
import type { BackupUploadInstructions } from './contract';

async function uploadBackup(
  instructions: BackupUploadInstructions,
  file: Blob,
  onProgress?: (percentage: number) => void
): Promise<void> {
  switch (instructions.transport) {
    case 'vercel-blob': {
      const { uploadToVercelBlob } = await import('./vercelBlob.client');
      return uploadToVercelBlob(instructions, file, onProgress);
    }
  }
}

export async function uploadStagedBackup(
  session: unknown,
  file: Blob,
  onProgress?: (percentage: number) => void
): Promise<string> {
  const parsed = BackupUploadSessionSchema.safeParse(session);
  if (!parsed.success) {
    throw new Error('Invalid or unsupported backup upload instructions.');
  }

  const { uploadId, ...instructions } = parsed.data;
  await uploadBackup(instructions, file, onProgress);
  return uploadId;
}
