import React from 'react';
import { FaChevronDown, FaChevronRight } from 'react-icons/fa';
import { Icon } from '@/utils/iconResolver';
import type { CategoryReport, IncomeExpenseReport } from '@/services/analyticsService';
import {
  amountPrefix,
  filterCategoriesBySearch,
  mobileCategoryDiff,
  mobileTotalDiff,
  sortCategories,
} from '@/lib/analytics/incomesExpensesReport';
import type { FormatReportAmount, ReportCategoryType, ReportSortOption } from './types';

interface ReportMobileListProps {
  reportData: IncomeExpenseReport;
  sortOption: ReportSortOption;
  searchTerm?: string | undefined;
  expandedCategories: Set<string>;
  onToggleCategory: (categoryId: string) => void;
  formatAmount: FormatReportAmount;
  onShowTransactions: (category: CategoryReport, periodIndex: number, event: React.MouseEvent) => void;
}

const BREAKDOWN_HEADER_STYLE = { fontSize: '11px', fontWeight: 600, color: '#6B7280', letterSpacing: '0.05em' } as const;
const DIFF_VS_PREV_STYLE = { fontSize: '11px', color: '#6B7280' } as const;

/**
 * Mobile (stacked) list of the Incomes & Expenses report. It always renders
 * current vs previous period only. The percentage rules intentionally differ
 * from the desktop table (see mobileCategoryDiff / mobileTotalDiff); markup,
 * classes and inline styles are kept literally from the original component.
 */
export function ReportMobileList({
  reportData,
  sortOption,
  searchTerm,
  expandedCategories,
  onToggleCategory,
  formatAmount,
  onShowTransactions,
}: ReportMobileListProps) {
  const search = searchTerm ?? '';
  const sortedIncomeCategories = sortCategories(filterCategoriesBySearch(reportData.incomeCategories, search), sortOption);
  const sortedExpenseCategories = sortCategories(filterCategoriesBySearch(reportData.expenseCategories, search), sortOption);

  const renderCategoryRow = (
    category: CategoryReport,
    type: ReportCategoryType,
    isChild = false,
  ) => {
    const hasChildren = category.hasSubItems && category.subItems && category.subItems.length > 0;
    const isExpanded = expandedCategories.has(category.id);
    const iconSize = '24px';

    const currentAmount = category.amounts[0] || 0;
    const prevAmount = category.amounts[1] || 0;
    const prefix = amountPrefix(type, currentAmount);

    const diff = mobileCategoryDiff(type, currentAmount, prevAmount);
    const diffNode = diff ? (
      <span
        className={`ms-1 ${diff.isPositive ? 'text-success' : 'text-danger'}`}
        style={{ fontSize: '11px', fontWeight: 600 }}
      >
        {diff.pct} <span className="text-muted" style={{ fontWeight: 400 }}>vs prev</span>
      </span>
    ) : null;

    return (
      <React.Fragment key={category.id}>
        <div
          className="d-flex align-items-center justify-content-between p-3 border-bottom bg-white mobile-cat-row flex-nowrap"
          onClick={() => hasChildren && onToggleCategory(category.id)}
          style={{ cursor: hasChildren ? 'pointer' : 'default', paddingLeft: isChild ? '2.5rem' : '1rem', gap: '8px' }}
        >
          <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ minWidth: 0 }}>
            {!isChild && hasChildren && (
              <span className="text-muted flex-shrink-0" style={{ fontSize: '0.75rem', width: '12px', textAlign: 'center' }}>
                {isExpanded ? <FaChevronDown /> : <FaChevronRight />}
              </span>
            )}
            <span
              className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
              style={{
                width: iconSize,
                height: iconSize,
                backgroundColor: category.color,
                color: '#fff',
                marginLeft: (!isChild && !hasChildren) ? '20px' : '0',
              }}
            >
              <Icon name={category.icon} size={10} />
            </span>
            <div className="d-flex flex-column text-truncate">
              <span className="text-truncate" style={{ fontSize: isChild ? '13px' : '14px', fontWeight: isChild ? 500 : 600, color: '#111827' }}>
                {category.name}
              </span>
              {!isChild && hasChildren && (
                <span className="text-truncate" style={{ fontSize: '11px', color: '#6B7280' }}>
                  {category.subItems?.length || 0} sub-categories
                </span>
              )}
            </div>
          </div>
          <div className="d-flex flex-column align-items-end flex-shrink-0" style={{ whiteSpace: 'nowrap' }}>
            <span
              style={{ fontSize: '13px', fontWeight: 600, color: '#374151', cursor: 'pointer', textDecoration: currentAmount !== 0 ? 'underline dotted' : 'none' }}
              onClick={(e) => {
                if (currentAmount !== 0) onShowTransactions(category, 0, e);
              }}
            >
              {prefix}{formatAmount(Math.abs(currentAmount))}
            </span>
            {diffNode}
          </div>
        </div>
        {hasChildren && isExpanded && (() => {
          const sortedSubs = sortCategories(category.subItems ?? [], sortOption);
          return sortedSubs.map((subItem) => renderCategoryRow(subItem, type, true));
        })()}
      </React.Fragment>
    );
  };

  const renderTotalDiff = (type: ReportCategoryType) => {
    const totals = type === 'income' ? reportData.totalIncomes : reportData.totalExpenses;
    const diff = mobileTotalDiff(type, totals[0] || 0, totals[1] || 0);
    if (!diff) return null;
    return (
      <div className="d-flex align-items-center flex-wrap gap-1 mt-1">
        <span style={{ fontSize: '12px', color: diff.isPositive ? '#059669' : '#DC2626', fontWeight: 600 }}>
          {diff.pct}
        </span>
        <span style={DIFF_VS_PREV_STYLE}>vs prev</span>
      </div>
    );
  };

  return (
    <div className="d-flex flex-column mb-4 rounded border overflow-hidden shadow-sm">
      <div className="px-3 py-2 bg-light border-bottom text-uppercase" style={BREAKDOWN_HEADER_STYLE}>
        Income Breakdown
      </div>
      <div className="bg-white p-3 border-bottom">
        <div className="d-flex flex-column p-3 rounded w-100" style={{ backgroundColor: '#ECFDF5', border: '1px solid #D1FAE5' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#065F46', marginBottom: '4px' }}>Total Income</span>
          <span className="text-truncate" style={{ fontSize: '16px', fontWeight: 700, color: '#059669', whiteSpace: 'nowrap' }}>
            {(() => {
              const total = reportData.totalIncomes[0] || 0;
              return `${total < 0 ? '-' : ''}${formatAmount(Math.abs(total))}`;
            })()}
          </span>
          {renderTotalDiff('income')}
        </div>
      </div>
      <div className="d-flex flex-column bg-white">
        {sortedIncomeCategories.map((category) => renderCategoryRow(category, 'income'))}
      </div>

      <div className="px-3 py-2 bg-light border-bottom border-top text-uppercase" style={BREAKDOWN_HEADER_STYLE}>
        Expense Breakdown
      </div>
      <div className="bg-white p-3 border-bottom">
        <div className="d-flex flex-column p-3 rounded w-100" style={{ backgroundColor: '#FEF2F2', border: '1px solid #FEE2E2' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#991B1B', marginBottom: '4px' }}>Total Expense</span>
          <span className="text-truncate" style={{ fontSize: '16px', fontWeight: 700, color: '#DC2626', whiteSpace: 'nowrap' }}>
            {(() => {
              const total = reportData.totalExpenses[0] || 0;
              return `${total >= 0 ? '-' : '+'}${formatAmount(Math.abs(total))}`;
            })()}
          </span>
          {renderTotalDiff('expense')}
        </div>
      </div>
      <div className="d-flex flex-column bg-white" style={{ borderBottom: 'none' }}>
        {sortedExpenseCategories.map((category) => renderCategoryRow(category, 'expense'))}
      </div>
    </div>
  );
}
