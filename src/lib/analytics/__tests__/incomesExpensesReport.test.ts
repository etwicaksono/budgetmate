/**
 * Pure helpers extracted from IncomesExpensesReport. These pin the ORIGINAL
 * behaviour — including its quirks (absAmount* sorts by name, desktop percent
 * on a signed denominator vs mobile on |previous|, mobile "+100%", custom
 * period fallback end time without milliseconds, parent-only search matching).
 * The decomposition must not change them.
 */
import type { CategoryReport, IncomeExpenseReport } from '@/services/analyticsService';
import {
  DECIMAL_DIGITS,
  ROUNDING_TOLERANCE,
  amountPrefix,
  averageOf,
  buildSelectedCategory,
  collectCategoryIds,
  collectExpandableCategoryIds,
  desktopAmountClassName,
  filterCategoriesBySearch,
  formatPercentageDiff,
  getDisplayName,
  getPeriodRange,
  hasExpandableChildren,
  hasVisibleDecimals,
  marginsOf,
  mobileCategoryDiff,
  mobileTotalDiff,
  sortCategories,
} from '../incomesExpensesReport';

type Extra = Partial<Pick<CategoryReport, 'hasSubItems' | 'subItems'>>;
const cat = (id: string, name: string, amounts: number[], extra: Extra = {}): CategoryReport => ({
  id,
  name,
  icon: 'FaWallet',
  color: '#000000',
  amounts,
  ...extra,
});

// Local-time constructions only: the helpers build Date objects in local time.
const local = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) => new Date(y, m, d, h, min, s, ms);

describe('decimal visibility', () => {
  test('uses 2 decimal digits and a 0.005 rounding tolerance', () => {
    expect(DECIMAL_DIGITS).toBe(2);
    expect(ROUNDING_TOLERANCE).toBe(0.5 / 10 ** 2);
  });

  test.each([
    [10, false],
    [10.25, true],
    [-0.125, true],
    [0.0049, false],
    [0.005, true],
  ])('%s has visible decimals: %s', (value, expected) => {
    expect(hasVisibleDecimals(value)).toBe(expected);
  });
});

describe('expandable categories', () => {
  test('a category is expandable only when the flag AND a non-empty subItems list are present', () => {
    expect(hasExpandableChildren(cat('a', 'A', [], { hasSubItems: true, subItems: [cat('b', 'B', [])] }))).toBe(true);
    expect(hasExpandableChildren(cat('a', 'A', [], { hasSubItems: true, subItems: [] }))).toBe(false);
    expect(hasExpandableChildren(cat('a', 'A', [], { subItems: [cat('b', 'B', [])] }))).toBe(false);
    expect(hasExpandableChildren(cat('a', 'A', []))).toBe(false);
  });

  test('collectExpandableCategoryIds only recurses into flagged parents', () => {
    const tree = cat('root', 'Root', [], {
      hasSubItems: true,
      subItems: [
        cat('flagged', 'Flagged', [], { hasSubItems: true, subItems: [cat('child', 'Child', [])] }),
        cat('unflagged', 'Unflagged', [], { subItems: [cat('hidden', 'Hidden', [])] }),
      ],
    });
    const lonely = cat('lonely', 'Lonely', [], { subItems: [cat('x', 'X', [])] });

    const ids = collectExpandableCategoryIds({
      incomeCategories: [tree],
      expenseCategories: [lonely],
    });

    expect([...ids].sort()).toEqual(['flagged', 'root']);
    expect(collectExpandableCategoryIds(null)).toEqual(new Set());
  });

  test('collectCategoryIds returns every descendant regardless of the expandable flag', () => {
    const tree = cat('root', 'Root', [], {
      hasSubItems: true,
      subItems: [
        cat('unflagged', 'Unflagged', [], { subItems: [cat('grandchild', 'Grandchild', [])] }),
        cat('leaf', 'Leaf', []),
      ],
    });

    expect(collectCategoryIds(tree)).toEqual(['root', 'unflagged', 'grandchild', 'leaf']);
    expect(collectCategoryIds(cat('leaf', 'Leaf', []))).toEqual(['leaf']);
  });
});

describe('sortCategories', () => {
  const a = cat('a', 'Zebra', [100]);
  const b = cat('b', 'alpha', [-300]);
  const c = cat('c', 'Beta', [0]);
  const list = [a, b, c];

  test.each(['timeAsc', 'timeDesc'] as const)('%s returns the very same array', (option) => {
    expect(sortCategories(list, option)).toBe(list);
  });

  test('amountAsc / amountDesc compare |amounts[0]| with a missing first amount treated as 0', () => {
    expect(sortCategories(list, 'amountAsc').map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(sortCategories(list, 'amountDesc').map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(sortCategories([cat('none', 'None', []), c], 'amountDesc').map((x) => x.id)).toEqual(['none', 'c']);
  });

  test('absAmountAsc / absAmountDesc actually sort by NAME (preserved quirk)', () => {
    expect(sortCategories(list, 'absAmountAsc').map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(sortCategories(list, 'absAmountDesc').map((x) => x.id)).toEqual(['a', 'c', 'b']);
  });

  test('never mutates the input array', () => {
    const copy = [...list];
    sortCategories(list, 'amountDesc');
    sortCategories(list, 'absAmountAsc');
    expect(list).toEqual(copy);
  });
});

describe('filterCategoriesBySearch', () => {
  const child = cat('child', 'Groceries', []);
  const grandchild = cat('grandchild', 'Market', []);
  const parent = cat('parent', 'Food', [], { hasSubItems: true, subItems: [child] });
  const nested = cat('nested', 'Shopping', [], { hasSubItems: true, subItems: [cat('mid', 'Mid', [], { subItems: [grandchild] })] });
  const list = [parent, nested];

  test('an empty or blank term returns the same array untouched', () => {
    expect(filterCategoriesBySearch(list, '')).toBe(list);
    expect(filterCategoriesBySearch(list, '   ')).toBe(list);
  });

  test('a parent match keeps ALL of its children', () => {
    const result = filterCategoriesBySearch(list, 'FOOD');
    expect(result).toEqual([parent]);
    expect(result[0]).toBe(parent);
  });

  test('an immediate child match clones the parent with only the matching children and hasSubItems true', () => {
    const lonelyParent = cat('p2', 'Transport', [], { subItems: [cat('taxi', 'Taxi', []), cat('bus', 'Bus', [])] });

    const result = filterCategoriesBySearch([lonelyParent], '  TAXI ');

    expect(result).toHaveLength(1);
    expect(result[0]).not.toBe(lonelyParent);
    expect(result[0]).toEqual({ ...lonelyParent, subItems: [expect.objectContaining({ id: 'taxi' })], hasSubItems: true });
  });

  test('does NOT recurse into grandchildren (preserved quirk)', () => {
    expect(filterCategoriesBySearch(list, 'MARKET')).toEqual([]);
  });

  test('does not mutate the input', () => {
    const snapshot = JSON.stringify(list);
    filterCategoriesBySearch(list, 'groceries');
    expect(JSON.stringify(list)).toBe(snapshot);
  });
});

describe('formatPercentageDiff (desktop)', () => {
  test('returns null when hidden or when previous is 0', () => {
    expect(formatPercentageDiff(10, 5, false)).toBeNull();
    expect(formatPercentageDiff(10, 0, true)).toBeNull();
    expect(formatPercentageDiff(10, -0, true)).toBeNull();
  });

  test('divides by the SIGNED previous value and formats +/-(x.x%)', () => {
    expect(formatPercentageDiff(150, 100, true)).toBe('+50.0%');
    expect(formatPercentageDiff(75, 100, true)).toBe('-25.0%');
    expect(formatPercentageDiff(100, 100, true)).toBe('+0.0%');
    // previous negative: (50 - (-100)) / -100 = -150%
    expect(formatPercentageDiff(50, -100, true)).toBe('-150.0%');
    expect(formatPercentageDiff(1 / 3, 1, true)).toBe('-66.7%');
  });
});

describe('averageOf and marginsOf', () => {
  test('average is 0 for undefined/empty and sums (value || 0) / length otherwise', () => {
    expect(averageOf(undefined)).toBe(0);
    expect(averageOf([])).toBe(0);
    expect(averageOf([1, 2, 3, 4])).toBe(2.5);
    expect(averageOf([2, 0, 4])).toBe(2);
  });

  test('margins subtract expenses (missing expense = 0)', () => {
    const report = { totalIncomes: [100, 50], totalExpenses: [40] } as IncomeExpenseReport;
    expect(marginsOf(report)).toEqual([60, 50]);
  });
});

describe('amount prefix and colour', () => {
  test('expense prefix flips sign, income only marks negatives', () => {
    expect(amountPrefix('expense', 10)).toBe('-');
    expect(amountPrefix('expense', 0)).toBe('-');
    expect(amountPrefix('expense', -0)).toBe('-');
    expect(amountPrefix('expense', -10)).toBe('+');
    expect(amountPrefix('income', 10)).toBe('');
    expect(amountPrefix('income', -10)).toBe('-');
    expect(amountPrefix('income', 0)).toBe('');
  });

  test('desktop colour treats negative zero as negative', () => {
    expect(desktopAmountClassName('income', -0)).toBe('text-danger');
    expect(desktopAmountClassName('income', 5)).toBe('');
    expect(desktopAmountClassName('income', -5)).toBe('text-danger');
    expect(desktopAmountClassName('expense', -0)).toBe('text-success');
    expect(desktopAmountClassName('expense', -5)).toBe('text-success');
    expect(desktopAmountClassName('expense', 5)).toBe('');
    expect(desktopAmountClassName('expense', 0)).toBe('');
  });
});

describe('mobile percentage diffs', () => {
  test('category: previous 0 with a non-zero current is +100% success for BOTH types, even when negative', () => {
    for (const type of ['income', 'expense'] as const) {
      expect(mobileCategoryDiff(type, 50, 0)).toEqual({ pct: '+100%', isPositive: true });
      expect(mobileCategoryDiff(type, -50, 0)).toEqual({ pct: '+100%', isPositive: true });
      expect(mobileCategoryDiff(type, 0, 0)).toBeNull();
    }
  });

  test('category: divides by |previous|; income diff >= 0 is success, expense diff < 0 is success', () => {
    expect(mobileCategoryDiff('income', 150, 100)).toEqual({ pct: '+50.0%', isPositive: true });
    expect(mobileCategoryDiff('income', 50, 100)).toEqual({ pct: '-50.0%', isPositive: false });
    expect(mobileCategoryDiff('expense', 150, 100)).toEqual({ pct: '+50.0%', isPositive: false });
    expect(mobileCategoryDiff('expense', 50, 100)).toEqual({ pct: '-50.0%', isPositive: true });
    expect(mobileCategoryDiff('expense', 100, 100)).toEqual({ pct: '+0.0%', isPositive: false });
    // |previous| denominator: current -100 vs previous -50 → -50 / 50
    expect(mobileCategoryDiff('income', -100, -50)).toEqual({ pct: '-100.0%', isPositive: false });
  });

  test('total income: SIGNED previous denominator, diff >= 0 is success', () => {
    expect(mobileTotalDiff('income', 150, 100)).toEqual({ pct: '+50.0%', isPositive: true });
    // (25 - (-50)) / -50 = -150%
    expect(mobileTotalDiff('income', 25, -50)).toEqual({ pct: '-150.0%', isPositive: false });
    expect(mobileTotalDiff('income', -25, -50)).toEqual({ pct: '-50.0%', isPositive: false });
    expect(mobileTotalDiff('income', 10, 0)).toBeNull();
  });

  test('total expense: |previous| denominator, diff <= 0 is success', () => {
    expect(mobileTotalDiff('expense', 50, 100)).toEqual({ pct: '-50.0%', isPositive: true });
    expect(mobileTotalDiff('expense', 100, 100)).toEqual({ pct: '+0.0%', isPositive: true });
    expect(mobileTotalDiff('expense', 150, 100)).toEqual({ pct: '+50.0%', isPositive: false });
    // |previous| denominator: (25 - (-50)) / 50
    expect(mobileTotalDiff('expense', 25, -50)).toEqual({ pct: '+150.0%', isPositive: false });
    expect(mobileTotalDiff('expense', 10, 0)).toBeNull();
  });
});

describe('getPeriodRange', () => {
  const now = local(2026, 2, 15, 10, 30);

  test('month: first of the month periodIndex months back, ends on the last day 23:59:59.999', () => {
    expect(getPeriodRange('month', 0, {}, now)).toEqual({ start: local(2026, 2, 1), end: local(2026, 3, 0, 23, 59, 59, 999) });
    expect(getPeriodRange('month', 1, {}, now)).toEqual({ start: local(2026, 1, 1), end: local(2026, 2, 0, 23, 59, 59, 999) }); // March → February
    expect(getPeriodRange('month', 2, {}, now)).toEqual({ start: local(2026, 0, 1), end: local(2026, 1, 0, 23, 59, 59, 999) });
  });

  test('month: setMonth before setDate(1) lets day 31 overflow into the NEXT month (preserved quirk)', () => {
    // baseDate 31 March; setMonth(3 - 1) → "31 February" → 3 March, then setDate(1) → 1 March
    const range = getPeriodRange('month', 1, { startDate: '2026-03-31T00:00:00' }, now);
    expect(range.start).toEqual(local(2026, 2, 1));
    expect(range.end).toEqual(local(2026, 3, 0, 23, 59, 59, 999));
  });

  test('month: the start date takes precedence over now and rolls over the year', () => {
    expect(getPeriodRange('month', 1, { startDate: '2026-01-15T00:00:00' }, now)).toEqual({
      start: local(2025, 11, 1),
      end: local(2026, 0, 0, 23, 59, 59, 999),
    });
  });

  test('week: Monday-based weeks; Sunday belongs to the week that started the previous Monday', () => {
    // 2026-01-14 is a Wednesday
    expect(getPeriodRange('week', 0, {}, local(2026, 0, 14, 13))).toEqual({ start: local(2026, 0, 12), end: local(2026, 0, 18, 23, 59, 59, 999) });
    expect(getPeriodRange('week', 1, {}, local(2026, 0, 14, 13))).toEqual({ start: local(2026, 0, 5), end: local(2026, 0, 11, 23, 59, 59, 999) });
    // 2026-01-11 is a Sunday
    expect(getPeriodRange('week', 0, {}, local(2026, 0, 11, 23))).toEqual({ start: local(2026, 0, 5), end: local(2026, 0, 11, 23, 59, 59, 999) });
    // start date (Saturday 2026-01-03) → Monday 2025-12-29
    expect(getPeriodRange('week', 0, { startDate: '2026-01-03T08:00:00' }, now)).toEqual({ start: local(2025, 11, 29), end: local(2026, 0, 4, 23, 59, 59, 999) });
  });

  test('year: full calendar years, counting back from the start date year or now', () => {
    expect(getPeriodRange('year', 0, {}, now)).toEqual({ start: local(2026, 0, 1), end: local(2026, 11, 31, 23, 59, 59, 999) });
    expect(getPeriodRange('year', 2, {}, now)).toEqual({ start: local(2024, 0, 1), end: local(2024, 11, 31, 23, 59, 59, 999) });
    expect(getPeriodRange('year', 1, { startDate: '2024-06-01T00:00:00' }, now).start).toEqual(local(2023, 0, 1));
  });

  test('custom: explicit range, ceil(totalDays / columns) with a minimum of 1 day per period', () => {
    const options = { startDate: '2026-01-01T00:00:00', endDate: '2026-01-03T00:00:00', numberOfColumns: 3 };
    expect(getPeriodRange('custom', 0, options, now)).toEqual({ start: local(2026, 0, 1), end: local(2026, 0, 1, 23, 59, 59, 999) });
    expect(getPeriodRange('custom', 2, options, now)).toEqual({ start: local(2025, 11, 30), end: local(2025, 11, 30, 23, 59, 59, 999) });
    // more columns than days → 1 day per period
    expect(getPeriodRange('custom', 1, { ...options, numberOfColumns: 10 }, now)).toEqual({ start: local(2025, 11, 31), end: local(2025, 11, 31, 23, 59, 59, 999) });
  });

  test('custom: a single millisecond past whole days pushes the ceil up (day count is ceil-based)', () => {
    const base = { startDate: '2026-01-01T00:00:00', numberOfColumns: 3 };
    // 2 whole days → ceil(2) + 1 = 3 days → ceil(3 / 3) = 1 day per period
    expect(getPeriodRange('custom', 0, { ...base, endDate: '2026-01-03T00:00:00' }, now).end).toEqual(local(2026, 0, 1, 23, 59, 59, 999));
    // 2 days + 1 ms → ceil(2.0000000116) + 1 = 4 days → ceil(4 / 3) = 2 days per period
    expect(getPeriodRange('custom', 0, { ...base, endDate: '2026-01-03T00:00:00.001' }, now).end).toEqual(local(2026, 0, 2, 23, 59, 59, 999));
  });

  test('custom fallback: month-to-date from now, end at 23:59:59 (no milliseconds), periods shift BACKWARDS', () => {
    const range = getPeriodRange('custom', 1, { numberOfColumns: 2 }, local(2026, 0, 15, 10, 0));
    // Jan 1 → Jan 31 23:59:59 = ceil(30.99988) + 1 = 32 days; 32 / 2 → 16 days per period
    expect(range).toEqual({ start: local(2025, 11, 16), end: local(2025, 11, 31, 23, 59, 59, 999) });
    expect(getPeriodRange('custom', 0, { numberOfColumns: 2 }, local(2026, 0, 15, 10, 0))).toEqual({
      start: local(2026, 0, 1),
      end: local(2026, 0, 16, 23, 59, 59, 999),
    });
  });
});

describe('buildSelectedCategory', () => {
  const category = cat('food', 'Food', [1], { hasSubItems: true, subItems: [cat('groceries', 'Groceries', [1])] });

  test('collects descendant ids, names the period and marks index 0 as current', () => {
    const result = buildSelectedCategory({
      category,
      periodIndex: 0,
      monthNames: ['January 2026', 'December 2025'],
      periodType: 'month',
      startDate: undefined,
      endDate: undefined,
      numberOfColumns: 2,
      now: local(2026, 0, 20),
    });

    expect(result).toEqual({
      id: 'food',
      ids: ['food', 'groceries'],
      name: 'Food',
      monthType: 'current',
      monthName: 'January 2026',
      monthStartDate: local(2026, 0, 1).toISOString(),
      monthEndDate: local(2026, 1, 0, 23, 59, 59, 999).toISOString(),
    });
    expect('accountIds' in result).toBe(false);
  });

  test('a missing period name falls back to an empty string and later indexes are previous', () => {
    const result = buildSelectedCategory({
      category,
      periodIndex: 3,
      monthNames: [],
      periodType: 'month',
      startDate: undefined,
      endDate: undefined,
      numberOfColumns: 2,
      now: local(2026, 0, 20),
      selectedAccounts: [],
      selectedLabelIds: ['label-1'],
      excludedLabelIds: ['label-2'],
    });

    expect(result.monthType).toBe('previous');
    expect(result.monthName).toBe('');
    expect(result).not.toHaveProperty('accountIds');
    expect(result.labelIds).toEqual(['label-1']);
    expect(result.excludedLabelIds).toEqual(['label-2']);
  });
});

describe('getDisplayName', () => {
  test('the current month (long or short, with or without the year) becomes "This Month"', () => {
    const now = local(2026, 0, 20);
    const long = now.toLocaleString('default', { month: 'long' });
    const short = now.toLocaleString('default', { month: 'short' });

    expect(getDisplayName(long, now)).toBe('This Month');
    expect(getDisplayName(short, now)).toBe('This Month');
    expect(getDisplayName(`${long} 2026`, now)).toBe('This Month');
    expect(getDisplayName(`${short} 2026`, now)).toBe('This Month');
    expect(getDisplayName(`${long} 2025`, now)).toBe(`${long} 2025`);
    expect(getDisplayName('December', now)).toBe('December');
  });
});
