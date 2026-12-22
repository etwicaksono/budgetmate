'use client';

import { useCallback, useMemo, useState } from 'react';
import type { IncomeExpenseReport } from '@/services/analyticsService';
import { collectExpandableCategoryIds } from '@/lib/analytics/incomesExpensesReport';
import type { SelectedCategory } from './types';

/**
 * Local UI state of the Incomes & Expenses report: expanded parents, the
 * settings switches and the drill-down modal. The state values and the
 * handlers keep the semantics of the original single-file component.
 */
export function useReportViewState(reportData: IncomeExpenseReport | null) {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<SelectedCategory | null>(null);
  const [showPercentageDiff, setShowPercentageDiff] = useState(false);
  const [showAverageColumn, setShowAverageColumn] = useState(false);
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);

  // Parent categories that can expand into sub-categories — drives the toolbar's
  // Expand/Collapse All toggle (same pattern as the budget page toolbar).
  const expandableCategoryIds = useMemo(() => collectExpandableCategoryIds(reportData), [reportData]);

  const hasExpandableCategories = expandableCategoryIds.size > 0;
  const isAllCollapsed =
    hasExpandableCategories &&
    [...expandableCategoryIds].every((id) => !expandedCategories.has(id));

  const handleExpandAll = () => {
    if (!hasExpandableCategories) return;
    setExpandedCategories(new Set(expandableCategoryIds));
  };

  const handleCollapseAll = () => {
    setExpandedCategories(new Set());
  };

  // Toggles from a clone of the closure's Set (kept as-is; not switched to a
  // functional updater on purpose).
  const toggleCategory = useCallback((categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  }, [expandedCategories]);

  const openCategoryModal = useCallback((category: SelectedCategory) => {
    setSelectedCategory(category);
    setShowModal(true);
  }, []);

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedCategory(null);
  };

  return {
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
  };
}
