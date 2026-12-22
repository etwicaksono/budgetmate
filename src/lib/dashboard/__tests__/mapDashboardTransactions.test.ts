import type { Transaction as ApiTransaction } from '@/services/transactionService';
import type { Transaction } from '@/components/widgets';
import { mapDashboardTransactions } from '../mapDashboardTransactions';

const makeTransaction = (overrides: Partial<ApiTransaction> & { id: string }): ApiTransaction => ({
  date: '2026-03-10T00:00:00.000Z',
  account_id: 'acc_cash',
  account: { id: 'acc_cash', name: 'Cash', icon: 'FaWallet', color: '#111111' },
  category_id: 'cat_food',
  category: { id: 'cat_food', name: 'Food', icon: 'FaUtensils', color: '#222222', type: 'expense' },
  amount: -100,
  type: 'expense',
  description: 'Lunch',
  created_at: '2026-03-10T00:00:00.000Z',
  updated_at: '2026-03-10T00:00:00.000Z',
  ...overrides,
});

const first = (list: Transaction[]): Transaction => {
  const [head] = list;
  if (head === undefined) throw new Error('expected at least one record');
  return head;
};

describe('mapDashboardTransactions', () => {
  it('maps the base fields and keeps the input order and amount sign', () => {
    const a = makeTransaction({ id: 'a', amount: -12.5, date: '2026-01-02T03:04:05.000Z' });
    const b = makeTransaction({ id: 'b', amount: 30, type: 'income' });
    const result = mapDashboardTransactions([a, b]);
    expect(result.map((r) => r.id)).toEqual(['a', 'b']);
    expect(result[0]).toEqual({
      id: 'a',
      description: 'Lunch',
      amount: -12.5,
      date: '2026-01-02T03:04:05.000Z',
      category: 'Food',
      categoryIconColor: '#222222',
      categoryIcon: 'FaUtensils',
      account: 'Cash',
      labels: undefined,
      type: 'expense',
    });
    expect(result[1]?.amount).toBe(30);
    expect(result[1]?.type).toBe('income');
  });

  it('falls back to Uncategorized and No description', () => {
    const bare = {
      ...makeTransaction({ id: 'x' }),
      category: undefined,
      description: undefined,
      account: undefined,
    } as unknown as ApiTransaction;
    const record = first(mapDashboardTransactions([bare]));
    expect(record).toMatchObject({ category: 'Uncategorized', description: 'No description' });
    expect('account' in record).toBe(false);
    expect('categoryIcon' in record).toBe(false);
    expect('categoryIconColor' in record).toBe(false);
    expect('labels' in record).toBe(false);
  });

  it('relies on the transfer prefix of the type for transfers', () => {
    const out = makeTransaction({ id: 'out', type: 'transfer_out', amount: -5 });
    const plain = makeTransaction({ id: 'plain', type: 'transfer' as never, amount: 5 });
    const pair = mapDashboardTransactions([out, plain]);
    const transferOut = pair[0];
    const transferPlain = pair[1];
    for (const record of [transferOut, transferPlain]) {
      expect(record).toMatchObject({ category: 'Transfer', categoryIcon: 'FaExchangeAlt', categoryIconColor: '#17a2b8' });
    }
    expect(transferOut?.amount).toBe(-5);
    expect(transferPlain?.amount).toBe(5);
    expect(transferOut?.type).toBe('transfer_out');
  });

  it('marks debts by direction, keeping the category name and falling back to Debt', () => {
    const debtIn = makeTransaction({ id: 'in', type: 'debt_in', amount: 9 });
    const debtOut = { ...makeTransaction({ id: 'out', type: 'debt_out', amount: -9 }), category: undefined } as unknown as ApiTransaction;
    const mapped = mapDashboardTransactions([debtIn, debtOut]);
    expect(mapped[0]).toMatchObject({ category: 'Food', categoryIcon: 'FaHandshake', categoryIconColor: '#059669', amount: 9 });
    expect(mapped[1]).toMatchObject({ category: 'Debt', categoryIcon: 'FaHandshake', categoryIconColor: '#dc3545', amount: -9 });
  });

  it('only adds optional fields when their source is truthy', () => {
    const tx = makeTransaction({
      id: 'x',
      account: { ...makeTransaction({ id: 'y' }).account!, name: '' },
      category: { id: 'c', name: 'Food', icon: '', color: '', type: 'expense' },
    });
    const record = first(mapDashboardTransactions([tx]));
    expect('account' in record).toBe(false);
    expect('categoryIcon' in record).toBe(false);
    expect('categoryIconColor' in record).toBe(false);
    expect(record.category).toBe('Food');
  });

  it('copies an empty labels array as-is', () => {
    const record = first(mapDashboardTransactions([makeTransaction({ id: 'x', labels: [] })]));
    expect(record.labels).toEqual([]);
    expect('labels' in record).toBe(true);
  });

  it('returns an empty array for no transactions', () => {
    expect(mapDashboardTransactions([])).toEqual([]);
  });
});
