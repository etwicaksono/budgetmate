/**
 * Chunking, progress and per-entity counter helpers for the backup import route.
 *
 * Pure helpers extracted verbatim from `app/api/v1/backup/import/route.ts` so the
 * batching/progress maths and the shape of the final SSE result can be unit
 * tested without a database or a stream.
 */

// Chunk size for batch processing
export const CHUNK_SIZE = 50;

// Split array into chunks
export function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Progress weight ranges per step
export const PROGRESS_RANGES = {
  cleared: { start: 0, end: 5 },
  accounts: { start: 5, end: 20 },
  categories: { start: 20, end: 30 },
  categoryBudgets: { start: 30, end: 35 },
  debts: { start: 35, end: 45 },
  labels: { start: 45, end: 55 },
  transfers: { start: 55, end: 65 },
  transactions: { start: 65, end: 88 },
  transactionLabels: { start: 88, end: 96 },
  debtLabels: { start: 96, end: 98 },
  savedFilters: { start: 98, end: 100 },
} as const;

export function calculateProgress(
  step: keyof typeof PROGRESS_RANGES,
  currentIndex: number,
  totalCount: number
): number {
  const { start, end } = PROGRESS_RANGES[step];
  if (totalCount === 0) return end;
  return Math.min(end, Math.round(start + (currentIndex / totalCount) * (end - start)));
}

export const ENTITY_KEYS = [
  'accounts',
  'categories',
  'categoryBudgets',
  'debts',
  'transactions',
  'transfers',
  'labels',
  'transactionLabels',
  'debtLabels',
  'savedFilters',
] as const;

export type EntityKey = (typeof ENTITY_KEYS)[number];

export interface Counter {
  created: number;
  updated: number;
  skipped: number;
}

/** Per-entity outcome counters, shared by reference across every import chunk. */
export function createImportCounters(): Record<EntityKey, Counter> {
  return ENTITY_KEYS.reduce((acc, key) => {
    acc[key] = { created: 0, updated: 0, skipped: 0 };
    return acc;
  }, {} as Record<EntityKey, Counter>);
}

export function tallyImportCounters(
  counters: Record<EntityKey, Counter>,
  pick: (counter: Counter) => number
): Record<EntityKey, number> {
  return ENTITY_KEYS.reduce((acc, key) => {
    acc[key] = pick(counters[key]);
    return acc;
  }, {} as Record<EntityKey, number>);
}
