import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/middleware';
import { errorResponse } from '@/lib/api/response';
import { BackupInputError, createBackupUpload } from '@/lib/api/backupUpload';
import { logError } from '@/lib/logger';

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if ('error' in auth) return auth.error;

  try {
    const session = await createBackupUpload(auth.user.user_id);
    return NextResponse.json(session, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof BackupInputError) {
      return errorResponse(error.code, error.message, error.status);
    }
    logError('[Backup Import] Could not create an upload session.');
    return errorResponse('BACKUP_STORAGE_UNAVAILABLE', 'Could not start the backup upload. Try again.', 503);
  }
}
