import { z } from 'zod';

// Discriminate by browser upload protocol, not by storage provider. Several
// providers can share the same protocol (for example, a presigned HTTP PUT).
const BackupUploadInstructionsSchema = z.discriminatedUnion('transport', [
  z.object({
    transport: z.literal('vercel-blob'),
    pathname: z.string().min(1),
    clientToken: z.string().min(1),
  }),
]);

export const BackupUploadSessionSchema = BackupUploadInstructionsSchema.and(
  z.object({ uploadId: z.string().uuid() })
);

export type BackupUploadInstructions = z.infer<typeof BackupUploadInstructionsSchema>;
export type BackupUploadSession = z.infer<typeof BackupUploadSessionSchema>;
