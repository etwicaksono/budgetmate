/**
 * Pure budget calculations for the Budgets page.
 *
 * Extracted verbatim from `app/(app)/budgets/page.tsx` so the combine/summary,
 * sorting, grouped/flat list shaping and category-ID roll-up can be unit tested
 * without rendering.
 */

import type { Category } from '@/services/categoryService';
import type { CategoryBudget } from '@/services/budgetService';
import type { CombinedBudgetItem } from './types';

export function buildCombinedBudgetData(
  categories: Category[],
  budgets: CategoryBudget[],
  selectedMonth: number
): CombinedBudgetItem[] {
  // Combine categories and budgets
  return categories.map(cat => {
    const budget = budgets.find(b => b.category_id === cat.id);
    return {
      category: cat,
      budget: budget || null,
      basicMonthly: Number(budget?.basic_monthly_amount || 0),
      extendMonthly: Number(budget?.extend_monthly_amount || 0),
      basicAnnual: Number(budget?.basic_annual_amount || 0),
      extendAnnual: Number(budget?.extend_annual_amount || 0),
      spentMonthly: Number(budget?.spent_monthly || 0),
      spentAnnual: Number(budget?.spent_annual || 0),
      hasMonthly: Number(budget?.basic_monthly_amount || 0) > 0 || Number(budget?.extend_monthly_amount || 0) > 0,
      hasAnnual: Number(budget?.basic_annual_amount || 0) > 0 || Number(budget?.extend_annual_amount || 0) > 0,
      projectedAnnual: (Number(budget?.spent_annual || 0) / selectedMonth) * 12,
    };
  });
}

export interface BudgetSummaryTotals {
  monthlyBasic: number;
  monthlyExtend: number;
  annualBasic: number;
  annualExtend: number;
  monthlySpent: number;
  annualSpent: number;
  projectedAnnual: number;
}

export function summarizeBudgetTotals(combinedData: CombinedBudgetItem[]): BudgetSummaryTotals {
  return combinedData.reduce(
    (acc, item) => {
      acc.monthlyBasic += item.basicMonthly;
      acc.monthlyExtend += item.extendMonthly;
      acc.annualBasic += item.basicAnnual;
      acc.annualExtend += item.extendAnnual;
      acc.monthlySpent += item.spentMonthly;
      acc.annualSpent += item.spentAnnual;
      acc.projectedAnnual += item.projectedAnnual;
      return acc;
    },
    { monthlyBasic: 0, monthlyExtend: 0, annualBasic: 0, annualExtend: 0, monthlySpent: 0, annualSpent: 0, projectedAnnual: 0 }
  );
}

/** Comparator for a `sortBy` key; spending is compared by absolute value and ties fall back to the name. */
export function createBudgetItemComparator(sortBy: string) {
  return (a: CombinedBudgetItem, b: CombinedBudgetItem) => {
    const monthlySpendingA = Math.abs(Number(a.spentMonthly || 0));
    const monthlySpendingB = Math.abs(Number(b.spentMonthly || 0));
    const annualSpendingA = Math.abs(Number(a.spentAnnual || 0));
    const annualSpendingB = Math.abs(Number(b.spentAnnual || 0));
    const monthlyBudgetA = Number(a.basicMonthly || 0) + Number(a.extendMonthly || 0);
    const monthlyBudgetB = Number(b.basicMonthly || 0) + Number(b.extendMonthly || 0);
    const annualBudgetA = Number(a.basicAnnual || 0) + Number(a.extendAnnual || 0);
    const annualBudgetB = Number(b.basicAnnual || 0) + Number(b.extendAnnual || 0);
    const nameCompare = a.category.name.localeCompare(b.category.name);

    const compareNumbers = (left: number, right: number, direction: 'asc' | 'desc') => {
      if (left === right) return nameCompare;
      return direction === 'asc' ? left - right : right - left;
    };

    if (sortBy === 'monthly_spending_asc') return compareNumbers(monthlySpendingA, monthlySpendingB, 'asc');
    if (sortBy === 'monthly_spending_desc') return compareNumbers(monthlySpendingA, monthlySpendingB, 'desc');
    if (sortBy === 'annual_spending_asc') return compareNumbers(annualSpendingA, annualSpendingB, 'asc');
    if (sortBy === 'annual_spending_desc') return compareNumbers(annualSpendingA, annualSpendingB, 'desc');
    if (sortBy === 'monthly_budget_asc') return compareNumbers(monthlyBudgetA, monthlyBudgetB, 'asc');
    if (sortBy === 'monthly_budget_desc') return compareNumbers(monthlyBudgetA, monthlyBudgetB, 'desc');
    if (sortBy === 'annual_budget_asc') return compareNumbers(annualBudgetA, annualBudgetB, 'asc');
    if (sortBy === 'annual_budget_desc') return compareNumbers(annualBudgetA, annualBudgetB, 'desc');
    if (sortBy === 'name_desc') return b.category.name.localeCompare(a.category.name);
    return nameCompare;
  };
}

interface BudgetListItemsParams {
  combinedData: CombinedBudgetItem[];
  compareBudgetItems: (a: CombinedBudgetItem, b: CombinedBudgetItem) => number;
  searchTerm: string;
  listViewMode: 'grouped' | 'flat';
}

/**
 * Shapes the raw combined data into the rows the list renders: either a flat
 * list of children and childless parents, or parent rows with rolled-up
 * spending (and, when the parent has no intrinsic budget, rolled-up limits).
 */
export function buildBudgetListItems({
  combinedData,
  compareBudgetItems,
  searchTerm,
  listViewMode,
}: BudgetListItemsParams): CombinedBudgetItem[] {
  const searchLower = searchTerm.toLowerCase();

  // Filter parents first
  const parents = combinedData.filter(item => !item.category.parent_id);

  if (listViewMode === 'flat') {
    const flatList: CombinedBudgetItem[] = [];
    parents.forEach(parentItem => {
      let children = combinedData.filter(item => item.category.parent_id === parentItem.category.id);

      if (children.length > 0) {
        children.forEach(child => {
          const matchesSearch = !searchLower ||
            child.category.name.toLowerCase().includes(searchLower) ||
            parentItem.category.name.toLowerCase().includes(searchLower);

          if (matchesSearch) {
            flatList.push({ ...child, parentName: parentItem.category.name });
          }
        });
      } else {
        const matchesSearch = !searchLower || parentItem.category.name.toLowerCase().includes(searchLower);
        if (matchesSearch) {
          flatList.push({ ...parentItem, parentName: '' });
        }
      }
    });
    return flatList.sort(compareBudgetItems);
  }

  return parents.map(parentItem => {
    // Find children for this parent
    let children = combinedData.filter(item => item.category.parent_id === parentItem.category.id);

    // We no longer strip out zero-budget categories natively at user's request
    let filteredChildren = children;

    const hasMatchingChildren = filteredChildren.length > 0;

    // Always roll child spending into parent spending so the row matches the parent transaction modal.
    // Budget limits still only roll up when the parent has no intrinsic budget configured.
    let rollItem = { ...parentItem };
    if (hasMatchingChildren) {
      const childMonthlySpent = filteredChildren.reduce((sum, c) => sum + c.spentMonthly, 0);
      const childAnnualSpent = filteredChildren.reduce((sum, c) => sum + c.spentAnnual, 0);
      rollItem.spentMonthly += childMonthlySpent;
      rollItem.spentAnnual += childAnnualSpent;
      rollItem.projectedAnnual += filteredChildren.reduce((sum, c) => sum + c.projectedAnnual, 0);
    }

    const hasBudgetIntrinsic = parentItem.hasMonthly || parentItem.hasAnnual;
    if (!hasBudgetIntrinsic && hasMatchingChildren) {
      rollItem.basicMonthly = filteredChildren.reduce((sum, c) => sum + c.basicMonthly, 0);
      rollItem.extendMonthly = filteredChildren.reduce((sum, c) => sum + c.extendMonthly, 0);
      rollItem.basicAnnual = filteredChildren.reduce((sum, c) => sum + c.basicAnnual, 0);
      rollItem.extendAnnual = filteredChildren.reduce((sum, c) => sum + c.extendAnnual, 0);
      rollItem.hasMonthly = filteredChildren.some(c => c.hasMonthly);
      rollItem.hasAnnual = filteredChildren.some(c => c.hasAnnual);
    }

    // Search matching
    const parentNameMatches = rollItem.category.name.toLowerCase().includes(searchLower);
    const childMatches = filteredChildren.filter(c => c.category.name.toLowerCase().includes(searchLower));

    let finalChildren = filteredChildren;
    if (searchLower) {
      finalChildren = childMatches;
    }

    // Apply inner sorting to children
    finalChildren.sort(compareBudgetItems);

    const matchesSearch = !searchLower || parentNameMatches || finalChildren.length > 0;

    return {
      ...rollItem,
      children: finalChildren,
      shouldRender: matchesSearch
    };
  }).filter(parent => parent.shouldRender).sort(compareBudgetItems);
}

/** Returns the category id followed by the ids of every descendant. */
export function collectCategoryIds(categories: Category[], categoryId: string): string[] {
  const ids = [categoryId];
  const childIds = categories
    .filter(category => category.parent_id === categoryId)
    .flatMap(category => collectCategoryIds(categories, category.id));

  return [...ids, ...childIds];
}
