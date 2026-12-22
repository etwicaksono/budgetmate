/**
 * Maps API transactions to the rows shown by the dashboard Recent
 * Transactions widget.
 *
 * The body of the `transactionsData` map in `app/(app)/dashboard/page.tsx`,
 * extracted verbatim. Called on every render, like the original map.
 */

import type { Transaction as ApiTransaction } from '@/services/transactionService';
import type { Transaction } from '@/components/widgets';

// Transform transactions for widget display
// Database already stores amounts with correct signs:
// - expenses: negative
// - income: positive
// - transfer_out: negative
// - transfer_in: positive
export function mapDashboardTransactions(transactions: ApiTransaction[]): Transaction[] {
  return transactions.map(t => {
    let categoryName = t.category?.name || 'Uncategorized';
    let categoryIcon = t.category?.icon;
    let categoryIconColor = t.category?.color;

    if (t.type.startsWith('transfer')) {
      categoryName = 'Transfer';
      categoryIcon = 'FaExchangeAlt';
      categoryIconColor = '#17a2b8';
    } else if (t.type === 'debt_in' || t.type === 'debt_out') {
      categoryName = t.category?.name || 'Debt';
      categoryIcon = 'FaHandshake';
      categoryIconColor = t.type === 'debt_in' ? '#059669' : '#dc3545';
    }

    const result: Partial<Transaction> = {
      id: t.id,
      description: t.description || 'No description',
      amount: t.amount,
      date: t.date,
      category: categoryName,
      type: t.type,
    };

    if (t.account?.name) {
      result.account = t.account.name;
    }
    if (categoryIconColor) result.categoryIconColor = categoryIconColor;
    if (categoryIcon) result.categoryIcon = categoryIcon;
    if (t.labels) result.labels = t.labels;

    return result as Transaction;
  });
}
