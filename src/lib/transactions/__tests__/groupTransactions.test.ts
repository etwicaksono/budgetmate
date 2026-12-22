import type { Transaction } from '@/services/transactionService';
import { groupTransactions } from '../groupTransactions';

const makeTransaction = (overrides: Partial<Transaction> & { id: string }): Transaction => ({
  date: '2026-03-10T00:00:00.000Z',
  account_id: 'acc_cash',
  account: { id: 'acc_cash', name: 'Cash', icon: 'FaWallet', color: '#111111' },
  amount: -100,
  type: 'expense',
  created_at: '2026-03-10T00:00:00.000Z',
  updated_at: '2026-03-10T00:00:00.000Z',
  ...overrides,
});

const dateKey = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

const parentCategoryColors = { Food: '#e63946', Home: '#457b9d' };
const categoryTree: Record<string, string[]> = { Food: ['Groceries'], Home: ['Rent'] };

const group = (transactions: Transaction[], isSortByAmount = false) =>
  groupTransactions({ transactions, parentCategoryColors, categoryTree, isSortByAmount });

describe('groupTransactions', () => {
  const dayOne = '2026-03-10T08:30:00'; // local time
  const dayTwo = '2026-03-11T21:05:00';

  it('groups by local calendar date and keeps the input order inside a group', () => {
    const a = makeTransaction({ id: 'a', date: new Date(dayOne).toISOString() });
    const b = makeTransaction({ id: 'b', date: new Date(dayTwo).toISOString() });
    const c = makeTransaction({ id: 'c', date: new Date('2026-03-10T23:59:00').toISOString() });

    const grouped = group([a, b, c]);

    expect(Object.keys(grouped)).toEqual([dateKey(a.date), dateKey(b.date)]);
    expect(grouped[dateKey(a.date)]?.map((r) => r.id)).toEqual(['a', 'c']);
    expect(grouped[dateKey(b.date)]?.map((r) => r.id)).toEqual(['b']);
    expect(grouped[dateKey(a.date)]?.[0]?.time).toBe(time(a.date));
    expect(grouped[dateKey(a.date)]?.[0]?.date).toBe(dateKey(a.date));
  });

  it('uses one flat group, in input order, when sorting by amount', () => {
    const a = makeTransaction({ id: 'a', date: new Date(dayOne).toISOString() });
    const b = makeTransaction({ id: 'b', date: new Date(dayTwo).toISOString() });
    const grouped = group([a, b], true);
    expect(Object.keys(grouped)).toEqual(['_flat']);
    expect(grouped['_flat']?.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('builds the record shape from the row', () => {
    const tx = makeTransaction({
      id: 'tx',
      date: new Date(dayOne).toISOString(),
      amount: -12.5,
      description: 'Coffee',
      payee: 'Cafe',
      is_draft: true,
      category: { id: 'c', name: 'Food', icon: 'FaUtensils', color: '#000', type: 'expense' },
      labels: [{ id: 'l1', name: 'x', color: '#fff' }],
    });
    const [record] = group([tx])[dateKey(tx.date)] ?? [];
    expect(record).toEqual({
      id: 'tx',
      date: dateKey(tx.date),
      time: time(tx.date),
      categoryName: 'Food',
      categoryIcon: 'FaUtensils',
      categoryIconColor: '#e63946',
      accountName: 'Cash',
      description: 'Coffee',
      payer: 'Cafe',
      amount: -12.5,
      type: 'EXPENSE',
      is_draft: true,
      debt_id: undefined,
      labels: [{ id: 'l1', name: 'x', color: '#fff' }],
    });
  });

  it('falls back to Uncategorized, grey and Unknown', () => {
    const bare = { ...makeTransaction({ id: 'x' }), category: undefined, account: undefined, description: undefined } as unknown as Transaction;
    const [record] = group([bare])[dateKey(new Date(dayOne).toISOString())] ?? [];
    expect(record).toMatchObject({ categoryName: 'Uncategorized', categoryIcon: undefined, categoryIconColor: '#6c757d', accountName: 'Unknown', description: 'No description', type: 'EXPENSE' });
  });

  it('colours a child category from its parent', () => {
    const child = makeTransaction({ id: 'x', category: { id: 'c', name: 'Groceries', icon: 'FaCarrot', color: '#000', type: 'expense' } });
    const [record] = group([child])[dateKey(child.date)] ?? [];
    expect(record?.categoryName).toBe('Groceries');
    expect(record?.categoryIcon).toBe('FaCarrot');
    expect(record?.categoryIconColor).toBe('#e63946');
  });

  it('shows transfers as Transfer and debts by direction', () => {
    const out = makeTransaction({ id: 'out', type: 'transfer_out', amount: -5 });
    const inLeg = makeTransaction({ id: 'in', type: 'transfer', amount: 5 });
    const income = makeTransaction({ id: 'i', type: 'income', amount: 5 });
    const debtIn = makeTransaction({ id: 'd1', type: 'debt_in', amount: 9, debt_id: 'debt_1' });
    const debtOut = makeTransaction({ id: 'd2', type: 'debt_out', amount: -9, category: { id: 'c', name: 'Loan', icon: 'FaX', color: '#000', type: 'expense' } });

    const records = group([out, inLeg, income, debtIn, debtOut])[dateKey(out.date)] ?? [];
    expect(records.map((r) => [r.type, r.categoryName, r.categoryIcon, r.categoryIconColor, r.amount])).toEqual([
      ['TRANSFER', 'Transfer', 'FaExchangeAlt', '#17a2b8', -5],
      ['TRANSFER', 'Transfer', 'FaExchangeAlt', '#17a2b8', 5],
      ['INCOME', 'Uncategorized', undefined, '#6c757d', 5],
      ['DEBT_IN', 'Debt', 'FaHandshake', '#059669', 9],
      ['DEBT_OUT', 'Loan', 'FaHandshake', '#dc3545', -9],
    ]);
    expect(records[3]?.debt_id).toBe('debt_1');
  });

  it('returns an empty object for no transactions', () => {
    expect(group([])).toEqual({});
  });
});
