/**
 * Request filters for the Transactions page.
 *
 * Extracted verbatim from `app/(app)/transactions/page.tsx`. Two separate
 * builders because the two requests are not identical on purpose:
 * - the list query uses the debounced search term and carries sort + page;
 * - the "all matching" bulk operations use the raw search term and send
 *   neither sort nor page.
 */

import type { TransactionFilters } from '@/services/transactionService';

interface NamedRecord {
  id: string;
  name: string;
}

/** Selection fields both requests share. */
interface TransactionFilterSelection {
  selectedCategories: string[];
  selectedAccounts: string[];
  selectedLabelIds: string[];
  excludedLabelIds: string[];
  minAmount: number;
  maxAmount: number;
  transferOption: string;
  debtOption: string;
  draftOption: string;
  categories: NamedRecord[];
  apiAccounts: NamedRecord[];
}

export interface TransactionListFilterParams extends TransactionFilterSelection {
  /** `dateRange.start` / `dateRange.end` passed as primitives. */
  dateRangeStart: string;
  dateRangeEnd: string;
  debouncedSearchTerm: string;
  sortOption: string;
  recordTypeOption: string;
  pageNum: number;
}

export interface TransactionBulkFilterParams extends TransactionFilterSelection {
  dateRange: { start: string; end: string };
  searchTerm: string;
}

export function buildTransactionListFilters({
  dateRangeStart,
  dateRangeEnd,
  debouncedSearchTerm,
  selectedCategories,
  selectedAccounts,
  selectedLabelIds,
  excludedLabelIds,
  minAmount,
  maxAmount,
  sortOption,
  transferOption,
  debtOption,
  draftOption,
  recordTypeOption,
  categories,
  apiAccounts,
  pageNum,
}: TransactionListFilterParams): Record<string, string | number> {
  // Convert date-only format to ISO datetime for API
  const startDateTime = dateRangeStart ? new Date(dateRangeStart + 'T00:00:00').toISOString() : undefined;
  const endDateTime = dateRangeEnd ? new Date(dateRangeEnd + 'T23:59:59.999').toISOString() : undefined;

  const filters: Record<string, string | number> = {};
  if (startDateTime) filters['start_date'] = startDateTime;
  if (endDateTime) filters['end_date'] = endDateTime;

  // Fix 1: use debouncedSearchTerm so we only query once typing has settled
  if (debouncedSearchTerm) {
    filters['search'] = debouncedSearchTerm;
  }

  // Add category filter (use category IDs from selected category names)
  if (selectedCategories.length > 0 && categories.length > 0) {
    const categoryIds = categories
      .filter(cat => selectedCategories.includes(cat.name))
      .map(cat => cat.id);
    if (categoryIds.length > 0) {
      filters['category_ids'] = categoryIds.join(',');
    }
  }

  // Add account filter (use account IDs from selected account names)
  if (selectedAccounts.length > 0 && apiAccounts.length > 0) {
    const accountIds = apiAccounts
      .filter(acc => selectedAccounts.includes(acc.name))
      .map(acc => acc.id);
    if (accountIds.length > 0) {
      filters['account_ids'] = accountIds.join(',');
    }
  }

  // Add label filter (use label IDs directly)
  if (selectedLabelIds.length > 0) {
    filters['label_ids'] = selectedLabelIds.join(',');
  }

  // Add excluded label filter
  if (excludedLabelIds.length > 0) {
    filters['exclude_label_ids'] = excludedLabelIds.join(',');
  }

  // Add amount range filter
  if (minAmount > 0) {
    filters['min_amount'] = minAmount;
  }
  if (maxAmount < Infinity) {
    filters['max_amount'] = maxAmount;
  }

  // Add transfer option filter
  if (transferOption) {
    filters['transfer_option'] = transferOption;
  }

  // Add debt option filter
  if (debtOption) {
    filters['debt_option'] = debtOption;
  }

  // Add draft option filter
  if (draftOption) {
    filters['draft_option'] = draftOption;
  }
  // Add record type filter — an explicit type wins over the transfer/debt
  // toggles server-side, so only send it when narrowed beyond "all"
  if (recordTypeOption && recordTypeOption !== 'all') {
    filters['type'] = recordTypeOption;
  }

  // Add sort option - convert frontend format to API format
  if (sortOption) {
    switch (sortOption) {
      case 'timeDesc':
        filters['sort_by'] = 'date';
        filters['sort_order'] = 'desc';
        break;
      case 'timeAsc':
        filters['sort_by'] = 'date';
        filters['sort_order'] = 'asc';
        break;
      case 'amountDesc':
        filters['sort_by'] = 'amount';
        filters['sort_order'] = 'desc';
        break;
      case 'amountAsc':
        filters['sort_by'] = 'amount';
        filters['sort_order'] = 'asc';
        break;
      case 'absAmountDesc':
        filters['sort_by'] = 'abs_amount';
        filters['sort_order'] = 'desc';
        break;
      case 'absAmountAsc':
        filters['sort_by'] = 'abs_amount';
        filters['sort_order'] = 'asc';
        break;
    }
  }

  // Add pagination
  filters['page'] = pageNum;

  return filters;
}

export function buildTransactionBulkFilters({
  dateRange,
  searchTerm,
  selectedCategories,
  selectedAccounts,
  selectedLabelIds,
  excludedLabelIds,
  minAmount,
  maxAmount,
  transferOption,
  debtOption,
  draftOption,
  categories,
  apiAccounts,
}: TransactionBulkFilterParams): TransactionFilters {
  const startDateTime = dateRange.start ? new Date(dateRange.start + 'T00:00:00').toISOString() : undefined;
  const endDateTime = dateRange.end ? new Date(dateRange.end + 'T23:59:59.999').toISOString() : undefined;

  return {
    ...(startDateTime && { start_date: startDateTime }),
    ...(endDateTime && { end_date: endDateTime }),
    ...(searchTerm && { search: searchTerm }),
    ...(selectedCategories.length > 0 && categories.length > 0 && {
      category_ids: categories.filter(cat => selectedCategories.includes(cat.name)).map(cat => cat.id).join(',')
    }),
    ...(selectedAccounts.length > 0 && apiAccounts.length > 0 && {
      account_ids: apiAccounts.filter(acc => selectedAccounts.includes(acc.name)).map(acc => acc.id).join(',')
    }),
    ...(selectedLabelIds.length > 0 && { label_ids: selectedLabelIds.join(',') }),
    ...(excludedLabelIds.length > 0 && { exclude_label_ids: excludedLabelIds.join(',') }),
    ...(minAmount > 0 && { min_amount: minAmount }),
    ...(maxAmount < Infinity && { max_amount: maxAmount }),
    ...(transferOption && { transfer_option: transferOption }),
    ...(debtOption && { debt_option: debtOption }),
    ...(draftOption && { draft_option: draftOption })
  };
}
