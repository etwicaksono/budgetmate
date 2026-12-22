/**
 * Backup Import API Endpoint
 *
 * POST /api/v1/backup/import?mode=replace|merge[&uploadId=...]
 *
 * Imports and restores user data from backup JSON file.
 * Uses SSE (Server-Sent Events) to stream progress updates.
 * Requires authentication.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireAuth } from '@/lib/auth/middleware';
import { commonErrors, errorResponse } from '@/lib/api/response';
import { BackupDataSchema, isVersionCompatible } from '@/lib/validation/backupSchemas';
import { dedupePairs, resolveImportId } from '@/lib/api/backupImport';
import { buildRecordCounts, computeChecksum } from '@/lib/api/backupImportChecksum';
import {
  CHUNK_SIZE,
  calculateProgress,
  chunkArray,
  createImportCounters,
  tallyImportCounters,
} from '@/lib/api/backupImportProgress';
import {
  clearUserData,
  importAccountsChunk,
  importCategoriesChunk,
  importCategoryBudgetsChunk,
  importDebtLabelsChunk,
  importDebtsChunk,
  importLabelsChunk,
  importSavedFiltersChunk,
  importTransactionLabelsChunk,
  importTransactionsChunk,
  importTransfersChunk,
} from '@/lib/api/backupImportSteps';
import type { ImportContext } from '@/lib/api/backupImportSteps';
import { BackupInputError, readBackupJson, readUploadedBackup } from '@/lib/api/backupUpload';
import { createId } from '@paralleldrive/cuid2';
import { logError } from '@/lib/logger';

// Allow up to 5 minutes for large imports
export const maxDuration = 300;

/** Binds the shared resolver to this route's ID factory. */
const resolveId = (backupId: string, owners: Map<string, string>, userId: string) =>
  resolveImportId(backupId, owners, userId, createId);

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const authResult = await requireAuth(request);

    if ('error' in authResult) {
      return authResult.error;
    }

    const userId = authResult.user.user_id;

    // Get import mode from query params
    const mode = request.nextUrl.searchParams.get('mode') || 'replace';

    if (mode !== 'replace' && mode !== 'merge') {
      return commonErrors.badRequest('Invalid import mode. Use "replace" or "merge"');
    }

    // Small backups arrive in the request. Larger ones were uploaded directly to Blob.
    const uploadId = request.nextUrl.searchParams.get('uploadId');
    const body = uploadId === null
      ? await readBackupJson(request.body)
      : await readUploadedBackup(userId, uploadId);
    const validationResult = BackupDataSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid backup file format',
          details: validationResult.error.errors,
        },
        { status: 400 }
      );
    }

    const backupData = validationResult.data;

    // Check version compatibility
    if (!isVersionCompatible(backupData.exportVersion)) {
      return commonErrors.badRequest(
        `Backup version ${backupData.exportVersion} is not compatible with current version`
      );
    }

    // Verify checksum if present
    // IMPORTANT: Compute checksum on body.data (raw parsed JSON) NOT backupData.data (Zod-parsed).
    // Zod's safeParse reorders object keys to match schema definition order and fills in
    // defaults for fields absent from older backups (e.g. debtLabels), both of which change
    // the JSON.stringify output and would cause checksum mismatches.
    if (backupData.metadata.checksum) {
      const expectedChecksum = backupData.metadata.checksum;
      const rawDataString = JSON.stringify((body as { data: unknown }).data);
      const computedChecksum = computeChecksum(rawDataString);

      if (computedChecksum !== expectedChecksum) {
        const metadataCounts = backupData.metadata.recordCounts;
        const recordCounts = buildRecordCounts(backupData);

        logError('[Backup Import] Checksum mismatch:', {
          expected: expectedChecksum,
          computed: computedChecksum,
          dataStringLength: rawDataString.length,
          recordCounts,
          metadataCounts,
          exportVersion: backupData.exportVersion,
          exportDate: backupData.exportDate,
        });

        const countsMatch = JSON.stringify(recordCounts) === JSON.stringify(metadataCounts);
        if (!countsMatch) {
          logError('[Backup Import] Record count mismatch:', {
            actual: recordCounts,
            metadata: metadataCounts,
          });
        }

        return commonErrors.badRequest(
          `Backup file checksum mismatch — data may be corrupted. ` +
          `Expected: ${expectedChecksum}, Computed: ${computedChecksum}. ` +
          `Data size: ${rawDataString.length} chars, Records: ${JSON.stringify(recordCounts)}.`
        );
      }
    } else {
      console.warn('[Backup Import] No checksum in backup file, skipping verification');
    }

    // Fetch the authenticated user's email for ownership validation
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    if (!userRecord) {
      return commonErrors.notFound('User not found');
    }

    // Validate backup ownership for merge mode
    const isOwner = backupData.user.email === userRecord.email;

    if (!isOwner && mode === 'merge') {
      return commonErrors.forbidden(
        'Merge mode can only be used with your own backup file. Use replace mode to restore data from another account.'
      );
    }

    // --- SSE streaming import ---

    const encoder = new TextEncoder();

    // ID mapping tables (maintained across chunks)
    const accountIdMap = new Map<string, string>();
    const categoryIdMap = new Map<string, string>();
    const debtIdMap = new Map<string, string>();
    const labelIdMap = new Map<string, string>();
    const transferIdMap = new Map<string, string>();
    const transactionIdMap = new Map<string, string>();

    // Shared by reference across every import chunk
    const ctx: ImportContext = {
      userId,
      accountIdMap,
      categoryIdMap,
      debtIdMap,
      labelIdMap,
      transferIdMap,
      transactionIdMap,
      counters: createImportCounters(),
      resolveId,
    };
    const { counters } = ctx;

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (data: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        // Heartbeat every 5 seconds to keep connection alive
        const heartbeat = setInterval(() => {
          controller.enqueue(encoder.encode(`: keepalive\n\n`));
        }, 5000);

        try {
          // Step 1: Replace mode — delete existing data
          if (mode === 'replace') {
            await prisma.$transaction((tx) => clearUserData(tx, userId));
            sendEvent({ progress: 5, step: 'cleared', message: 'Existing data cleared' });
          }

          // Step 2: Import Accounts
          const accountChunks = chunkArray(backupData.data.accounts, CHUNK_SIZE);
          for (const [i, chunk] of accountChunks.entries()) {
            await prisma.$transaction((tx) => importAccountsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('accounts', (i + 1) * CHUNK_SIZE, backupData.data.accounts.length),
              step: 'accounts',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.accounts.length),
              total: backupData.data.accounts.length,
            });
          }

          // Step 3: Import Categories (root first, then children so parents resolve)
          const rootCategories = backupData.data.categories.filter((c) => !c.parent_id);
          const childCategories = backupData.data.categories.filter((c) => c.parent_id);
          const totalCategories = backupData.data.categories.length;

          const rootChunks = chunkArray(rootCategories, CHUNK_SIZE);
          for (const [i, chunk] of rootChunks.entries()) {
            await prisma.$transaction((tx) => importCategoriesChunk(tx, chunk, false, ctx));
            sendEvent({
              progress: calculateProgress('categories', (i + 1) * CHUNK_SIZE, totalCategories),
              step: 'categories',
              done: Math.min((i + 1) * CHUNK_SIZE, totalCategories),
              total: totalCategories,
            });
          }

          const childChunks = chunkArray(childCategories, CHUNK_SIZE);
          for (const [i, chunk] of childChunks.entries()) {
            await prisma.$transaction((tx) => importCategoriesChunk(tx, chunk, true, ctx));
            const done = Math.min(rootCategories.length + (i + 1) * CHUNK_SIZE, totalCategories);
            sendEvent({
              progress: calculateProgress('categories', done, totalCategories),
              step: 'categories',
              done,
              total: totalCategories,
            });
          }

          // Step 4: Import Category Budgets
          // CategoryBudget.category_id is UNIQUE (one budget per category), so the
          // category is the merge key — matching on the budget's own id let a second
          // import insert a duplicate or trip the unique constraint.
          const categoryBudgetChunks = chunkArray(backupData.data.categoryBudgets, CHUNK_SIZE);
          for (const [i, chunk] of categoryBudgetChunks.entries()) {
            await prisma.$transaction((tx) => importCategoryBudgetsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('categoryBudgets', (i + 1) * CHUNK_SIZE, backupData.data.categoryBudgets.length),
              step: 'categoryBudgets',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.categoryBudgets.length),
              total: backupData.data.categoryBudgets.length,
            });
          }

          // Step 5: Import Debts
          const debtChunks = chunkArray(backupData.data.debts, CHUNK_SIZE);
          for (const [i, chunk] of debtChunks.entries()) {
            await prisma.$transaction((tx) => importDebtsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('debts', (i + 1) * CHUNK_SIZE, backupData.data.debts.length),
              step: 'debts',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.debts.length),
              total: backupData.data.debts.length,
            });
          }

          // Step 6: Import Labels
          const labelChunks = chunkArray(backupData.data.labels, CHUNK_SIZE);
          for (const [i, chunk] of labelChunks.entries()) {
            await prisma.$transaction((tx) => importLabelsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('labels', (i + 1) * CHUNK_SIZE, backupData.data.labels.length),
              step: 'labels',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.labels.length),
              total: backupData.data.labels.length,
            });
          }

          // Step 7: Import Transfers
          const transferChunks = chunkArray(backupData.data.transfers, CHUNK_SIZE);
          for (const [i, chunk] of transferChunks.entries()) {
            await prisma.$transaction((tx) => importTransfersChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('transfers', (i + 1) * CHUNK_SIZE, backupData.data.transfers.length),
              step: 'transfers',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.transfers.length),
              total: backupData.data.transfers.length,
            });
          }

          // Step 8: Import Transactions
          const transactionChunks = chunkArray(backupData.data.transactions, CHUNK_SIZE);
          for (const [i, chunk] of transactionChunks.entries()) {
            await prisma.$transaction((tx) => importTransactionsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('transactions', (i + 1) * CHUNK_SIZE, backupData.data.transactions.length),
              step: 'transactions',
              done: Math.min((i + 1) * CHUNK_SIZE, backupData.data.transactions.length),
              total: backupData.data.transactions.length,
            });
          }

          // Step 9: Import Transaction-Label relations
          // Junction rows carry a UNIQUE(transaction_id, label_id); duplicate pairs
          // inside the file would otherwise abort the whole chunk on insert.
          const JUNCTION_CHUNK_SIZE = CHUNK_SIZE * 2;
          const uniqueTransactionLabels = dedupePairs(
            backupData.data.transactionLabels,
            (tl) => `${tl.transaction_id}|${tl.label_id}`
          );
          const totalTransactionLabels = backupData.data.transactionLabels.length;
          counters.transactionLabels.skipped +=
            totalTransactionLabels - uniqueTransactionLabels.length;

          const tlChunks = chunkArray(uniqueTransactionLabels, JUNCTION_CHUNK_SIZE);
          for (const [i, chunk] of tlChunks.entries()) {
            await prisma.$transaction((tx) => importTransactionLabelsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('transactionLabels', (i + 1) * JUNCTION_CHUNK_SIZE, uniqueTransactionLabels.length),
              step: 'transactionLabels',
              done: Math.min((i + 1) * JUNCTION_CHUNK_SIZE, uniqueTransactionLabels.length),
              total: uniqueTransactionLabels.length,
            });
          }

          // Step 10: Import Debt-Label relations (absent from exportVersion 1.0.x files)
          const uniqueDebtLabels = dedupePairs(
            backupData.data.debtLabels,
            (dl) => `${dl.debt_id}|${dl.label_id}`
          );
          counters.debtLabels.skipped +=
            backupData.data.debtLabels.length - uniqueDebtLabels.length;

          const dlChunks = chunkArray(uniqueDebtLabels, JUNCTION_CHUNK_SIZE);
          for (const [i, chunk] of dlChunks.entries()) {
            await prisma.$transaction((tx) => importDebtLabelsChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress('debtLabels', (i + 1) * JUNCTION_CHUNK_SIZE, uniqueDebtLabels.length),
              step: 'debtLabels',
              done: Math.min((i + 1) * JUNCTION_CHUNK_SIZE, uniqueDebtLabels.length),
              total: uniqueDebtLabels.length,
            });
          }

          // Step 11: Import Saved Filters (absent from exportVersion < 1.2.0 files)
          // SavedFilter has no hard FK to the entities it references — its `filters`
          // JSON stores their IDs denormalized — so references are remapped through
          // the category/account/label maps instead of being skipped when unresolved.
          const savedFilterChunks = chunkArray(backupData.data.savedFilters, CHUNK_SIZE);
          for (const [i, chunk] of savedFilterChunks.entries()) {
            await prisma.$transaction((tx) => importSavedFiltersChunk(tx, chunk, ctx));
            sendEvent({
              progress: calculateProgress(
                'savedFilters',
                (i + 1) * CHUNK_SIZE,
                backupData.data.savedFilters.length
              ),
              step: 'savedFilters',
              done: Math.min(
                (i + 1) * CHUNK_SIZE,
                backupData.data.savedFilters.length
              ),
              total: backupData.data.savedFilters.length,
            });
          }

          // Final event
          sendEvent({
            progress: 100,
            done: true,
            result: tallyImportCounters(counters, (c) => c.created + c.updated),
            updated: tallyImportCounters(counters, (c) => c.updated),
            skipped: tallyImportCounters(counters, (c) => c.skipped),
            ...(mode === 'replace' && !isOwner
              ? { warning: 'Restored data from a different account' }
              : {}),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Import failed';
          logError('[Backup Import] SSE stream error:', {
            message,
            stack: error instanceof Error ? error.stack : undefined,
            mode,
            step: 'unknown',
          });
          sendEvent({
            error: true,
            message,
            ...(mode === 'replace'
              ? { warning: 'Replace mode already deleted your existing data. Please retry the import with the same backup file.' }
              : {}),
          });
        } finally {
          clearInterval(heartbeat);
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    if (error instanceof BackupInputError) {
      return errorResponse(error.code, error.message, error.status);
    }
    logError('Import error:', error);

    if (error instanceof Error) {
      return commonErrors.serverError(`Failed to import data: ${error.message}`);
    }

    return commonErrors.serverError('Failed to import data');
  }
}
