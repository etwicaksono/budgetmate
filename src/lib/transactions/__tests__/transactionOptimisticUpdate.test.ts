import type { Transaction } from '@/services/transactionService';
import {
  applyTransactionEdit,
  updateTransferLegs,
  editRegularTransaction,
  collectDeletedTransactionIds,
} from '../transactionOptimisticUpdate';

const account = (id: string, name: string) => ({ id, name, icon: 'FaWallet', color: '#111111' });

const makeTransaction = (overrides: Partial<Transaction> & { id: string }): Transaction => ({
  date: '2026-03-10T00:00:00.000Z',
  account_id: 'acc_cash',
  account: account('acc_cash', 'Cash'),
  category_id: 'cat_food',
  category: { id: 'cat_food', name: 'Food', icon: 'FaUtensils', color: '#222222', type: 'expense' },
  amount: -100,
  type: 'expense',
  description: 'Lunch',
  created_at: '2026-03-10T00:00:00.000Z',
  updated_at: '2026-03-10T00:00:00.000Z',
  ...overrides,
});

const apiAccounts = [account('acc_cash', 'Cash'), account('acc_bank', 'Bank'), account('acc_wallet', 'Wallet')];
const categories = [
  { id: 'cat_food', name: 'Food', icon: 'FaUtensils', color: '#222222', type: 'expense' },
  { id: 'cat_rent', name: 'Rent', icon: 'FaHome', color: undefined, type: 'expense' },
] as never[];
const labels = [
  { id: 'l1', name: 'a', color: '#aaaaaa' },
  { id: 'l2', name: 'b', color: '#bbbbbb' },
] as never[];

const lookup = { apiAccounts, categories, labels };

const transferPair = (): [Transaction, Transaction] => [
  makeTransaction({ id: 'out', type: 'transfer_out', transfer_id: 'tr_1', amount: -250, account_id: 'acc_cash', account: account('acc_cash', 'Cash') }),
  makeTransaction({ id: 'in', type: 'transfer_in', transfer_id: 'tr_1', amount: 250, account_id: 'acc_bank', account: account('acc_bank', 'Bank') }),
];

describe('applyTransactionEdit — transfer legs', () => {
  it('updates both legs of the same transfer with the sign of each leg', () => {
    const [out, inLeg] = transferPair();
    const other = makeTransaction({ id: 'other', transfer_id: 'tr_2' });
    const next = applyTransactionEdit([out, inLeg, other], { id: 'out', amount: 80, account_id: 'acc_wallet', to_account_id: 'acc_cash' }, lookup);

    expect(next.map((t) => t.amount)).toEqual([-80, 80, other.amount]);
    expect(next[2]).toBe(other);
    expect(next[0]?.account_id).toBe('acc_wallet');
    expect(next[0]?.account).toEqual(expect.objectContaining({ id: 'acc_wallet', name: 'Wallet' }));
    expect(next[1]?.account_id).toBe('acc_cash');
    expect(next[1]?.account).toEqual(expect.objectContaining({ id: 'acc_cash', name: 'Cash' }));
  });

  it('accepts a string amount and keeps the amounts when it does not parse', () => {
    const [out, inLeg] = transferPair();
    const next = applyTransactionEdit([out, inLeg], { id: 'out', amount: '40' }, lookup);
    expect(next.map((t) => t.amount)).toEqual([-40, 40]);

    const nan = applyTransactionEdit(transferPair(), { id: 'out', amount: 'abc' }, lookup);
    expect(nan.map((t) => t.amount)).toEqual([-250, 250]);
  });

  it('copies date/description to both legs when present and leaves unknown accounts alone', () => {
    const next = applyTransactionEdit(transferPair(), { id: 'in', date: '2026-04-01', description: 'Moved', account_id: 'acc_ghost' }, lookup);
    for (const leg of next) {
      expect(leg.date).toBe('2026-04-01');
      expect(leg.description).toBe('Moved');
    }
    expect(next[0]?.account_id).toBe('acc_ghost');
    expect(next[0]?.account).toEqual(expect.objectContaining({ id: 'acc_cash' }));
    expect(next[1]?.account_id).toBe('acc_bank');
  });

  it('falls back to the regular edit when the edited row is not a transfer', () => {
    const row = makeTransaction({ id: 'reg' });
    const next = applyTransactionEdit([row], { id: 'reg', description: 'Edited' }, lookup);
    expect(next[0]?.description).toBe('Edited');
  });

  it('exposes the transfer edit on its own', () => {
    const [out, inLeg] = transferPair();
    const next = updateTransferLegs([out, inLeg], out, { id: 'out', amount: 5 }, apiAccounts);
    expect(next.map((t) => t.amount)).toEqual([-5, 5]);
  });
});

describe('applyTransactionEdit — regular and debt rows', () => {
  it('re-signs a regular amount by the effective type and merges the payload', () => {
    const row = makeTransaction({ id: 'reg' });
    const next = applyTransactionEdit([row], { id: 'reg', amount: 50, type: 'income', description: 'Refund' }, lookup);
    expect(next[0]).toMatchObject({ amount: 50, type: 'income', description: 'Refund' });
  });

  it('keeps the directional type of debt rows whatever the payload type says', () => {
    const debt = makeTransaction({ id: 'debt', type: 'debt_out', amount: -70 });
    const next = applyTransactionEdit([debt], { id: 'debt', amount: 70, type: 'income' }, lookup);
    expect(next[0]).toMatchObject({ amount: -70, type: 'debt_out' });

    const debtIn = makeTransaction({ id: 'debt_in', type: 'debt_in', amount: 70 });
    expect(applyTransactionEdit([debtIn], { id: 'debt_in', amount: 70 }, lookup)[0]).toMatchObject({ amount: 70, type: 'debt_in' });
  });

  it('leaves a string amount untouched', () => {
    const row = makeTransaction({ id: 'reg' });
    const next = applyTransactionEdit([row], { id: 'reg', amount: '12' }, lookup);
    expect(next[0]?.amount).toBe('12');
    expect(next[0]?.type).toBe('expense');
  });

  it('resolves the nested account, category (with color fallback) and labels', () => {
    const row = makeTransaction({ id: 'reg' });
    const next = applyTransactionEdit(
      [row],
      { id: 'reg', account_id: 'acc_bank', category_id: 'cat_rent', label_ids: ['l2', 'ghost', 'l1'] },
      lookup
    );
    expect(next[0]?.account).toEqual({ id: 'acc_bank', name: 'Bank', icon: 'FaWallet', color: '#111111' });
    expect(next[0]?.category).toEqual({ id: 'cat_rent', name: 'Rent', icon: 'FaHome', color: '#6c757d', type: 'expense' });
    expect(next[0]?.labels).toEqual([
      { id: 'l2', name: 'b', color: '#bbbbbb' },
      { id: 'l1', name: 'a', color: '#aaaaaa' },
    ]);
  });

  it('keeps the nested relations when the id did not change or is unknown', () => {
    const row = makeTransaction({ id: 'reg' });
    const next = applyTransactionEdit([row], { id: 'reg', account_id: 'acc_cash', category_id: 'acc_ghost', label_ids: [] }, lookup);
    expect(next[0]?.account).toEqual(expect.objectContaining({ name: 'Cash' }));
    expect(next[0]?.category).toEqual(expect.objectContaining({ name: 'Food' }));
    expect(next[0]?.labels).toEqual([]);
  });

  it('does not touch rows with another id', () => {
    const row = makeTransaction({ id: 'a' });
    const other = makeTransaction({ id: 'b' });
    const next = applyTransactionEdit([row, other], { id: 'zzz', description: 'x' }, lookup);
    expect(next[1]).toBe(other);
    expect(next[0]?.description).toBe('Lunch');
  });

  it('exposes the single-row edit on its own', () => {
    const row = makeTransaction({ id: 'reg' });
    expect(editRegularTransaction(row, { id: 'reg', amount: 1, type: 'income' }, lookup).amount).toBe(1);
  });
});

describe('collectDeletedTransactionIds', () => {
  it('collects the id and its transfer pair', () => {
    expect([...collectDeletedTransactionIds({ id: 'a', pairedId: 'b' })].sort()).toEqual(['a', 'b']);
  });

  it('is just the id without a pair and collapses an id paired with itself', () => {
    expect([...collectDeletedTransactionIds({ id: 'a' })]).toEqual(['a']);
    expect(collectDeletedTransactionIds({ id: 'a', pairedId: 'a' }).size).toBe(1);
  });
});
