/**
 * Groups the loaded transactions into the record rows shown by the list.
 *
 * The body of the `groupedTransactions` memo in
 * `app/(app)/transactions/page.tsx`, extracted verbatim. The page keeps the
 * `isSortByAmount` flag and the memo itself.
 */

import type { Transaction } from '@/services/transactionService';
import type { GroupedTransactions, TransactionRecord } from '@/components/Records';
import { isTransferTransaction } from '@/utils/transferUtils';

export interface GroupTransactionsParams {
  transactions: Transaction[];
  parentCategoryColors: Record<string, string>;
  categoryTree: Record<string, string[]>;
  /** When sorting by amount every record goes into one flat group. */
  isSortByAmount: boolean;
}

export function groupTransactions({
  transactions,
  parentCategoryColors,
  categoryTree,
  isSortByAmount,
}: GroupTransactionsParams): GroupedTransactions {
  const grouped: GroupedTransactions = {};

  transactions.forEach((transaction) => {
    const date = new Date(transaction.date);
    const dateKey = date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const time = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    // Check if this is a transfer transaction
    const isTransfer = isTransferTransaction(transaction);

    // Get category color and name
    let categoryColor = '#6c757d';
    let categoryName = 'Uncategorized';
    let categoryIcon = transaction.category?.icon;

    if (isTransfer) {
      // Display as Transfer for transfer transactions
      categoryName = 'Transfer';
      categoryIcon = 'FaExchangeAlt'; // Transfer icon
      categoryColor = '#17a2b8'; // Teal/cyan color for transfers
    } else {
      categoryName = transaction.category?.name || 'Uncategorized';

      // First try parent colors
      categoryColor = parentCategoryColors[categoryName] || '#6c757d';

      // If not found, might be child category - find parent
      if (categoryColor === '#6c757d') {
        for (const [parent, children] of Object.entries(categoryTree)) {
          if (children.includes(categoryName)) {
            categoryColor = parentCategoryColors[parent] || '#6c757d';
            break;
          }
        }
      }
    }

    // Override for Debt transactions
    if (transaction.type === 'debt_in' || transaction.type === 'debt_out') {
      categoryName = transaction.category?.name || 'Debt';
      categoryIcon = 'FaHandshake';
      categoryColor = transaction.type === 'debt_in' ? '#059669' : '#dc3545';
    }

    const record = {
      id: transaction.id,
      date: dateKey,
      time,
      categoryName,
      categoryIcon,
      categoryIconColor: categoryColor,
      accountName: transaction.account?.name || 'Unknown',
      description: transaction.description || 'No description',
      payer: transaction.payee,
      // Use amount as-is from database (already has correct signs):
      // - expenses: negative
      // - income: positive
      // - transfer_out: negative
      // - transfer_in: positive
      amount: transaction.amount,
      type: isTransfer ? 'TRANSFER' : (
        transaction.type === 'debt_in' ? 'DEBT_IN' :
          transaction.type === 'debt_out' ? 'DEBT_OUT' :
            transaction.type === 'income' ? 'INCOME' : 'EXPENSE'
      ),
      is_draft: transaction.is_draft,
      debt_id: transaction.debt_id,
      labels: transaction.labels || [],
    } as TransactionRecord;

    // When sorting by amount, use a single flat group to preserve API sort order
    const groupKey = isSortByAmount ? '_flat' : dateKey;
    if (!grouped[groupKey]) {
      grouped[groupKey] = [];
    }
    grouped[groupKey].push(record);
  });

  return grouped;
}
