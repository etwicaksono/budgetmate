/**
 * Query parameters shared by the dashboard widgets.
 *
 * Extracted verbatim from the memos and fetch callbacks in
 * `app/(app)/dashboard/page.tsx`. The page keeps the memos, the id lookups
 * and the `useNetWorth` wiring; these helpers only build the objects.
 */

export interface DashboardWidgetFilters {
  account_ids?: string;
  category_ids?: string;
  label_ids?: string;
  exclude_label_ids?: string;
  draft_option?: string;
}

export interface DashboardBudgetFilters {
  account_ids?: string;
  category_ids?: string;
  drafts?: string;
}

export interface DashboardDateFilters {
  start_date?: string;
  end_date?: string;
}

interface WidgetFilterParams {
  /** Comma-separated id params, already joined by the page. */
  accountIdsParam: string;
  categoryIdsParam: string;
  labelIdsParam: string;
  excludeLabelIdsParam: string;
  draftOption: string;
}

interface BudgetFilterParams {
  accountIdsParam: string;
  categoryIdsParam: string;
  draftOption: string;
}

/**
 * The analytics and transactions routes share these param names and both
 * default to excluding drafts, so one object covers all four widgets.
 */
export function buildWidgetFilters({
  accountIdsParam,
  categoryIdsParam,
  labelIdsParam,
  excludeLabelIdsParam,
  draftOption,
}: WidgetFilterParams): DashboardWidgetFilters {
  const filters: DashboardWidgetFilters = {};
  if (accountIdsParam) filters.account_ids = accountIdsParam;
  if (categoryIdsParam) filters.category_ids = categoryIdsParam;
  if (labelIdsParam) filters.label_ids = labelIdsParam;
  if (excludeLabelIdsParam) filters.exclude_label_ids = excludeLabelIdsParam;
  if (draftOption !== 'exclude') filters.draft_option = draftOption;
  return filters;
}

/** Budget Status aggregates by category, so labels cannot be applied there. */
export function buildBudgetFilters({
  accountIdsParam,
  categoryIdsParam,
  draftOption,
}: BudgetFilterParams): DashboardBudgetFilters {
  const filters: DashboardBudgetFilters = {
    drafts: draftOption,
  };
  if (accountIdsParam) filters.account_ids = accountIdsParam;
  if (categoryIdsParam) filters.category_ids = categoryIdsParam;
  return filters;
}

/** Date-only range from period navigation expanded to local start/end of day. */
export function buildDashboardDateFilters(dateRangeStart: string, dateRangeEnd: string): DashboardDateFilters {
  const startDateTime = dateRangeStart ? new Date(dateRangeStart + 'T00:00:00').toISOString() : undefined;
  const endDateTime = dateRangeEnd ? new Date(dateRangeEnd + 'T23:59:59.999').toISOString() : undefined;

  const dateFilters: DashboardDateFilters = {};
  if (startDateTime) dateFilters.start_date = startDateTime;
  if (endDateTime) dateFilters.end_date = endDateTime;
  return dateFilters;
}
