/**
 * Optimistic local updates for the Transactions list, applied when a
 * `transaction-updated` event reports an edit or a delete.
 *
 * Extracted verbatim from the `setTransactions` updaters in
 * `app/(app)/transactions/page.tsx`. No normalisation or validation is added:
 * the event payload is applied exactly the way the page applied it before.
 */

import type { Transaction } from '@/services/transactionService';

/** Fields of the edit event payload the optimistic update reads. */
export interface TransactionEditData {
  id: string;
  amount?: number | string;
  type?: string;
  date?: string;
  description?: string;
  account_id?: string;
  to_account_id?: string;
  category_id?: string;
  label_ids?: string[];
}

/** Ids deleted by a delete event (a transfer pair is deleted together). */
export interface TransactionDeletedData {
  id: string;
  pairedId?: string;
}

/** The filter data the page already holds, used to resolve nested relations. */
export interface TransactionLookupData {
  apiAccounts: Array<{ id: string; name: string; icon: string; color: string }>;
  categories: Array<{ id: string; name: string; icon: string; color?: string | null; type: unknown }>;
  labels: Array<{ id: string; name: string; color: string }>;
}

/**
 * Applies an edit event to the loaded rows.
 *
 * The incoming payload carries a positive amount (form uses Math.abs)
 * and a generic type (income/expense/transfer), so re-apply the correct
 * sign and keep the original directional type for transfers/debts.
 */
export function applyTransactionEdit(
  prev: Transaction[],
  data: TransactionEditData,
  { apiAccounts, categories, labels }: TransactionLookupData
): Transaction[] {
  const editedRow = prev.find(t => t.id === data.id);

  // A transfer is stored as two rows sharing one transfer_id:
  // - transfer_out (source): negative amount
  // - transfer_in (destination): positive amount
  // Editing one leg must update both legs so their amounts stay in sync.
  const isTransferEdit =
    !!editedRow &&
    (editedRow.type === 'transfer_out' || editedRow.type === 'transfer_in') &&
    !!editedRow.transfer_id;

  if (isTransferEdit) {
    return updateTransferLegs(prev, editedRow, data, apiAccounts);
  }

  // Regular income/expense (type may change via modal) or debt rows.
  return prev.map(t => editRegularTransaction(t, data, { apiAccounts, categories, labels }));
}

/** Updates both legs of the transfer `editedRow` belongs to. */
export function updateTransferLegs(
  prev: Transaction[],
  editedRow: Transaction,
  data: TransactionEditData,
  apiAccounts: TransactionLookupData['apiAccounts']
): Transaction[] {
  const newAbsAmount =
    typeof data.amount === 'number'
      ? Math.abs(data.amount)
      : Math.abs(parseFloat(String(data.amount ?? 0)));

  // A transfer edit may reassign both accounts. The source leg
  // (transfer_out) uses from_account_id, the destination leg
  // (transfer_in) uses to_account_id. Resolve the nested `account`
  // relation so displayed names/icons update optimistically.
  const resolveAccount = (accountId?: string) => {
    if (!accountId) return undefined;
    const acc = apiAccounts.find(a => a.id === accountId);
    return acc
      ? { id: acc.id, name: acc.name, icon: acc.icon, color: acc.color }
      : undefined;
  };

  return prev.map(t => {
    if (t.transfer_id !== editedRow.transfer_id) return t;

    const signedAmount = t.type === 'transfer_out' ? -newAbsAmount : newAbsAmount;
    const nextAccountId =
      t.type === 'transfer_out' ? data.account_id : data.to_account_id;
    const nextAccount = resolveAccount(nextAccountId);

    return {
      ...t,
      ...(Number.isNaN(newAbsAmount) ? {} : { amount: signedAmount }),
      ...(data.date !== undefined && { date: data.date }),
      ...(data.description !== undefined && { description: data.description }),
      ...(nextAccountId !== undefined && { account_id: nextAccountId }),
      ...(nextAccount && { account: nextAccount }),
    };
  });
}

/** Applies the edit payload to a single row (`t`), when it is the edited row. */
export function editRegularTransaction(
  t: Transaction,
  data: TransactionEditData,
  { apiAccounts, categories, labels }: TransactionLookupData
): Transaction {
  if (t.id !== data.id) return t;

  const merged = { ...t, ...data };

  // The payload carries only account_id, but rows render the nested
  // `account` relation (name/icon). Refresh it so the displayed
  // account matches the persisted change.
  if (data.account_id !== undefined && data.account_id !== t.account_id) {
    const nextAccount = apiAccounts.find(acc => acc.id === data.account_id);
    if (nextAccount) {
      merged.account = {
        id: nextAccount.id,
        name: nextAccount.name,
        icon: nextAccount.icon,
        color: nextAccount.color,
      };
    }
  }

  // Likewise, the payload carries only category_id, but rows render
  // the nested `category` relation (name/icon/color). Refresh it.
  if (data.category_id !== undefined && data.category_id !== t.category_id) {
    const nextCategory = categories.find(cat => cat.id === data.category_id);
    if (nextCategory) {
      merged.category = {
        id: nextCategory.id,
        name: nextCategory.name,
        icon: nextCategory.icon,
        color: nextCategory.color ?? '#6c757d',
        type: String(nextCategory.type),
      };
    }
  }

  // The modal sends label_ids, but rows render the `labels` relation
  // (name/color badges). Resolve the IDs so badges update optimistically
  // instead of keeping the pre-edit set until the next fetch.
  if (Array.isArray(data.label_ids)) {
    merged.labels = (data.label_ids as string[])
      .map(labelId => labels.find(label => label.id === labelId))
      .filter((label): label is NonNullable<typeof label> => !!label)
      .map(label => ({ id: label.id, name: label.name, color: label.color }));
  }

  if (typeof merged.amount === 'number') {
    const absAmount = Math.abs(merged.amount);
    // Debt rows keep their original directional type; only regular
    // income/expense rows may switch type from the modal.
    const isDirectionalOriginal =
      t.type === 'debt_in' || t.type === 'debt_out';
    const effectiveType = isDirectionalOriginal ? t.type : (data.type ?? t.type);
    const shouldBeNegative =
      effectiveType === 'expense' || effectiveType === 'debt_out';

    merged.amount = shouldBeNegative ? -absAmount : absAmount;
    merged.type = effectiveType;
  }

  return merged as Transaction;
}

/** All ids removed by a delete event: the row itself plus its transfer pair. */
export function collectDeletedTransactionIds(data: TransactionDeletedData): Set<string> {
  // Collect all IDs to delete (transfer pairs are deleted together)
  const idsToDelete = new Set([data.id]);
  if (data.pairedId) {
    idsToDelete.add(data.pairedId);
  }
  return idsToDelete;
}
