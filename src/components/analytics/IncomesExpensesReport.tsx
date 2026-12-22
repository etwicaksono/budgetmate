'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { Card, Placeholder } from 'react-bootstrap';
import { type CategoryReport } from '@/services/analyticsService';
import { useFormattedCurrency } from '@/hooks/useFormattedCurrency';
import { useIncomeExpenseData } from '@/hooks/useIncomeExpenseData';
import type { SortValue } from '@/hooks/useFilterData';
import CategoryTransactionsModal from './CategoryTransactionsModal';
import { AnalyticsToolbar } from './AnalyticsToolbar';
import { ReportTable } from './incomes-expenses/ReportTable';
import { ReportMobileList } from './incomes-expenses/ReportMobileList';
import { ReportSettingsDropdown } from './incomes-expenses/ReportSettingsDropdown';
import { REPORT_STYLES } from './incomes-expenses/reportStyles';
import { useReportViewState } from './incomes-expenses/useReportViewState';
import type { PeriodType } from './incomes-expenses/types';
import { DECIMAL_DIGITS, buildSelectedCategory, hasVisibleDecimals } from '@/lib/analytics/incomesExpensesReport';


interface IncomesExpensesReportProps {
  startDate?: string;
  endDate?: string;
  periodType?: PeriodType;
  selectedCategories?: string[];
  selectedAccounts?: string[];
  searchTerm?: string;
  onSearchTermChange?: (value: string) => void;
  minAmount?: number;
  maxAmount?: number;
  transferOption?: string;
  debtOption?: string;
  draftOption?: string;
  selectedLabelIds?: string[];
  excludedLabelIds?: string[];
  sortOption?: SortValue;
  onSortOptionChange?: (value: SortValue) => void;
  numberOfColumns?: number;
  onNumberOfColumnsChange?: (val: number) => void;
}

/**
 * Incomes & Expenses report (parent orchestration).
 *
 * The report loads its data, owns the layout effects (sticky header fit,
 * silent refresh) and wires the extracted views:
 *  - `useReportViewState`  — expand / settings / modal state,
 *  - `ReportTable`         — desktop table,
 *  - `ReportMobileList`   — mobile list,
 *  - `ReportSettingsDropdown` — settings,
 *  - `src/lib/analytics/incomesExpensesReport.ts` — pure calculations.
 */
const IncomesExpensesReport: React.FC<IncomesExpensesReportProps> = ({
  startDate,
  endDate,
  periodType = 'month',
  selectedCategories,
  selectedAccounts,
  searchTerm,
  onSearchTermChange,
  minAmount,
  maxAmount,
  transferOption,
  debtOption,
  draftOption,
  selectedLabelIds,
  excludedLabelIds,
  sortOption: externalSortOption = 'timeDesc',
  onSortOptionChange,
  numberOfColumns = 2,
  onNumberOfColumnsChange,
}) => {
  const { formatCurrency } = useFormattedCurrency();

  // Keeps whole amounts unchanged while restoring decimals for fractional ones.
  const formatAmount = useCallback(
    (value: number) =>
      hasVisibleDecimals(value)
        ? formatCurrency(value, { forceDecimals: DECIMAL_DIGITS })
        : formatCurrency(value),
    [formatCurrency]
  );

  const { data, loading, error, refresh } = useIncomeExpenseData({
    startDate,
    endDate,
    periodType,
    selectedCategories,
    selectedAccounts,
    searchTerm,
    minAmount,
    maxAmount,
    transferOption,
    debtOption,
    draftOption,
    selectedLabelIds,
    excludedLabelIds,
    numberOfColumns,
  });

  const reportData = data ?? null;

  const {
    expandedCategories,
    showModal,
    selectedCategory,
    showPercentageDiff,
    setShowPercentageDiff,
    showAverageColumn,
    setShowAverageColumn,
    showSettingsDropdown,
    setShowSettingsDropdown,
    hasExpandableCategories,
    isAllCollapsed,
    handleExpandAll,
    handleCollapseAll,
    toggleCategory,
    openCategoryModal,
    handleCloseModal,
  } = useReportViewState(reportData);

  // Desktop table: keep the column header (month names) pinned below the navbar
  // while the page scrolls. Bootstrap's `.table-responsive` wrapper would make the
  // table its own scroll container and break a viewport-sticky header, so the
  // wrapper only turns horizontally scrollable when the table is actually wider
  // than its container (measured after render and re-checked on resize).
  const tableScrollWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tableScrollWrapRef.current;
    if (!el) return;
    const table = el.querySelector('table');
    if (!table) return;

    const updateHorizontalFit = () => {
      const fits = table.scrollWidth <= el.clientWidth + 1;
      if (fits) el.setAttribute('data-h-fit', '');
      else el.removeAttribute('data-h-fit');
    };

    updateHorizontalFit();
    const observer = new ResizeObserver(updateHorizontalFit);
    observer.observe(el);
    observer.observe(table);
    return () => observer.disconnect();
  }, [loading, reportData, numberOfColumns, showAverageColumn]);

  // After a transaction is edited elsewhere (e.g. the drill-down modal), silently
  // refresh the aggregates. The save is applied optimistically then persisted in
  // the background, so wait briefly; the refresh does not toggle the loading
  // placeholder, so the table is updated in place instead of remounting whole.
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const scheduleSilentRefresh = () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(() => {
        void refresh();
      }, 900);
    };

    window.addEventListener('transaction-updated', scheduleSilentRefresh);
    return () => {
      window.removeEventListener('transaction-updated', scheduleSilentRefresh);
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, [refresh]);

  const handleShowTransactions = (
    category: CategoryReport,
    periodIndex: number,
    event: React.MouseEvent,
  ) => {
    event.stopPropagation();
    openCategoryModal(
      buildSelectedCategory({
        category,
        periodIndex,
        periodType,
        monthNames: data?.monthNames || [],
        startDate,
        endDate,
        numberOfColumns,
        selectedAccounts,
        selectedLabelIds,
        excludedLabelIds,
      })
    );
  };

  if (loading) {
    return (
      <div>
        <Placeholder animation="glow" className="mb-4">
          <Placeholder xs={4} style={{ height: '2rem' }} />
        </Placeholder>
        <Card className="mb-4" style={{ height: 350 }}>
          <Card.Body>
            <Placeholder animation="glow" className="h-100 d-flex align-items-center justify-content-center">
              <div className="text-muted">Loading report...</div>
            </Placeholder>
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="alert alert-danger" role="alert">
        {error ?? 'Failed to load report'}
      </div>
    );
  }

  return (
    <div className="incomes-expenses-report">
      <style>{REPORT_STYLES}</style>

      {onSearchTermChange && onSortOptionChange && (
        <AnalyticsToolbar
          searchTerm={searchTerm ?? ''}
          onSearchTermChange={onSearchTermChange}
          sortOption={externalSortOption}
          onSortOptionChange={onSortOptionChange}
          {...(hasExpandableCategories && {
            isAllCollapsed,
            onExpandAll: handleExpandAll,
            onCollapseAll: handleCollapseAll,
          })}
          rightSlot={
            <ReportSettingsDropdown
              show={showSettingsDropdown}
              onToggle={setShowSettingsDropdown}
              numberOfColumns={numberOfColumns}
              onNumberOfColumnsChange={onNumberOfColumnsChange}
              showPercentageDiff={showPercentageDiff}
              onShowPercentageDiffChange={setShowPercentageDiff}
              showAverageColumn={showAverageColumn}
              onShowAverageColumnChange={setShowAverageColumn}
            />
          }
        />
      )}

      <div className="d-none d-md-block">
        <ReportTable
          reportData={reportData}
          monthNames={data?.monthNames || []}
          sortOption={externalSortOption}
          searchTerm={searchTerm}
          expandedCategories={expandedCategories}
          onToggleCategory={toggleCategory}
          showPercentageDiff={showPercentageDiff}
          showAverageColumn={showAverageColumn}
          formatAmount={formatAmount}
          onShowTransactions={handleShowTransactions}
          scrollWrapRef={tableScrollWrapRef}
        />
      </div>
      <div className="d-md-none">
        <ReportMobileList
          reportData={reportData}
          sortOption={externalSortOption}
          searchTerm={searchTerm}
          expandedCategories={expandedCategories}
          onToggleCategory={toggleCategory}
          formatAmount={formatAmount}
          onShowTransactions={handleShowTransactions}
        />
      </div>

      {selectedCategory && (
        <CategoryTransactionsModal
          show={showModal}
          onHide={handleCloseModal}
          categoryIds={selectedCategory.ids}
          categoryName={selectedCategory.name}
          monthType={selectedCategory.monthType}
          monthName={selectedCategory.monthName}
          startDate={selectedCategory.monthStartDate}
          endDate={selectedCategory.monthEndDate}
          {...(selectedCategory.accountIds ? { accountIds: selectedCategory.accountIds } : {})}
          {...(selectedCategory.labelIds ? { selectedLabelIds: selectedCategory.labelIds } : {})}
          {...(selectedCategory.excludedLabelIds ? { excludedLabelIds: selectedCategory.excludedLabelIds } : {})}
        />
      )}
    </div>
  );
};

export default IncomesExpensesReport;
