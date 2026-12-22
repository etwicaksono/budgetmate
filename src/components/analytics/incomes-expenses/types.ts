/**
 * Shared types of the Incomes & Expenses report views.
 *
 * The behavioural types live with the pure helpers so the UI layer and the
 * helpers cannot drift apart; this barrel only re-exports them.
 */
export type {
  PeriodType,
  ReportCategoryType,
  ReportSortOption,
  SelectedCategory,
} from '@/lib/analytics/incomesExpensesReport';

/** Currency formatter of the report (whole amounts plain, fractional ones with decimals). */
export type FormatReportAmount = (value: number) => string;
