import type { Category } from '@/services/categoryService';
import type { CategoryBudget } from '@/services/budgetService';
import {
  buildBudgetListItems,
  buildCombinedBudgetData,
  collectCategoryIds,
  createBudgetItemComparator,
  summarizeBudgetTotals,
} from '../budgetCalculations';
import { buildBudgetQueryFilters } from '../budgetQueryParams';

const makeCategory = (overrides: Partial<Category> & { id: string; name: string }): Category =>
  ({
    type: 'expense',
    analytic_flag: 'expense',
    nature: 'NEED',
    icon: 'FaGift',
    color: '#000000',
    is_active: true,
    parent_id: null,
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }) as unknown as Category;

const makeBudget = (
  fields: Partial<CategoryBudget> & { id: string; category_id: string }
): CategoryBudget =>
  ({
    basic_monthly_amount: 0,
    extend_monthly_amount: 0,
    basic_annual_amount: 0,
    extend_annual_amount: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...fields,
  }) as unknown as CategoryBudget;

const pickItem = (
  list: ReturnType<typeof buildBudgetListItems>,
  id: string
) => {
  const found = list.find((item) => item.category.id === id);
  if (!found) throw new Error(`item ${id} not rendered`);
  return found;
};

const first = <T,>(list: T[]): T => {
  const [head] = list;
  if (head === undefined) throw new Error('expected at least one item');
  return head;
};

describe('buildCombinedBudgetData', () => {
  it('falls back to zeros and a null budget when a category has no budget row', () => {
    const item = first(buildCombinedBudgetData([makeCategory({ id: 'cat_1', name: 'Food' })], [], 6));
    expect(item).toEqual({
      category: expect.objectContaining({ id: 'cat_1' }),
      budget: null,
      basicMonthly: 0,
      extendMonthly: 0,
      basicAnnual: 0,
      extendAnnual: 0,
      spentMonthly: 0,
      spentAnnual: 0,
      hasMonthly: false,
      hasAnnual: false,
      projectedAnnual: 0,
    });
  });

  it('coerces string amounts to numbers and derives the has* flags from positive limits', () => {
    const item = first(buildCombinedBudgetData(
      [makeCategory({ id: 'cat_1', name: 'Food' })],
      [
        makeBudget({
          id: 'bud_1',
          category_id: 'cat_1',
          basic_monthly_amount: '100',
          extend_monthly_amount: '50',
          basic_annual_amount: '1200',
          extend_annual_amount: 0,
          spent_monthly: 30,
          spent_annual: 90,
        }),
      ],
      3
    ));
    expect(item.budget?.id).toBe('bud_1');
    expect(item.basicMonthly).toBe(100);
    expect(item.extendMonthly).toBe(50);
    expect(item.hasMonthly).toBe(true);
    expect(item.hasAnnual).toBe(true);
    // 90 spent through month 3 → 30/month → 360/year
    expect(item.projectedAnnual).toBe(360);
  });

  it('treats a budget row with only an extend limit as having a budget', () => {
    const item = first(buildCombinedBudgetData(
      [makeCategory({ id: 'cat_1', name: 'Food' })],
      [makeBudget({ id: 'bud_1', category_id: 'cat_1', extend_monthly_amount: 20 })],
      12
    ));
    expect(item.hasMonthly).toBe(true);
    expect(item.hasAnnual).toBe(false);
  });

  it('leaves the budget null when the row belongs to another category', () => {
    const item = first(buildCombinedBudgetData(
      [makeCategory({ id: 'cat_1', name: 'Food' })],
      [makeBudget({ id: 'bud_1', category_id: 'cat_other', basic_monthly_amount: 10 })],
      1
    ));
    expect(item.budget).toBeNull();
    expect(item.basicMonthly).toBe(0);
  });
});

describe('summarizeBudgetTotals', () => {
  it('sums every item exactly once (raw categories, not the rolled-up parent rows)', () => {
    const combinedData = buildCombinedBudgetData(
      [makeCategory({ id: 'parent', name: 'Parent' }), makeCategory({ id: 'child', name: 'Child', parent_id: 'parent' })],
      [
        makeBudget({ id: 'bud_p', category_id: 'parent', basic_monthly_amount: 100, spent_monthly: 10, spent_annual: 40 }),
        makeBudget({ id: 'bud_c', category_id: 'child', basic_monthly_amount: 50, extend_monthly_amount: 5, spent_monthly: 20, spent_annual: 80 }),
      ],
      4
    );

    const totals = summarizeBudgetTotals(combinedData);
    expect(totals).toEqual({
      monthlyBasic: 150,
      monthlyExtend: 5,
      annualBasic: 0,
      annualExtend: 0,
      monthlySpent: 30,
      annualSpent: 120,
      projectedAnnual: (40 / 4) * 12 + (80 / 4) * 12,
    });
  });

  it('returns an all-zero summary for no categories', () => {
    expect(summarizeBudgetTotals([])).toEqual({
      monthlyBasic: 0,
      monthlyExtend: 0,
      annualBasic: 0,
      annualExtend: 0,
      monthlySpent: 0,
      annualSpent: 0,
      projectedAnnual: 0,
    });
  });
});

describe('createBudgetItemComparator', () => {
  const base = { budget: null, extendMonthly: 0, extendAnnual: 0, hasMonthly: false, hasAnnual: false, projectedAnnual: 0 };
  const item = (id: string, name: string, overrides: Partial<ReturnType<typeof buildCombinedBudgetData>[number]> = {}) =>
    ({
      ...base,
      basicMonthly: 0,
      basicAnnual: 0,
      spentMonthly: 0,
      spentAnnual: 0,
      category: makeCategory({ id, name }),
      ...overrides,
    }) as ReturnType<typeof buildCombinedBudgetData>[number];

  it('sorts spending by absolute value', () => {
    const negative = item('a', 'Alpha', { spentMonthly: -50 });
    const positive = item('b', 'Beta', { spentMonthly: 40 });
    expect(createBudgetItemComparator('monthly_spending_asc')(negative, positive)).toBeGreaterThan(0);
    expect(createBudgetItemComparator('monthly_spending_desc')(negative, positive)).toBeLessThan(0);
  });

  it('breaks ties on the name ascending, whatever the sort direction', () => {
    const beta = item('b', 'Beta', { basicMonthly: 10 });
    const alpha = item('a', 'Alpha', { basicMonthly: 10 });
    expect(createBudgetItemComparator('monthly_budget_desc')(beta, alpha)).toBeGreaterThan(0);
    expect(createBudgetItemComparator('annual_spending_asc')(beta, alpha)).toBeGreaterThan(0);
  });

  it('orders budgets by basic + extend limits', () => {
    const small = item('a', 'Alpha', { basicMonthly: 10, extendMonthly: 5 });
    const large = item('b', 'Beta', { basicMonthly: 30 });
    const annualSmall = item('c', 'Gamma', { basicAnnual: 1, extendAnnual: 2 });
    const annualLarge = item('d', 'Delta', { basicAnnual: 10 });
    const asc = createBudgetItemComparator('monthly_budget_asc');
    const desc = createBudgetItemComparator('annual_budget_desc');
    expect(asc(small, large)).toBeLessThan(0);
    expect(desc(annualSmall, annualLarge)).toBeGreaterThan(0);
  });

  it('reverses names for name_desc and falls back to name ascending for unknown keys', () => {
    const alpha = item('a', 'Alpha');
    const beta = item('b', 'Beta');
    expect(createBudgetItemComparator('name_desc')(alpha, beta)).toBeGreaterThan(0);
    expect(createBudgetItemComparator('unknown')(beta, alpha)).toBeGreaterThan(0);
    expect(createBudgetItemComparator('name_asc')(beta, alpha)).toBeGreaterThan(0);
  });
});

describe('buildBudgetListItems', () => {
  const categories = [
    makeCategory({ id: 'groceries', name: 'Groceries' }),
    makeCategory({ id: 'produce', name: 'Produce', parent_id: 'groceries' }),
    makeCategory({ id: 'meat', name: 'Meat', parent_id: 'groceries' }),
    makeCategory({ id: 'rent', name: 'Rent' }),
    makeCategory({ id: 'orphan', name: 'Orphan Child', parent_id: 'missing' }),
  ];
  const budgets = [
    makeBudget({ id: 'b_g', category_id: 'groceries', basic_monthly_amount: 100, basic_annual_amount: 1200, spent_monthly: 10, spent_annual: 40 }),
    makeBudget({ id: 'b_p', category_id: 'produce', basic_monthly_amount: 50, spent_monthly: 20, spent_annual: 80 }),
    makeBudget({ id: 'b_m', category_id: 'meat', spent_monthly: 5, spent_annual: 30 }),
    makeBudget({ id: 'b_r', category_id: 'rent', spent_monthly: 500, spent_annual: 6000 }),
  ];
  const combinedData = buildCombinedBudgetData(categories, budgets, 12);
  const compare = createBudgetItemComparator('name_asc');

  describe('grouped mode', () => {
    const grouped = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: '', listViewMode: 'grouped' });

    it('keeps only top-level categories as rows', () => {
      expect(grouped.map((row) => row.category.id)).toEqual(['groceries', 'rent']);
      expect(grouped.every((row) => row.parentName === undefined)).toBe(true);
    });

    it('rolls child spending into the parent but keeps an intrinsic parent budget', () => {
      const groceries = pickItem(grouped, 'groceries');
      expect(groceries.spentMonthly).toBe(35);
      expect(groceries.spentAnnual).toBe(150);
      expect(groceries.projectedAnnual).toBe((150 / 12) * 12);
      expect(groceries.basicMonthly).toBe(100);
      expect(groceries.basicAnnual).toBe(1200);
      expect(groceries.children?.map((child) => child.category.id)).toEqual(['meat', 'produce']);
    });

    it('rolls child limits up only when the parent has no intrinsic budget', () => {
      const rent = pickItem(grouped, 'rent');
      expect(rent.basicMonthly).toBe(0);
      expect(rent.children).toEqual([]);

      const parentWithoutBudget = buildCombinedBudgetData(
        [makeCategory({ id: 'p', name: 'P' }), makeCategory({ id: 'c', name: 'C', parent_id: 'p' })],
        [makeBudget({ id: 'b_c', category_id: 'c', basic_monthly_amount: 50, extend_annual_amount: 5 })],
        12
      );
      const rolled = first(buildBudgetListItems({ combinedData: parentWithoutBudget, compareBudgetItems: compare, searchTerm: '', listViewMode: 'grouped' }));
      expect(rolled.basicMonthly).toBe(50);
      expect(rolled.extendMonthly).toBe(0);
      expect(rolled.extendAnnual).toBe(5);
      expect(rolled.hasMonthly).toBe(true);
      expect(rolled.hasAnnual).toBe(true);
    });

    it('shows a parent when its own name matches the search, with children still filtered by that search', () => {
      // Existing behaviour: children are narrowed to name matches even when the
      // parent matched on its own name, so a parent-only match has no children.
      const rows = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'GROCER', listViewMode: 'grouped' });
      expect(rows.map((row) => row.category.id)).toEqual(['groceries']);
      expect(rows[0]?.children).toEqual([]);
      // The row still carries the rolled-up spending of all children.
      expect(rows[0]?.spentMonthly).toBe(35);
    });

    it('shows a parent with only the matching children when a child name matches', () => {
      const rows = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'meat', listViewMode: 'grouped' });
      expect(rows.map((row) => row.category.id)).toEqual(['groceries']);
      expect(rows[0]?.children?.map((child) => child.category.id)).toEqual(['meat']);
    });

    it('drops parents that do not match and have no matching children', () => {
      const rows = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'zzz', listViewMode: 'grouped' });
      expect(rows).toEqual([]);
    });

    it('sorts parents and children with the supplied comparator', () => {
      const desc = createBudgetItemComparator('monthly_spending_desc');
      const rows = buildBudgetListItems({ combinedData, compareBudgetItems: desc, searchTerm: '', listViewMode: 'grouped' });
      expect(rows.map((row) => row.category.id)).toEqual(['rent', 'groceries']);
      expect(rows[1]?.children?.map((child) => child.category.id)).toEqual(['produce', 'meat']);
    });
  });

  describe('flat mode', () => {
    const flat = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: '', listViewMode: 'flat' });

    it('lists children with their parent name and childless parents with an empty parent name', () => {
      expect(flat.map((row) => [row.category.id, row.parentName])).toEqual([
        ['meat', 'Groceries'],
        ['produce', 'Groceries'],
        ['rent', ''],
      ]);
    });

    it('does not list a parent that has children', () => {
      expect(flat.some((row) => row.category.id === 'groceries')).toBe(false);
    });

    it('includes a child when either the child or the parent name matches', () => {
      const byParent = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'groceries', listViewMode: 'flat' });
      expect(byParent.map((row) => row.category.id)).toEqual(['meat', 'produce']);

      const byChild = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'produce', listViewMode: 'flat' });
      expect(byChild.map((row) => row.category.id)).toEqual(['produce']);

      const none = buildBudgetListItems({ combinedData, compareBudgetItems: compare, searchTerm: 'zzz', listViewMode: 'flat' });
      expect(none).toEqual([]);
    });
  });
});

describe('collectCategoryIds', () => {
  const categories = [
    makeCategory({ id: 'root', name: 'Root' }),
    makeCategory({ id: 'a', name: 'A', parent_id: 'root' }),
    makeCategory({ id: 'a1', name: 'A1', parent_id: 'a' }),
    makeCategory({ id: 'b', name: 'B', parent_id: 'root' }),
    makeCategory({ id: 'other', name: 'Other' }),
  ];

  it('returns the category followed by all descendants', () => {
    expect(collectCategoryIds(categories, 'root')).toEqual(['root', 'a', 'a1', 'b']);
    expect(collectCategoryIds(categories, 'a')).toEqual(['a', 'a1']);
  });

  it('returns just the id for a leaf category', () => {
    expect(collectCategoryIds(categories, 'a1')).toEqual(['a1']);
  });

  it('returns just the id when the category is unknown', () => {
    expect(collectCategoryIds(categories, 'nope')).toEqual(['nope']);
  });
});

describe('buildBudgetQueryFilters', () => {
  const accounts = [
    { id: 'acc_1', name: 'Cash' },
    { id: 'acc_2', name: 'Bank' },
  ] as never[];

  it('expands the date range to local start/end of day ISO strings', () => {
    const filters = buildBudgetQueryFilters({
      dateRangeStart: '2026-03-01',
      dateRangeEnd: '2026-03-31',
      accounts,
      selectedAccounts: [],
      selectedLabelIds: [],
      excludedLabelIds: [],
    });
    expect(filters.startDateTime).toBe(new Date('2026-03-01T00:00:00').toISOString());
    expect(filters.endDateTime).toBe(new Date('2026-03-31T23:59:59.999').toISOString());
    expect(filters.accountIds).toBeUndefined();
    expect(filters.labelIds).toBeUndefined();
    expect(filters.excludeLabelIds).toBeUndefined();
  });

  it('leaves the dates undefined without a date range', () => {
    const filters = buildBudgetQueryFilters({
      dateRangeStart: '',
      dateRangeEnd: '',
      accounts,
      selectedAccounts: [],
      selectedLabelIds: [],
      excludedLabelIds: [],
    });
    expect(filters.startDateTime).toBeUndefined();
    expect(filters.endDateTime).toBeUndefined();
  });

  it('joins selected account names to ids, skipping unknown names', () => {
    const filters = buildBudgetQueryFilters({
      dateRangeStart: '',
      dateRangeEnd: '',
      accounts,
      selectedAccounts: ['Bank', 'Ghost', 'Cash'],
      selectedLabelIds: [],
      excludedLabelIds: [],
    });
    expect(filters.accountIds).toBe('acc_1,acc_2');
  });

  it('joins label ids and drops empty selections', () => {
    const filters = buildBudgetQueryFilters({
      dateRangeStart: '',
      dateRangeEnd: '',
      accounts,
      selectedAccounts: [],
      selectedLabelIds: ['l1', 'l2'],
      excludedLabelIds: ['l3'],
    });
    expect(filters.labelIds).toBe('l1,l2');
    expect(filters.excludeLabelIds).toBe('l3');

    const onlyExcluded = buildBudgetQueryFilters({
      dateRangeStart: '',
      dateRangeEnd: '',
      accounts,
      selectedAccounts: [],
      selectedLabelIds: [],
      excludedLabelIds: ['l3'],
    });
    expect(onlyExcluded.labelIds).toBeUndefined();
  });
});
