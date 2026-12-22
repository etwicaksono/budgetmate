/**
 * Request filters for the budget list/refresh queries.
 *
 * Extracted verbatim from `app/(app)/budgets/page.tsx`. The values are
 * computed in the same order as before and empty selections stay omitted so
 * the resulting `fetchBudgets` params are unchanged.
 */

import type { Account } from '@/services/accountService';

interface BudgetQueryFiltersParams {
  dateRangeStart: string;
  dateRangeEnd: string;
  /** Latest loaded accounts (read from the page's `accountsRef`). */
  accounts: Account[];
  selectedAccounts: string[];
  selectedLabelIds: string[];
  excludedLabelIds: string[];
}

export interface BudgetQueryFilters {
  startDateTime: string | undefined;
  endDateTime: string | undefined;
  accountIds: string | undefined;
  labelIds: string | undefined;
  excludeLabelIds: string | undefined;
}

export function buildBudgetQueryFilters({
  dateRangeStart,
  dateRangeEnd,
  accounts,
  selectedAccounts,
  selectedLabelIds,
  excludedLabelIds,
}: BudgetQueryFiltersParams): BudgetQueryFilters {
  const startDateTime = dateRangeStart ? new Date(dateRangeStart + 'T00:00:00').toISOString() : undefined;
  const endDateTime = dateRangeEnd ? new Date(dateRangeEnd + 'T23:59:59.999').toISOString() : undefined;

  const accountIds = selectedAccounts.length > 0
    ? accounts.filter(a => selectedAccounts.includes(a.name)).map(a => a.id).join(',')
    : undefined;

  const labelIds = selectedLabelIds.length > 0 ? selectedLabelIds.join(',') : undefined;
  const excludeLabelIds = excludedLabelIds.length > 0 ? excludedLabelIds.join(',') : undefined;

  return { startDateTime, endDateTime, accountIds, labelIds, excludeLabelIds };
}
