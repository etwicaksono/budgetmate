'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Container, Row, Col, ListGroup, Button, Form } from 'react-bootstrap';
import { FaGift, FaListUl, FaFilter, FaTable } from 'react-icons/fa';
import * as FaIcons from 'react-icons/fa';
import { categoryService, Category } from '@/services/categoryService';
import { budgetService, CategoryBudget } from '@/services/budgetService';
import { accountService } from '@/services/accountService';
import type { Account } from '@/services/accountService';
import { labelService, type Label } from '@/services/labelService';
import { BudgetConfigModal } from '@/components/budgets/BudgetConfigModal';
import CategoryTransactionsModal from '@/components/analytics/CategoryTransactionsModal';
import PeriodNavigation, { PeriodNavigationProvider, usePeriodNavigation } from '@/components/period/PeriodNavigation';
import MonthYearSelector from '@/components/period/MonthYearSelector';
import { FaSortAlphaDown, FaSortAlphaUpAlt, FaSortAmountDown, FaSortAmountUp } from 'react-icons/fa';
import type { SortOption } from '@/components/common/SortDropdown';
import { useFormattedCurrency } from '@/hooks/useFormattedCurrency';
import { useSavedFilters } from '@/hooks/useSavedFilters';
import { useStickyPeriodNavigation } from '@/hooks/useStickyPeriodNavigation';
import { SavedFilterContext } from '@prisma/client';
import type { DraftOption, SortValue } from '@/hooks/useFilterData';
import { BudgetFilterSidebar } from './_components/BudgetFilterSidebar';
import { BudgetToolbar } from './_components/BudgetToolbar';
import { BudgetTableMode } from './_components/BudgetTableMode';
import { renderBudgetListSkeleton, renderSummaryBar, renderSummaryBarSkeleton } from './_components/BudgetSummaryBar';
import { renderBudgetItem } from './_components/BudgetListItem';
import { CombinedBudgetItem } from './types';
import {
  buildBudgetListItems,
  buildCombinedBudgetData,
  collectCategoryIds as collectCategoryIdsFromCategories,
  createBudgetItemComparator,
  summarizeBudgetTotals,
} from '@/lib/budgets/budgetCalculations';
import { buildBudgetQueryFilters } from '@/lib/budgets/budgetQueryParams';
import Swal from 'sweetalert2';
import { logError } from '@/lib/logger';
import './Budgets.css';

const BUDGET_SORT_OPTIONS: SortOption<string>[] = [
  { value: 'name_asc', icon: FaSortAlphaDown, title: 'Alphabetical ASC', ariaLabel: 'Alphabetical ascending' },
  { value: 'name_desc', icon: FaSortAlphaUpAlt, title: 'Alphabetical DESC', ariaLabel: 'Alphabetical descending' },
  { value: 'monthly_spending_asc', icon: FaSortAmountUp, title: 'Monthly Spending ASC', ariaLabel: 'Monthly spending ascending' },
  { value: 'monthly_spending_desc', icon: FaSortAmountDown, title: 'Monthly Spending DESC', ariaLabel: 'Monthly spending descending' },
  { value: 'annual_spending_asc', icon: FaSortAmountUp, title: 'Annual Spending ASC', ariaLabel: 'Annual spending ascending' },
  { value: 'annual_spending_desc', icon: FaSortAmountDown, title: 'Annual Spending DESC', ariaLabel: 'Annual spending descending' },
  { value: 'monthly_budget_asc', icon: FaSortAmountUp, title: 'Monthly Budget ASC', ariaLabel: 'Monthly budget ascending' },
  { value: 'monthly_budget_desc', icon: FaSortAmountDown, title: 'Monthly Budget DESC', ariaLabel: 'Monthly budget descending' },
  { value: 'annual_budget_asc', icon: FaSortAmountUp, title: 'Annual Budget ASC', ariaLabel: 'Annual budget ascending' },
  { value: 'annual_budget_desc', icon: FaSortAmountDown, title: 'Annual Budget DESC', ariaLabel: 'Annual budget descending' },
];
function BudgetsPageContent(): React.ReactElement {
  interface SelectedBudgetCategory {
    ids: string[];
    name: string;
    monthName: string;
    startDate: string;
    endDate: string;
    accountIds?: string[];
  }

  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [excludedLabelIds, setExcludedLabelIds] = useState<string[]>([]);
  const [draftOption, setDraftOption] = useState<DraftOption>('exclude');
  // Ref keeps latest accounts accessible inside callbacks without being a dep
  const accountsRef = useRef<Account[]>([]);

  // Include and exclude must stay disjoint — a label present in both can never match.
  const handleSelectedLabelIdsChange = (ids: string[]) => {
    setSelectedLabelIds(ids);
    setExcludedLabelIds((prev) => prev.filter((id) => !ids.includes(id)));
  };

  const handleExcludedLabelIdsChange = (ids: string[]) => {
    setExcludedLabelIds(ids);
    setSelectedLabelIds((prev) => prev.filter((id) => !ids.includes(id)));
  };

  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showProjections, setShowProjections] = useState<boolean>(false);

  const { formatCurrency, formatShort } = useFormattedCurrency();
  const { state: { activePeriod, periodLabel, dateRange } } = usePeriodNavigation();
  const handlePeriodNavigationRef = useStickyPeriodNavigation();
  const selectedMonth = activePeriod.month !== undefined ? activePeriod.month + 1 : new Date().getMonth() + 1;
  const selectedYear = activePeriod.year !== undefined ? activePeriod.year : new Date().getFullYear();

  const [sortBy, setSortBy] = useState<string>('name_asc');

  const [loading, setLoading] = useState<boolean>(true);

  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | undefined>(undefined);
  const [showTransactionsModal, setShowTransactionsModal] = useState<boolean>(false);
  const [selectedBudgetCategory, setSelectedBudgetCategory] = useState<SelectedBudgetCategory | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'table'>('list');
  const [listViewMode, setListViewMode] = useState<'grouped' | 'flat'>('grouped');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const { startDateTime, endDateTime, accountIds, labelIds, excludeLabelIds } = buildBudgetQueryFilters({
        dateRangeStart: dateRange.start,
        dateRangeEnd: dateRange.end,
        accounts: accountsRef.current,
        selectedAccounts,
        selectedLabelIds,
        excludedLabelIds,
      });

      const [catRes, budRes] = await Promise.all([
        categoryService.fetchCategories({ is_active: true }),
        budgetService.fetchBudgets({ 
          month: selectedMonth, 
          year: selectedYear,
          ...(startDateTime ? { start_date: startDateTime } : {}),
          ...(endDateTime ? { end_date: endDateTime } : {}),
          ...(accountIds ? { account_ids: accountIds } : {}),
          ...(labelIds ? { label_ids: labelIds } : {}),
          ...(excludeLabelIds ? { exclude_label_ids: excludeLabelIds } : {}),
          drafts: draftOption,
        })
      ]);
      setCategories(
        catRes.data.filter(c =>
          c.type === 'expense' || (c.type === 'both' && c.analytic_flag === 'expense')
        )
      );
      setBudgets(budRes);
    } catch (error) {
      logError('Failed to load budgets:', error);
      Swal.fire({
        icon: 'error',
        title: 'Failed to Load Budgets',
        text: 'Unable to load budgets. Please try again.',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, selectedAccounts, selectedLabelIds, excludedLabelIds, draftOption, dateRange.start, dateRange.end]);

  // Load accounts once on mount — separate from the main data loop
  useEffect(() => {
    accountService.fetchAccounts({ is_active: true })
      .then(accRes => {
        accountsRef.current = accRes;
        setAccounts(accRes);
      })
      .catch(logError);
  }, []);

  // Load labels once on mount — powers the sidebar label filter
  useEffect(() => {
    labelService.fetchLabels()
      .then(res => setLabels(res.data))
      .catch(logError);
  }, []);


  // Lightweight refresh: only reload budgets (categories don't change from the budget modal)
  const refreshBudgets = useCallback(async () => {
    try {
      const { startDateTime, endDateTime, accountIds, labelIds, excludeLabelIds } = buildBudgetQueryFilters({
        dateRangeStart: dateRange.start,
        dateRangeEnd: dateRange.end,
        accounts: accountsRef.current,
        selectedAccounts,
        selectedLabelIds,
        excludedLabelIds,
      });

      const budRes = await budgetService.fetchBudgets({ 
        month: selectedMonth, 
        year: selectedYear,
        ...(startDateTime ? { start_date: startDateTime } : {}),
        ...(endDateTime ? { end_date: endDateTime } : {}),
        ...(accountIds ? { account_ids: accountIds } : {}),
        ...(labelIds ? { label_ids: labelIds } : {}),
        ...(excludeLabelIds ? { exclude_label_ids: excludeLabelIds } : {}),
        drafts: draftOption,
      });
      setBudgets(budRes);
    } catch (error) {
      logError('Failed to refresh budgets:', error);
      Swal.fire({
        icon: 'error',
        title: 'Failed to Refresh Budgets',
        text: 'Unable to refresh budgets. Please try again.',
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false,
      });
    }
  }, [selectedMonth, selectedYear, selectedAccounts, selectedLabelIds, excludedLabelIds, draftOption, dateRange.start, dateRange.end]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── useSavedFilters wired for budget context ──────────────────────────────
  const savedFiltersData = useSavedFilters({
    categories: [],
    accounts,
    current: {
      selectedCategories: [],
      selectedAccounts,
      selectedLabelIds,
      excludedLabelIds,
      sortOption: sortBy as SortValue,
      transferOption: 'include',
      debtOption: 'include',
      draftOption: draftOption,
    },
    dispatchers: {
      setSelectedCategories: () => {},
      setSelectedAccounts,
      setSelectedLabelIds,
      setExcludedLabelIds,
      setSortOption: setSortBy as React.Dispatch<React.SetStateAction<SortValue>>,
      setTransferOption: () => {},
      setDebtOption: () => {},
      setDraftOption,
    },
    context: SavedFilterContext.budget,
  });

  const combinedData = useMemo(
    () => buildCombinedBudgetData(categories, budgets, selectedMonth),
    [categories, budgets, selectedMonth]
  );

  const summaryTotals = useMemo(() => summarizeBudgetTotals(combinedData), [combinedData]);

  const toggleCategory = (e: React.MouseEvent, categoryId: string) => {
    e.stopPropagation();
    setExpandedCategories(prev => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const expandAll = () => {
    const allParentIds = parentItems.reduce((acc, item) => {
      if (item.children && item.children.length > 0) {
        acc[item.category.id] = true;
      }
      return acc;
    }, {} as Record<string, boolean>);
    setExpandedCategories(allParentIds);
  };

  const collapseAll = () => {
    setExpandedCategories({});
  };

  const handleEdit = (categoryId: string) => {
    setEditingCategoryId(categoryId);
    setShowModal(true);
  };

  const compareBudgetItems = useMemo(
    () => createBudgetItemComparator(sortBy),
    [sortBy]
  );

  const parentItems = useMemo(
    () => buildBudgetListItems({ combinedData, compareBudgetItems, searchTerm, listViewMode }),
    [combinedData, compareBudgetItems, searchTerm, listViewMode]
  );

  const collectCategoryIds = useCallback(
    (categoryId: string): string[] => collectCategoryIdsFromCategories(categories, categoryId),
    [categories]
  );

  const handleShowTransactions = useCallback((item: CombinedBudgetItem) => {
    // dateRange values from the period context are ISO date strings (YYYY-MM-DD).
    // The transactions API expects full ISO datetimes, so append start/end-of-day times.
    const startDate = dateRange.start
      ? new Date(`${dateRange.start}T00:00:00.000`).toISOString()
      : new Date(selectedYear, 0, 1).toISOString();
    const endDate = dateRange.end
      ? new Date(`${dateRange.end}T23:59:59.999`).toISOString()
      : new Date(selectedYear, 11, 31, 23, 59, 59, 999).toISOString();

    // Resolve selected account names → IDs using the same logic as loadData/refreshBudgets
    const resolvedAccountIds = selectedAccounts.length > 0
      ? accountsRef.current
          .filter(a => selectedAccounts.includes(a.name))
          .map(a => a.id)
      : undefined;

    setSelectedBudgetCategory({
      ids: collectCategoryIds(item.category.id),
      name: item.category.name,
      monthName: periodLabel,
      startDate,
      endDate,
      ...(resolvedAccountIds && { accountIds: resolvedAccountIds }),
    });
    setShowTransactionsModal(true);
  }, [collectCategoryIds, periodLabel, dateRange, selectedYear, selectedAccounts]);

  const handleModalHide = () => {
    setShowModal(false);
    refreshBudgets(); // Only refresh budgets — categories are unchanged after modal
  };

  const handleTransactionsModalHide = () => {
    setShowTransactionsModal(false);
    setSelectedBudgetCategory(null);
  };

  // No longer strictly necessary as progress bar consumes useFormattedCurrency exclusively natively
  // Removed static `formatCurrencyOnly` override to keep code lean

  // Shared props for every rendered budget row
  const budgetRowProps = {
    listViewMode,
    expandedCategories,
    hoveredItemId,
    showProjections,
    toggleCategory,
    handleShowTransactions,
    handleEdit,
    setHoveredItemId,
  };

  return (
    <Container fluid>
      <Row>
        {/* ── Sidebar (desktop sticky col + mobile offcanvas) ── */}
        <BudgetFilterSidebar
          accounts={accounts}
          selectedAccounts={selectedAccounts}
          onSelectedAccountsChange={setSelectedAccounts}
          labels={labels}
          selectedLabelIds={selectedLabelIds}
          onSelectedLabelIdsChange={handleSelectedLabelIdsChange}
          excludedLabelIds={excludedLabelIds}
          onExcludedLabelIdsChange={handleExcludedLabelIdsChange}
          showProjections={showProjections}
          onShowProjectionsChange={setShowProjections}
          draftOption={draftOption}
          onDraftOptionChange={setDraftOption}
          savedFiltersData={savedFiltersData}
          showMobile={showMobileFilters}
          onHideMobile={() => setShowMobileFilters(false)}
        />

        {/* ── Main content ── */}
        <Col lg={9} className="budgets-content p-0">
          {/* Mobile header: title + filter toggle */}
          <div className="d-flex justify-content-between align-items-center mb-2 d-lg-none">
            <h2 className="page-mobile-title">Budgets</h2>
            <Button
              variant="outline-secondary"
              className="d-flex align-items-center justify-content-center p-2"
              onClick={() => setShowMobileFilters(true)}
              style={{ width: '36px', height: '36px' }}
              aria-label="Toggle Filters"
            >
              <FaFilter size={14} />
            </Button>
          </div>

          {/* Summary bars */}
          <section className="mb-3">
            <Row className="g-3 mb-3">
              <Col md={6}>
                {loading
                  ? renderSummaryBarSkeleton('monthly-summary-skeleton')
                  : renderSummaryBar({
                      label: 'Total Monthly Budget',
                      spent: summaryTotals.monthlySpent,
                      basicLimit: summaryTotals.monthlyBasic,
                      extendLimit: summaryTotals.monthlyExtend,
                      formatCurrency,
                      formatShort,
                    })}
              </Col>
              <Col md={6}>
                {loading
                  ? renderSummaryBarSkeleton('annual-summary-skeleton')
                  : renderSummaryBar({
                      label: showProjections ? 'Projected Annual Budget' : 'Total Annual Budget',
                      spent: showProjections ? summaryTotals.projectedAnnual : summaryTotals.annualSpent,
                      basicLimit: summaryTotals.annualBasic,
                      extendLimit: summaryTotals.annualExtend,
                      isProjection: showProjections,
                      formatCurrency,
                      formatShort,
                    })}
              </Col>
            </Row>
          </section>

          {/* Period navigator */}
          <div ref={handlePeriodNavigationRef} className="budgets-period d-flex justify-content-center align-items-center mb-3">
            <PeriodNavigation>
              <MonthYearSelector label={periodLabel} activePeriod={activePeriod} />
            </PeriodNavigation>
            <div className="position-absolute end-0">
              <Button
                variant={viewMode === 'table' ? 'primary' : 'outline-secondary'}
                size="sm"
                className="d-none d-lg-flex align-items-center gap-2"
                onClick={() => setViewMode(prev => prev === 'list' ? 'table' : 'list')}
                title={viewMode === 'table' ? 'Back to List' : 'Edit in table mode'}
              >
                {viewMode === 'table' ? <FaListUl size={14} /> : <FaTable size={14} />}
                <span className="d-none d-md-inline">{viewMode === 'table' ? 'Back to List' : 'Edit in table mode'}</span>
              </Button>
            </div>
          </div>

          {/* Budget list */}
          <section>
            {viewMode === 'table' ? (
              <BudgetTableMode 
                data={parentItems} 
                onRefresh={refreshBudgets} 
              />
            ) : (
              <div className="categories-list">
                <div className="budgets-toolbar">
                  <BudgetToolbar
                    sortBy={sortBy}
                    onSortByChange={setSortBy}
                    sortOptions={BUDGET_SORT_OPTIONS}
                    viewMode={listViewMode}
                    onViewModeChange={setListViewMode}
                    isAllCollapsed={Object.keys(expandedCategories).length === 0}
                    onExpandAll={expandAll}
                    onCollapseAll={collapseAll}
                    searchSlot={
                      <>
                        <FaIcons.FaSearch className="text-muted me-2 flex-shrink-0" size={12} />
                        <Form.Control
                          type="text"
                          size="sm"
                          placeholder="Search categories..."
                          className="border-0 bg-transparent shadow-none flex-grow-1 p-0 h-100"
                          value={searchTerm}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                          <Button variant="link" size="sm" className="p-0 text-muted mx-1 d-flex align-items-center" onClick={() => setSearchTerm('')}>
                            <FaIcons.FaTimes size={12} />
                          </Button>
                        )}
                      </>
                    }
                  />
                </div>
                {loading ? (
                renderBudgetListSkeleton()
              ) : parentItems.length === 0 ? (
                <div className="py-5 d-flex flex-column align-items-center justify-content-center bg-white rounded shadow-sm border" style={{ minHeight: '300px' }}>
                  <FaGift size={48} className="text-muted mb-3 opacity-25" />
                  <h4 className="fw-bold mb-2">No Categories Found</h4>
                  <p className="text-muted text-center mb-4 px-4" style={{ maxWidth: '400px' }}>
                    You haven&apos;t created any tracking categories yet. Navigate to your configuration panel to architect your tracking layout.
                  </p>
                </div>
              ) : (
                <ListGroup>
                  {parentItems.map(parentItem => (
                    <ListGroup.Item key={parentItem.category.id} className="p-0 overflow-hidden">
                      {renderBudgetItem({ ...budgetRowProps, item: parentItem, isChild: false })}

                      {listViewMode === 'grouped' && parentItem.children && parentItem.children.length > 0 && expandedCategories[parentItem.category.id] && (
                        <div className="category-children">
                          {parentItem.children.map((childItem: CombinedBudgetItem) => (
                            <div key={childItem.category.id}>
                              {renderBudgetItem({ ...budgetRowProps, item: childItem, isChild: true })}
                            </div>
                          ))}
                        </div>
                      )}
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              )}
            </div>
            )}
          </section>
        </Col>
      </Row>

      <BudgetConfigModal
        show={showModal}
        onHide={handleModalHide}
        {...(editingCategoryId ? { initialCategoryId: editingCategoryId } : {})}
      />

      <CategoryTransactionsModal
        show={showTransactionsModal}
        onHide={handleTransactionsModalHide}
        categoryIds={selectedBudgetCategory?.ids ?? null}
        categoryName={selectedBudgetCategory?.name ?? ''}
        monthType="current"
        monthName={selectedBudgetCategory?.monthName ?? ''}
        {...(selectedBudgetCategory?.startDate && { startDate: selectedBudgetCategory.startDate })}
        {...(selectedBudgetCategory?.endDate && { endDate: selectedBudgetCategory.endDate })}
        {...(selectedBudgetCategory?.accountIds?.length && { accountIds: selectedBudgetCategory.accountIds })}
      />
    </Container>
  );
}

export default function BudgetsPage(): React.ReactElement {
  return (
    <PeriodNavigationProvider>
      <BudgetsPageContent />
    </PeriodNavigationProvider>
  );
}
