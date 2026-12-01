import { z } from 'zod';
import { registry } from '../registry';
import { BackupDataSchema } from '@/lib/validation/backupSchemas';
import { BackupUploadSessionSchema } from '@/lib/backupStorage/contract';

const ExportBackupSchema = registry.register('BackupData', BackupDataSchema);

// GET /api/v1/backup/export
registry.registerPath({
  method: 'get',
  path: '/api/v1/backup/export',
  description: 'Export all user data as a consolidated JSON backup file (Content-Disposition: attachment)',
  summary: 'Export Data',
  tags: ['Backup'],
  responses: {
    200: {
      description: 'Backup JSON file download. Returns the raw backup payload, not a { success, data } wrapper.',
      content: { 'application/json': { schema: ExportBackupSchema } }
    }
  }
});

// POST /api/v1/backup/import
registry.registerPath({
  method: 'post',
  path: '/api/v1/backup/import',
  description: 'Import a JSON backup submitted in the request body or staged in private storage. When uploadId is provided, omit the body.',
  summary: 'Import Data',
  tags: ['Backup'],
  request: {
    query: z.object({
      mode: z.enum(['replace', 'merge']).optional(),
      uploadId: z.string().uuid().optional(),
    }),
    body: {
      required: false,
      content: { 'application/json': { schema: ExportBackupSchema } }
    }
  },
  responses: {
    200: {
      description: 'Import progress and result, delivered as server-sent events.',
      content: { 'text/event-stream': { schema: z.string() } }
    },
    400: { description: 'Invalid backup, import mode, or upload ID' },
    404: { description: 'Backup upload not found' },
    413: { description: 'Backup exceeds the size limit' },
    503: { description: 'Backup storage unavailable' },
  }
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/backup/import/upload',
  summary: 'Start a Direct Backup Upload',
  description: 'Issue authenticated, short-lived instructions to upload a JSON backup directly into private storage.',
  tags: ['Backup'],
  responses: {
    200: {
      description: 'Upload instructions scoped to a single temporary backup',
      content: {
        'application/json': {
          schema: BackupUploadSessionSchema
        }
      }
    },
    401: { description: 'Authentication required' },
    503: { description: 'Backup storage unavailable' },
  }
});
