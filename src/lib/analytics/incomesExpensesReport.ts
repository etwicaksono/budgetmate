/**
 * Pure helpers of the Incomes & Expenses report.
 *
 * Extracted verbatim from `src/components/analytics/IncomesExpensesReport.tsx`
 * (backlog #8/#13) without behaviour changes. Several behaviours below are
 * deliberate quirks of the original component and are pinned by tests in
 * `__tests__/incomesExpensesReport.test.ts`; do not "fix" them as part of a
 * refactor:
 *  - `absAmountAsc` / `absAmountDesc` sort by NAME, not by amount;
 *  - the desktop percentage divides by the SIGNED previous value, the mobile
 *    one by |previous|, and a mobile category with previous 0 shows "+100%";
 *  - the mobile total income / total expense success rules differ;
 *  - the search filter only looks at the parent and its immediate children;
 *  - the month period range calls setMonth() before setDate(1), so a day-31
 *    start date overflows into the following month;
 *  - the custom fallback end time is 23:59:59 without milliseconds.
 */
import type { CategoryReport, IncomeExpenseReport } from '@/services/analyticsService';

export type PeriodType = 'month' | 'week' | 'year' | 'custom';
export type ReportCategoryType = 'income' | 'expense';
export type ReportSortOption =
  | 'timeAsc'
  | 'timeDesc'
  | 'amountAsc'
  | 'amountDesc'
  | 'absAmountAsc'
  | 'absAmountDesc';

/** Category (and all its descendants) drilled down from a report cell. */
export interface SelectedCategory {
  id: string;
  ids: string[];
  name: string;
  monthType: 'current' | 'previous';
  monthName: string;
  monthStartDate: string;
  monthEndDate: string;
  accountIds?: string[];
  labelIds?: string[];
  excludedLabelIds?: string[] | undefined;
}

export interface SignedPercentage {
  pct: string;
  isPositive: boolean;
}

// Amounts are only shown with decimals when they actually carry a fractional
// part; anything that rounds to a whole unit stays free of ",00" noise.
export const DECIMAL_DIGITS = 2;
export const ROUNDING_TOLERANCE = 0.5 / 10 ** DECIMAL_DIGITS;

export const hasVisibleDecimals = (value: number): boolean =>
  Math.abs(value - Math.round(value)) >= ROUNDING_TOLERANCE;

// A category can expand only when the server flagged it AND it has children.
export const hasExpandableChildren = (category: CategoryReport): boolean =>
  Boolean(category.hasSubItems && category.subItems && category.subItems.length > 0);

// Parent categories that can expand into sub-categories — drives the toolbar's
// Expand/Collapse All toggle (same pattern as the budget page toolbar). Only
// flagged parents are recursed into; `hasExpandableChildren` decides.
export function collectExpandableCategoryIds(
  reportData: Pick<IncomeExpenseReport, 'incomeCategories' | 'expenseCategories'> | null
): Set<string> {
  const ids = new Set<string>();
  const collect = (categories: CategoryReport[]) => {
    categories.forEach((category) => {
      if (hasExpandableChildren(category)) {
        ids.add(category.id);
        collect(category.subItems ?? []);
      }
    });
  };
  collect(reportData?.incomeCategories ?? []);
  collect(reportData?.expenseCategories ?? []);
  return ids;
}

// Every descendant id, independent of the expandable flag (the modal must
// query the whole subtree).
export function collectCategoryIds(category: CategoryReport): string[] {
  const ids = [category.id];
  if (category.subItems && category.subItems.length > 0) {
    category.subItems.forEach((child) => {
      ids.push(...collectCategoryIds(child));
    });
  }
  return ids;
}

// Time sorts keep the server order (and the array identity); amount sorts
// compare |amounts[0]|; the "absAmount*" options sort by name (original quirk).
export function sortCategories(
  categories: CategoryReport[],
  sortOption: ReportSortOption
): CategoryReport[] {
  if (sortOption === 'timeDesc' || sortOption === 'timeAsc') return categories;

  return [...categories].sort((a, b) => {
    const aAmount = Math.abs(a.amounts[0] ?? 0);
    const bAmount = Math.abs(b.amounts[0] ?? 0);

    if (sortOption === 'amountAsc') return aAmount - bAmount;
    if (sortOption === 'amountDesc') return bAmount - aAmount;
    if (sortOption === 'absAmountAsc') return a.name.localeCompare(b.name);
    if (sortOption === 'absAmountDesc') return b.name.localeCompare(a.name);
    return 0;
  });
}

// Filter categories by search term: matches the parent name (keeping ALL its
// children) or any immediate child name (cloning the parent with only the
// matching children). Grandchildren are NOT searched.
export function filterCategoriesBySearch(categories: CategoryReport[], term: string): CategoryReport[] {
  if (!term || !term.trim()) return categories;
  const lower = term.toLowerCase().trim();
  return categories.reduce((acc: CategoryReport[], cat) => {
    const nameMatches = cat.name.toLowerCase().includes(lower);
    const matchingSubs = cat.subItems?.filter(sub => sub.name.toLowerCase().includes(lower)) ?? [];
    if (nameMatches) {
      acc.push(cat);
    } else if (matchingSubs.length > 0) {
      acc.push({ ...cat, subItems: matchingSubs, hasSubItems: true });
    }
    return acc;
  }, []);
}

// Desktop: (current - previous) / previous * 100 on the SIGNED previous value.
export function formatPercentageDiff(current: number, previous: number, show: boolean): string | null {
  if (!show || previous === 0) return null;
  return formatSignedPercentage(((current - previous) / previous) * 100);
}

export const formatSignedPercentage = (diff: number): string => (diff >= 0 ? `+${diff.toFixed(1)}%` : `${diff.toFixed(1)}%`);

// Arithmetic mean across the displayed period columns.
export function averageOf(values: number[] | undefined): number {
  if (!values || values.length === 0) return 0;
  return values.reduce((sum, value) => sum + (value || 0), 0) / values.length;
}

// Income minus expense per period; a missing expense counts as 0.
export function marginsOf(reportData: Pick<IncomeExpenseReport, 'totalIncomes' | 'totalExpenses'>): number[] {
  return reportData.totalIncomes.map((income, i) => income - (reportData.totalExpenses[i] || 0));
}

// Sign prefix: expenses are shown negated ("-" for a positive amount, "+" for
// a negative one); incomes only mark negative amounts.
export function amountPrefix(type: ReportCategoryType, amount: number): string {
  if (type === 'expense') return amount >= 0 ? '-' : '+';
  return amount < 0 ? '-' : '';
}

// Desktop colour class: negative amounts (including -0) of an income are
// "danger", of an expense "success".
export function desktopAmountClassName(type: ReportCategoryType, amount: number): string {
  if (!(Object.is(amount, -0) || amount < 0)) return '';
  return type === 'income' ? 'text-danger' : 'text-success';
}

// Mobile category diff: previous 0 with a non-zero current is always "+100%"
// (success, for both types); otherwise (current - previous) / |previous|.
export function mobileCategoryDiff(type: ReportCategoryType, currentAmount: number, prevAmount: number): SignedPercentage | null {
  if (prevAmount === 0) {
    return currentAmount !== 0 ? { pct: '+100%', isPositive: true } : null;
  }
  const diff = ((currentAmount - prevAmount) / Math.abs(prevAmount)) * 100;
  return { pct: formatSignedPercentage(diff), isPositive: type === 'income' ? diff >= 0 : diff < 0 };
}

// Mobile total diff. The two totals deliberately differ (original behaviour):
//  - income divides by the SIGNED previous total and treats diff >= 0 as good;
//  - expense divides by |previous| and treats diff <= 0 as good.
export function mobileTotalDiff(type: ReportCategoryType, currentAmount: number, prevAmount: number): SignedPercentage | null {
  if (prevAmount === 0) return null;
  if (type === 'income') {
    const diff = ((currentAmount - prevAmount) / prevAmount) * 100;
    return { pct: formatSignedPercentage(diff), isPositive: diff >= 0 };
  }
  const diff = ((currentAmount - prevAmount) / Math.abs(prevAmount)) * 100;
  return { pct: formatSignedPercentage(diff), isPositive: diff <= 0 };
}

export interface PeriodRangeOptions {
  startDate?: string | undefined;
  endDate?: string | undefined;
  numberOfColumns?: number | undefined;
}

/**
 * Date range of the period at `periodIndex` (0 = current, then backwards).
 * `now` is injected so the helper is pure. Local-time Date arithmetic is kept
 * exactly as in the original component.
 */
export function getPeriodRange(
  periodType: PeriodType,
  periodIndex: number,
  { startDate, endDate, numberOfColumns = 2 }: PeriodRangeOptions,
  now: Date = new Date()
): { start: Date; end: Date } {
  if (periodType === 'month') {
    const baseDate = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const periodStart = new Date(baseDate);
    periodStart.setMonth(periodStart.getMonth() - periodIndex);
    periodStart.setDate(1);
    const periodEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start: periodStart, end: periodEnd };
  }

  if (periodType === 'week') {
    const baseDate = startDate ? new Date(startDate) : now;
    const dayOfWeek = baseDate.getDay();
    const monday = new Date(baseDate);
    monday.setDate(baseDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    monday.setHours(0, 0, 0, 0);

    const periodStart = new Date(monday);
    periodStart.setDate(monday.getDate() - (periodIndex * 7));
    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + 6);
    periodEnd.setHours(23, 59, 59, 999);
    return { start: periodStart, end: periodEnd };
  }

  if (periodType === 'year') {
    const baseYear = startDate ? new Date(startDate).getFullYear() : now.getFullYear();
    const year = baseYear - periodIndex;
    return { start: new Date(year, 0, 1, 0, 0, 0), end: new Date(year, 11, 31, 23, 59, 59, 999) };
  }

  // custom (the fallback end time carries no milliseconds on purpose)
  const customStart = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
  const customEnd = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const totalDays = Math.ceil((customEnd.getTime() - customStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const daysPerPeriod = Math.max(1, Math.ceil(totalDays / numberOfColumns));

  const periodStart = new Date(customStart);
  periodStart.setDate(customStart.getDate() - (periodIndex * daysPerPeriod));
  const periodEnd = new Date(periodStart);
  periodEnd.setDate(periodStart.getDate() + daysPerPeriod - 1);
  periodEnd.setHours(23, 59, 59, 999);
  return { start: periodStart, end: periodEnd };
}

export interface SelectedCategoryOptions extends PeriodRangeOptions {
  category: CategoryReport;
  periodIndex: number;
  periodType: PeriodType;
  monthNames: string[];
  selectedAccounts?: string[] | undefined;
  selectedLabelIds?: string[] | undefined;
  excludedLabelIds?: string[] | undefined;
  now?: Date | undefined;
}

// Payload of the drill-down modal for a category/period cell. The optional id
// lists are only present when non-empty; the dates are ISO strings.
export function buildSelectedCategory({
  category,
  periodIndex,
  periodType,
  monthNames,
  startDate,
  endDate,
  numberOfColumns,
  selectedAccounts,
  selectedLabelIds,
  excludedLabelIds,
  now,
}: SelectedCategoryOptions): SelectedCategory {
  const { start, end } = getPeriodRange(periodType, periodIndex, { startDate, endDate, numberOfColumns }, now);

  return {
    id: category.id,
    ids: collectCategoryIds(category),
    name: category.name,
    monthType: periodIndex === 0 ? 'current' : 'previous',
    monthName: monthNames[periodIndex] || '',
    monthStartDate: start.toISOString(),
    monthEndDate: end.toISOString(),
    ...(selectedAccounts && selectedAccounts.length > 0 && { accountIds: selectedAccounts }),
    ...(selectedLabelIds && selectedLabelIds.length > 0 && { labelIds: selectedLabelIds }),
    ...(excludedLabelIds && excludedLabelIds.length > 0 && { excludedLabelIds }),
  };
}

// Column header: the current month (long or short default-locale name, with
// or without the year) is shown as "This Month"; other names are untouched.
export function getDisplayName(name: string, now: Date = new Date()): string {
  const currentLong = now.toLocaleString('default', { month: 'long' });
  const currentShort = now.toLocaleString('default', { month: 'short' });
  const currentYear = now.getFullYear();
  if (name === currentLong || name === currentShort || name === `${currentLong} ${currentYear}` || name === `${currentShort} ${currentYear}`) {
    return 'This Month';
  }
  return name;
}
