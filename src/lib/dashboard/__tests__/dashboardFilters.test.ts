import { buildWidgetFilters, buildBudgetFilters, buildDashboardDateFilters } from '../dashboardFilters';

describe('buildWidgetFilters (widget parameters)', () => {
  const base = {
    accountIdsParam: '',
    categoryIdsParam: '',
    labelIdsParam: '',
    excludeLabelIdsParam: '',
    draftOption: 'exclude' as string,
  };

  it('sends nothing by default: drafts are excluded so draft_option is omitted', () => {
    expect(buildWidgetFilters(base)).toEqual({});
  });

  it.each(['include', 'only'] as const)('sends draft_option %s as-is', (draftOption) => {
    expect(buildWidgetFilters({ ...base, draftOption })).toEqual({ draft_option: draftOption });
  });

  it('adds the id params only when present, in a fixed key order', () => {
    const filters = buildWidgetFilters({
      accountIdsParam: 'acc_1,acc_2',
      categoryIdsParam: 'cat_1',
      labelIdsParam: 'l1',
      excludeLabelIdsParam: 'l2',
      draftOption: 'include',
    });
    expect(filters).toEqual({
      account_ids: 'acc_1,acc_2',
      category_ids: 'cat_1',
      label_ids: 'l1',
      exclude_label_ids: 'l2',
      draft_option: 'include',
    });
    expect(Object.keys(filters)).toEqual(['account_ids', 'category_ids', 'label_ids', 'exclude_label_ids', 'draft_option']);
  });

  it('keeps labels separate from accounts and categories', () => {
    expect(buildWidgetFilters({ ...base, labelIdsParam: 'l1', excludeLabelIdsParam: 'l2' })).toEqual({
      label_ids: 'l1',
      exclude_label_ids: 'l2',
    });
  });
});

describe('buildBudgetFilters (Budget Status parameters)', () => {
  const base = {
    accountIdsParam: '',
    categoryIdsParam: '',
    draftOption: 'exclude' as string,
  };

  it('always sends drafts, including the default exclude', () => {
    expect(buildBudgetFilters(base)).toEqual({ drafts: 'exclude' });
  });

  it.each(['include', 'only'] as const)('sends drafts %s under the drafts key, never as draft_option', (draftOption) => {
    expect(buildBudgetFilters({ ...base, draftOption })).toEqual({ drafts: draftOption });
  });

  it('adds account_ids and category_ids only when present and ignores labels entirely', () => {
    const filters = buildBudgetFilters({ ...base, accountIdsParam: 'acc_1', categoryIdsParam: 'cat_1', draftOption: 'only' });
    expect(filters).toEqual({ drafts: 'only', account_ids: 'acc_1', category_ids: 'cat_1' });
    expect(Object.keys(filters)).toEqual(['drafts', 'account_ids', 'category_ids']);
    expect('label_ids' in buildBudgetFilters({ ...base } as never)).toBe(false);
  });
});

describe('buildDashboardDateFilters', () => {
  it('expands the date range to local start/end of day', () => {
    const filters = buildDashboardDateFilters('2026-03-01', '2026-03-31');
    expect(filters).toEqual({
      start_date: new Date(2026, 2, 1, 0, 0, 0).toISOString(),
      end_date: new Date(2026, 2, 31, 23, 59, 59, 999).toISOString(),
    });
    expect(filters['end_date']).toBe(new Date('2026-03-31T23:59:59.999').toISOString());
  });

  it.each(['2026-01-31', '2024-02-29', '2026-03-29', '2026-10-25'])('includes the final millisecond of local day %s', (day) => {
    const filters = buildDashboardDateFilters(day, day);
    const start = new Date(filters.start_date!);
    const end = new Date(filters.end_date!);
    expect(start.getHours()).toBe(0);
    expect(end.getFullYear()).toBe(start.getFullYear());
    expect(end.getMonth()).toBe(start.getMonth());
    expect(end.getDate()).toBe(start.getDate());
    expect([end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()]).toEqual([23, 59, 59, 999]);
    expect(new Date(end.getTime() + 1).getDate()).not.toBe(end.getDate());
  });

  it('omits absent dates', () => {
    expect(buildDashboardDateFilters('', '2026-03-31')).toEqual({ end_date: new Date(2026, 2, 31, 23, 59, 59, 999).toISOString() });
    expect(buildDashboardDateFilters('2026-03-01', '')).toEqual({ start_date: new Date(2026, 2, 1).toISOString() });
    expect(buildDashboardDateFilters('', '')).toEqual({});
  });
});
