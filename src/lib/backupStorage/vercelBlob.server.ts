import { del, get } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import type { BackupStorage } from './storage.server';

export function createVercelBlobStorage(token: string): BackupStorage {
  return {
    async createUpload(pathname, policy) {
      const clientToken = await generateClientTokenFromReadWriteToken({
        token,
        pathname,
        allowedContentTypes: [policy.contentType],
        maximumSizeInBytes: policy.maximumSizeInBytes,
        validUntil: policy.expiresAt,
        addRandomSuffix: false,
        allowOverwrite: false,
        ttlDays: policy.retentionDays,
      });
      return { transport: 'vercel-blob', pathname, clientToken };
    },

    async open(pathname) {
      const result = await get(pathname, { access: 'private', token, useCache: false });
      if (!result || result.statusCode !== 200) return null;
      return {
        stream: result.stream,
        size: result.blob.size,
        remove: () => del(pathname, { token }),
      };
    },
  };
}
