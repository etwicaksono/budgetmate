import {
  CHUNK_SIZE,
  ENTITY_KEYS,
  calculateProgress,
  chunkArray,
  createImportCounters,
  tallyImportCounters,
} from '../backupImportProgress';

describe('chunkArray', () => {
  it('returns no chunks for an empty array', () => {
    expect(chunkArray([], 3)).toEqual([]);
  });

  it('returns whole chunks when the length is a multiple of the size', () => {
    expect(chunkArray([1, 2, 3, 4, 5, 6], 3)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
  });

  it('returns a trailing partial chunk when there is a remainder', () => {
    expect(chunkArray(['a', 'b', 'c', 'd', 'e'], 2)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e'],
    ]);
  });

  it('exposes the chunk size the import route batches by', () => {
    expect(CHUNK_SIZE).toBe(50);
  });
});

describe('calculateProgress', () => {
  // 'accounts' is weighted 5–20 in PROGRESS_RANGES
  it('returns the end of the range when there is nothing to process', () => {
    expect(calculateProgress('accounts', 0, 0)).toBe(20);
  });

  it('returns the start of the range before the first chunk is done', () => {
    expect(calculateProgress('accounts', 0, 10)).toBe(5);
  });

  it('returns the end of the range when every record is done', () => {
    expect(calculateProgress('accounts', 10, 10)).toBe(20);
  });

  it('clamps to the end of the range when the index overshoots the total', () => {
    expect(calculateProgress('accounts', 40, 10)).toBe(20);
  });

  it('rounds the interpolated value to the nearest integer', () => {
    // 5 + (1 / 10) * 15 = 6.5 → 7
    expect(calculateProgress('accounts', 1, 10)).toBe(7);
    // 5 + (1 / 3) * 15 = 10
    expect(calculateProgress('accounts', 1, 3)).toBe(10);
  });
});

describe('createImportCounters', () => {
  it('starts every entity at zero created/updated/skipped', () => {
    const counters = createImportCounters();

    expect(Object.keys(counters).sort()).toEqual([...ENTITY_KEYS].sort());
    for (const key of ENTITY_KEYS) {
      expect(counters[key]).toEqual({ created: 0, updated: 0, skipped: 0 });
    }
  });
});

describe('tallyImportCounters', () => {
  it('maps a per-entity counter into a per-entity number using the picker', () => {
    const counters = createImportCounters();
    counters.accounts.created = 2;
    counters.accounts.updated = 1;
    counters.transactions.skipped = 3;

    expect(tallyImportCounters(counters, (c) => c.created + c.updated)).toEqual({
      accounts: 3,
      categories: 0,
      categoryBudgets: 0,
      debts: 0,
      transactions: 0,
      transfers: 0,
      labels: 0,
      transactionLabels: 0,
      debtLabels: 0,
      savedFilters: 0,
    });
    expect(tallyImportCounters(counters, (c) => c.updated)).toMatchObject({
      accounts: 1,
      transactions: 0,
    });
    expect(tallyImportCounters(counters, (c) => c.skipped)).toMatchObject({
      accounts: 0,
      transactions: 3,
    });
  });

  it('emits the keys in ENTITY_KEYS order (shape of the final SSE event)', () => {
    expect(Object.keys(tallyImportCounters(createImportCounters(), (c) => c.created))).toEqual([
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
    ]);
  });
});
