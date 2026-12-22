import type { ContextSnapshot } from '@/lib/ai/types';
import { contextKey, contextLabel } from '../chatContext';

const makeContext = (overrides: Partial<ContextSnapshot> = {}): ContextSnapshot => ({
  activeTab: 'expenses',
  categoryIds: [],
  accountIds: [],
  currencies: [],
  periodLabel: 'Jan 2026',
  periodType: 'month',
  ...overrides,
});

const parseKey = (ctx: ContextSnapshot) => JSON.parse(contextKey(ctx)) as Record<string, unknown>;

describe('contextKey', () => {
  it('omits absent dates and falls back to empty lists for the optional selections', () => {
    const key = parseKey(makeContext());
    expect(key).toEqual({ tab: 'expenses', cats: [], accs: [], curs: [] });
    expect(Object.prototype.hasOwnProperty.call(key, 'start')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(key, 'end')).toBe(false);
  });

  it('keeps the start/end dates when they are present', () => {
    const key = parseKey(makeContext({ startDate: '2026-01-01', endDate: '2026-01-31' }));
    expect(key['start']).toBe('2026-01-01');
    expect(key['end']).toBe('2026-01-31');
  });

  it('does not depend on the order of categories, accounts, or currencies and leaves the input untouched', () => {
    const first = makeContext({
      categoryIds: ['cat_b', 'cat_a'],
      accountIds: ['acc_2', 'acc_1'],
      currencies: ['USD', 'IDR'],
    });
    const second = makeContext({
      categoryIds: ['cat_a', 'cat_b'],
      accountIds: ['acc_1', 'acc_2'],
      currencies: ['IDR', 'USD'],
    });

    expect(contextKey(first)).toBe(contextKey(second));

    expect(first.categoryIds).toEqual(['cat_b', 'cat_a']);
    expect(first.accountIds).toEqual(['acc_2', 'acc_1']);
    expect(first.currencies).toEqual(['USD', 'IDR']);
    expect(second.categoryIds).toEqual(['cat_a', 'cat_b']);
  });

  it('treats nullish selections the same as empty ones', () => {
    const withEmpty = makeContext({ categoryIds: [], accountIds: [], currencies: [] });
    const withNullish = { ...makeContext(), categoryIds: null, accountIds: undefined, currencies: null } as unknown as ContextSnapshot;
    expect(contextKey(withNullish)).toBe(contextKey(withEmpty));
  });

  it('changes when a relevant dimension changes', () => {
    const base = contextKey(makeContext({ categoryIds: ['cat_a'], accountIds: ['acc_1'], currencies: ['IDR'] }));

    expect(contextKey(makeContext({ activeTab: 'income', categoryIds: ['cat_a'], accountIds: ['acc_1'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ startDate: '2026-01-01', categoryIds: ['cat_a'], accountIds: ['acc_1'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ endDate: '2026-01-31', categoryIds: ['cat_a'], accountIds: ['acc_1'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ categoryIds: ['cat_b'], accountIds: ['acc_1'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ categoryIds: ['cat_a', 'cat_c'], accountIds: ['acc_1'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ categoryIds: ['cat_a'], accountIds: ['acc_2'], currencies: ['IDR'] }))).not.toBe(base);
    expect(contextKey(makeContext({ categoryIds: ['cat_a'], accountIds: ['acc_1'], currencies: ['USD'] }))).not.toBe(base);
  });

  it('ignores dimensions that are not part of the key', () => {
    const base = contextKey(makeContext());
    const other = contextKey(makeContext({
      periodLabel: 'Feb 2026',
      periodType: 'year',
      searchTerm: 'rent',
      minAmount: 10,
      maxAmount: 500,
      selectedLabelIds: ['l1'],
      filterId: 'f1',
      filterName: 'Saved',
      numberOfColumns: 3,
    }));
    expect(other).toBe(base);
  });

  it('does not deduplicate ids', () => {
    expect(contextKey(makeContext({ categoryIds: ['cat_a', 'cat_a'] }))).not.toBe(contextKey(makeContext({ categoryIds: ['cat_a'] })));
  });
});

describe('contextLabel', () => {
  it('shows only the period label without categories or accounts', () => {
    expect(contextLabel(makeContext())).toBe('Jan 2026');
    expect(contextLabel(makeContext({ categoryIds: [], accountIds: [] }))).toBe('Jan 2026');
  });

  it('appends the category and account counts separated by a middle dot', () => {
    expect(contextLabel(makeContext({ categoryIds: ['cat_a', 'cat_b'] }))).toBe('Jan 2026 · 2 kategori');
    expect(contextLabel(makeContext({ accountIds: ['acc_a'] }))).toBe('Jan 2026 · 1 akun');
    expect(contextLabel(makeContext({ categoryIds: ['cat_a', 'cat_b', 'cat_c'], accountIds: ['acc_a', 'acc_b'] }))).toBe('Jan 2026 · 3 kategori · 2 akun');
  });

  it('ignores currencies', () => {
    expect(contextLabel(makeContext({ currencies: ['IDR', 'USD'] }))).toBe('Jan 2026');
  });
});
