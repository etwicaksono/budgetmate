import {
  buildTransactionListFilters,
  buildTransactionBulkFilters,
} from '../transactionQueryFilters';

interface Base {
  dateRangeStart: string;
  dateRangeEnd: string;
  debouncedSearchTerm: string;
  searchTerm: string;
  selectedCategories: string[];
  selectedAccounts: string[];
  selectedLabelIds: string[];
  excludedLabelIds: string[];
  minAmount: number;
  maxAmount: number;
  sortOption: string;
  transferOption: string;
  debtOption: string;
  draftOption: string;
  recordTypeOption: string;
  categories: Array<{ id: string; name: string }>;
  apiAccounts: Array<{ id: string; name: string }>;
}

const base: Base = {
  dateRangeStart: '',
  dateRangeEnd: '',
  debouncedSearchTerm: '',
  searchTerm: '',
  selectedCategories: [],
  selectedAccounts: [],
  selectedLabelIds: [],
  excludedLabelIds: [],
  minAmount: 0,
  maxAmount: Infinity,
  sortOption: '',
  transferOption: '',
  debtOption: '',
  draftOption: '',
  recordTypeOption: 'all',
  categories: [
    { id: 'cat_food', name: 'Food' },
    { id: 'cat_rent', name: 'Rent' },
  ],
  apiAccounts: [
    { id: 'acc_cash', name: 'Cash' },
    { id: 'acc_bank', name: 'Bank' },
  ],
};

const withBase = (overrides: Partial<Base>) => ({ ...base, ...overrides });

const list = (overrides: Partial<Base>, pageNum = 1) =>
  buildTransactionListFilters({ ...withBase(overrides), pageNum });
const bulk = (overrides: Partial<Base>, dateRange = { start: base.dateRangeStart, end: base.dateRangeEnd }) =>
  buildTransactionBulkFilters({ ...withBase(overrides), dateRange });

describe('buildTransactionListFilters (list request)', () => {
  it('sends only the page when nothing is selected', () => {
    expect(list({})).toEqual({ page: 1 });
  });

  it('expands the date range to local start/end of day', () => {
    const filters = list({ dateRangeStart: '2026-03-01', dateRangeEnd: '2026-03-31' });
    expect(filters['start_date']).toBe(new Date(2026, 2, 1, 0, 0, 0).toISOString());
    expect(filters['end_date']).toBe(new Date(2026, 2, 31, 23, 59, 59, 999).toISOString());
  });

  it('uses the debounced search term and ignores the raw one', () => {
    expect(list({ searchTerm: 'raw', debouncedSearchTerm: 'debounced' })).toEqual({ search: 'debounced', page: 1 });
  });

  it('joins ids in the order of the data arrays, not the selection', () => {
    const filters = list({ selectedCategories: ['Rent', 'Food'], selectedAccounts: ['Bank', 'Cash'] });
    expect(filters['category_ids']).toBe('cat_food,cat_rent');
    expect(filters['account_ids']).toBe('acc_cash,acc_bank');
  });

  it('omits category_ids/account_ids when no selected name matches the data', () => {
    const filters = list({ selectedCategories: ['Ghost'], selectedAccounts: ['Ghost'] });
    expect('category_ids' in filters).toBe(false);
    expect('account_ids' in filters).toBe(false);
  });

  it('omits category_ids/account_ids when the data is empty', () => {
    const filters = list({ selectedCategories: ['Food'], selectedAccounts: ['Cash'], categories: [], apiAccounts: [] });
    expect('category_ids' in filters).toBe(false);
    expect('account_ids' in filters).toBe(false);
  });

  it('joins label ids, applies the amount range only beyond its defaults', () => {
    expect(list({ selectedLabelIds: ['l1', 'l2'], excludedLabelIds: ['l3'], minAmount: 10, maxAmount: 500 })).toEqual({
      label_ids: 'l1,l2',
      exclude_label_ids: 'l3',
      min_amount: 10,
      max_amount: 500,
      page: 1,
    });
    expect(list({ minAmount: 0, maxAmount: Infinity })).toEqual({ page: 1 });
  });

  it('passes the option filters through and only sends type when narrowed beyond all', () => {
    const narrowed = list({ transferOption: 'only', debtOption: 'exclude', draftOption: 'include', recordTypeOption: 'income' });
    expect(narrowed).toEqual({
      transfer_option: 'only',
      debt_option: 'exclude',
      draft_option: 'include',
      type: 'income',
      page: 1,
    });
    expect('type' in list({ transferOption: 'only' })).toBe(false);
  });

  it.each([
    ['timeDesc', 'date', 'desc'],
    ['timeAsc', 'date', 'asc'],
    ['amountDesc', 'amount', 'desc'],
    ['amountAsc', 'amount', 'asc'],
    ['absAmountDesc', 'abs_amount', 'desc'],
    ['absAmountAsc', 'abs_amount', 'asc'],
  ] as const)('maps sort %s to %s/%s', (sortOption, sortBy, sortOrder) => {
    expect(list({ sortOption })).toEqual({ sort_by: sortBy, sort_order: sortOrder, page: 1 });
  });

  it('adds nothing for an unknown sort option and puts page last', () => {
    expect(list({ sortOption: 'whatever' })).toEqual({ page: 1 });
    expect(Object.keys(list({ sortOption: 'timeDesc', debouncedSearchTerm: 'x' }, 3))).toEqual(['search', 'sort_by', 'sort_order', 'page']);
    expect(list({}, 3)['page']).toBe(3);
  });
});

describe('buildTransactionBulkFilters (bulk "all matching" request)', () => {
  it('returns an empty object when nothing is selected', () => {
    expect(bulk({})).toEqual({});
  });

  it('expands the date range to local start/end of day', () => {
    const filters = bulk({}, { start: '2026-03-01', end: '2026-03-31' });
    expect(filters['start_date']).toBe(new Date(2026, 2, 1, 0, 0, 0).toISOString());
    expect(filters['end_date']).toBe(new Date(2026, 2, 31, 23, 59, 59, 999).toISOString());
  });

  it('uses the raw search term, not the debounced one', () => {
    expect(bulk({ searchTerm: 'raw', debouncedSearchTerm: 'debounced' })).toEqual({ search: 'raw' });
  });

  it('sends an empty id string when no selected name matches the data', () => {
    const filters = bulk({ selectedCategories: ['Ghost'], selectedAccounts: ['Ghost'] });
    expect(filters['category_ids']).toBe('');
    expect(filters['account_ids']).toBe('');
  });

  it('omits category_ids/account_ids when the data is empty', () => {
    const filters = bulk({ selectedCategories: ['Food'], selectedAccounts: ['Cash'], categories: [], apiAccounts: [] });
    expect('category_ids' in filters).toBe(false);
    expect('account_ids' in filters).toBe(false);
  });

  it('joins matching ids in data order', () => {
    const filters = bulk({ selectedCategories: ['Rent', 'Food'], selectedAccounts: ['Bank', 'Cash'] });
    expect(filters['category_ids']).toBe('cat_food,cat_rent');
    expect(filters['account_ids']).toBe('acc_cash,acc_bank');
  });

  it('shares the label, amount and option filters with the list but never sends type, sort or page', () => {
    expect(bulk({
      selectedLabelIds: ['l1'],
      excludedLabelIds: ['l3'],
      minAmount: 10,
      maxAmount: 500,
      transferOption: 'only',
      debtOption: 'exclude',
      draftOption: 'include',
      sortOption: 'timeAsc',
      recordTypeOption: 'income',
    })).toEqual({
      label_ids: 'l1',
      exclude_label_ids: 'l3',
      min_amount: 10,
      max_amount: 500,
      transfer_option: 'only',
      debt_option: 'exclude',
      draft_option: 'include',
    });
  });
});
