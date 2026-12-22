import React from 'react';
import { Table } from 'react-bootstrap';
import { FaListUl, FaChevronDown, FaChevronRight } from 'react-icons/fa';
import { Icon } from '@/utils/iconResolver';
import type { CategoryReport, IncomeExpenseReport } from '@/services/analyticsService';
import {
  amountPrefix,
  averageOf,
  desktopAmountClassName,
  filterCategoriesBySearch,
  formatPercentageDiff,
  getDisplayName,
  marginsOf,
  sortCategories,
} from '@/lib/analytics/incomesExpensesReport';
import type { FormatReportAmount, ReportCategoryType, ReportSortOption } from './types';

interface ReportTableProps {
  reportData: IncomeExpenseReport;
  /** Column headers of the loaded report (data.monthNames). */
  monthNames: string[];
  sortOption: ReportSortOption;
  searchTerm?: string | undefined;
  expandedCategories: Set<string>;
  onToggleCategory: (categoryId: string) => void;
  showPercentageDiff: boolean;
  showAverageColumn: boolean;
  formatAmount: FormatReportAmount;
  onShowTransactions: (category: CategoryReport, periodIndex: number, event: React.MouseEvent) => void;
  /** Wrapper measured by the parent's ResizeObserver (horizontal fit / sticky header). */
  scrollWrapRef: React.Ref<HTMLDivElement>;
}

/**
 * Desktop table of the Incomes & Expenses report. Markup, classes and inline
 * styles are kept literally from the original single-file component.
 */
export function ReportTable({
  reportData,
  monthNames,
  sortOption,
  searchTerm,
  expandedCategories,
  onToggleCategory,
  showPercentageDiff,
  showAverageColumn,
  formatAmount,
  onShowTransactions,
  scrollWrapRef,
}: ReportTableProps) {
  const search = searchTerm ?? '';
  const sortedIncomeCategories = sortCategories(filterCategoriesBySearch(reportData.incomeCategories, search), sortOption);
  const sortedExpenseCategories = sortCategories(filterCategoriesBySearch(reportData.expenseCategories, search), sortOption);

  const now = new Date();

  const renderCategoryRow = (
    category: CategoryReport,
    type: ReportCategoryType,
    isChild = false,
  ) => {
    const hasChildren = category.hasSubItems && category.subItems && category.subItems.length > 0;
    const isExpanded = expandedCategories.has(category.id);
    const iconSize = isChild ? 20 : 24;

    return (
      <React.Fragment key={category.id}>
        <tr
          className={`${hasChildren ? 'parent-row' : ''} ${isChild ? 'child-row' : ''}`}
          onClick={() => hasChildren && onToggleCategory(category.id)}
          style={{ cursor: hasChildren ? 'pointer' : 'default' }}
        >
          <td>
            <div className="d-flex align-items-center gap-2" style={{ paddingLeft: isChild ? '2rem' : 0 }}>
              {hasChildren && (
                <span className="text-muted" style={{ fontSize: '0.875rem' }}>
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
                }}
              >
                <Icon name={category.icon} size={isChild ? 10 : 12} />
              </span>
              <span>{category.name}</span>
            </div>
          </td>
          {category.amounts.map((amount, monthIndex) => (
            <td key={monthIndex} className="text-end">
              <span className="d-inline-flex align-items-center gap-1">
                {amount > 0 && (
                  <FaListUl
                    className="text-muted"
                    style={{ fontSize: '0.875rem', cursor: 'pointer' }}
                    title="View transactions"
                    onClick={(e) => onShowTransactions(category, monthIndex, e)}
                  />
                )}
                <span className={desktopAmountClassName(type, amount)}>
                  {amountPrefix(type, amount)}
                  {formatAmount(Math.abs(amount))}
                </span>
                {monthIndex === 0 && (() => {
                  const pctDiff = formatPercentageDiff(category.amounts[0] || 0, category.amounts[1] || 0, showPercentageDiff);
                  if (pctDiff) {
                    const isPositive = pctDiff.startsWith('+');
                    return (
                      <small className={`ms-1 ${isPositive ? 'text-success' : 'text-danger'}`}>
                        ({pctDiff})
                      </small>
                    );
                  }
                  return null;
                })()}
              </span>
            </td>
          ))}
          {showAverageColumn && (
            <td className="text-end">
              {(() => {
                const avg = averageOf(category.amounts);
                return <>{amountPrefix(type, avg)}{formatAmount(Math.abs(avg))}</>;
              })()}
            </td>
          )}
        </tr>
        {hasChildren && isExpanded && (() => {
          const sortedSubs = sortCategories(category.subItems ?? [], sortOption);
          return sortedSubs.map((subItem) => renderCategoryRow(subItem, type, true));
        })()}
      </React.Fragment>
    );
  };

  return (
    <div className="table-sticky-scroll" ref={scrollWrapRef}>
      <Table bordered hover>
        <thead>
          <tr>
            <th style={{ width: '30%' }}></th>
            {monthNames.map((name, idx) => (
              <th key={idx} className="text-center">{getDisplayName(name, now)}</th>
            ))}
            {showAverageColumn && (
              <th className="text-center">Average</th>
            )}
          </tr>
        </thead>
        <tbody>
          {/* Margin Row */}
          <tr className="margin-row">
            <td><strong>Net Margin</strong></td>
            {reportData.totalIncomes.map((income, i) => {
              const expense = reportData.totalExpenses[i] || 0;
              const margin = income - expense;
              const isPositive = margin >= 0;
              return (
                <td key={i} className="text-end" style={{ color: isPositive ? '#198754' : '#dc3545' }}>
                  {formatAmount(margin)}
                </td>
              );
            })}
            {showAverageColumn && (() => {
              const margins = marginsOf(reportData);
              const avg = averageOf(margins);
              return (
                <td className="text-end" style={{ color: avg >= 0 ? '#198754' : '#dc3545' }}>
                  {formatAmount(avg)}
                </td>
              );
            })()}
          </tr>

          <tr className="total-row">
            <td><strong>Total Income</strong></td>
            {reportData.totalIncomes.map((total, idx) => (
              <td key={idx} className="text-end total-income">
                {total < 0 ? '-' : ''}{formatAmount(Math.abs(total))}
              </td>
            ))}
            {showAverageColumn && (() => {
              const avg = averageOf(reportData.totalIncomes);
              return (
                <td className="text-end total-income">
                  {avg < 0 ? '-' : ''}{formatAmount(Math.abs(avg))}
                </td>
              );
            })()}
          </tr>

          {sortedIncomeCategories.map((category) => renderCategoryRow(category, 'income'))}

          <tr>
            <td colSpan={monthNames.length + (showAverageColumn ? 2 : 1)} style={{ height: '1rem', padding: 0, border: 'none' }}></td>
          </tr>

          <tr className="total-row">
            <td><strong>Total Expense</strong></td>
            {reportData.totalExpenses.map((total, idx) => (
              <td key={idx} className="text-end total-expense">
                {total >= 0 ? '-' : '+'}{formatAmount(Math.abs(total))}
              </td>
            ))}
            {showAverageColumn && (() => {
              const avg = averageOf(reportData.totalExpenses);
              return (
                <td className="text-end total-expense">
                  {avg >= 0 ? '-' : '+'}{formatAmount(Math.abs(avg))}
                </td>
              );
            })()}
          </tr>

          {sortedExpenseCategories.map((category) => renderCategoryRow(category, 'expense'))}
        </tbody>
      </Table>
    </div>
  );
}
