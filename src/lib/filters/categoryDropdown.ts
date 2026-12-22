/**
 * Pure selection / search / toggle / parent helpers for the CategoryDropdown
 * (backlog #13). Extracted verbatim from `CategoryDropdown.tsx`; the algorithms
 * are intentionally NOT redesigned, including these preserved quirks:
 *  - the search is only trimmed for the "is empty" check; `toLowerCase()` runs
 *    on the raw string, so surrounding whitespace never matches;
 *  - search matches against the category TREE only (never `allCategories`);
 *  - results keep insertion order via a Set (no sorting);
 *  - a parent with children is only shown when it directly matches, and a child
 *    is suppressed when its parent directly matches;
 *  - select-all is a length comparison, not a membership check.
 */

export type CategoryTree = Record<string, string[] | undefined>;
export type CategoryColorMap = Record<string, string>;

export const DEFAULT_CATEGORY_COLOR = '#6c757d';

/** Raw non-empty string (trim is only used to validate), otherwise the default colour. */
export const resolveCategoryColor = (value: string | null | undefined): string => {
  return typeof value === 'string' && value.trim().length > 0 ? value : DEFAULT_CATEGORY_COLOR;
};

/** First parent (insertion order) whose children include the category, else null. */
export const findParentForCategory = (category: string, categoryTree: CategoryTree): string | null => {
  for (const [parent, children] of Object.entries(categoryTree)) {
    if (Array.isArray(children) && children.includes(category)) {
      return parent;
    }
  }
  return null;
};

export interface CategorySearchResult {
  filteredCategories: string[];
  directMatchParents: string[];
}

/** Empty/whitespace search → allCategories and no direct parents; otherwise a tree-only search. */
export const filterCategoriesBySearch = (
  categorySearch: string,
  categoryTree: CategoryTree,
  allCategories: string[],
): CategorySearchResult => {
  if (!categorySearch.trim()) {
    return {
      filteredCategories: allCategories,
      directMatchParents: [],
    };
  }

  const searchLower = categorySearch.toLowerCase();
  const resultSet = new Set<string>();
  const directParents: string[] = [];

  Object.entries(categoryTree).forEach(([parent, children]) => {
    if (parent.toLowerCase().includes(searchLower)) {
      resultSet.add(parent);
      directParents.push(parent);
    }
    if (Array.isArray(children)) {
      children.forEach((child) => {
        if (child.toLowerCase().includes(searchLower)) {
          resultSet.add(child);
        }
      });
    }
  });

  return {
    filteredCategories: Array.from(resultSet),
    directMatchParents: directParents,
  };
};

/** Visibility rule for the flat (search) branch of the dropdown. */
export const shouldShowCategory = (
  category: string,
  categoryTree: CategoryTree,
  categorySearch: string,
  directMatchParents: string[],
): boolean => {
  if (!categorySearch.trim()) {
    return true;
  }

  const parentChildren = categoryTree[category];
  if (Array.isArray(parentChildren) && parentChildren.length > 0) {
    return directMatchParents.includes(category);
  }

  const parent = findParentForCategory(category, categoryTree);
  if (!parent) {
    return true;
  }

  return !directMatchParents.includes(parent);
};

/** Reducer for `setSelectedCategories(previous => ...)`; returns a new array. */
export const toggleCategorySelection = (
  previous: readonly string[],
  category: string,
  categoryTree: CategoryTree,
  isSingleSelect: boolean,
  options?: { isParent?: boolean },
): string[] => {
  if (isSingleSelect) {
    return previous.includes(category) ? [] : [category];
  }

  if (options?.isParent) {
    const children = categoryTree[category] ?? [];
    if (children.length === 0) {
      return previous.includes(category)
        ? previous.filter((entry) => entry !== category)
        : [...previous, category];
    }

    const allChildrenSelected = children.every((child) => previous.includes(child));
    if (allChildrenSelected) {
      return previous.filter(
        (entry) => entry !== category && !children.includes(entry)
      );
    }

    const combined = new Set(previous);
    combined.delete(category);
    children.forEach((child) => combined.add(child));
    return Array.from(combined);
  }

  if (previous.includes(category)) {
    return previous.filter((entry) => entry !== category);
  }

  return [...previous, category];
};

/** Checkbox "checked" state: a parent counts as selected only when every child is. */
export const isCategorySelected = (
  category: string,
  selectedCategories: readonly string[],
  categoryTree: CategoryTree,
  options?: { isParent?: boolean },
): boolean => {
  if (options?.isParent) {
    const children = categoryTree[category] ?? [];
    if (children.length === 0) {
      return selectedCategories.includes(category);
    }
    return children.every((child) => selectedCategories.includes(child));
  }

  return selectedCategories.includes(category);
};

/** Some, but not all, children selected. Never true for a parent without children. */
export const isParentIndeterminate = (
  parentCategory: string,
  selectedCategories: readonly string[],
  categoryTree: CategoryTree,
): boolean => {
  const children = categoryTree[parentCategory] ?? [];
  if (children.length === 0) return false;

  const selectedChildrenCount = children.filter((child) =>
    selectedCategories.includes(child)
  ).length;

  return selectedChildrenCount > 0 && selectedChildrenCount < children.length;
};

/** Length-only comparison: it does not verify membership. */
export const areAllCategoriesSelected = (
  selectedCategories: readonly string[],
  allCategories: readonly string[],
): boolean => {
  return selectedCategories.length === allCategories.length && allCategories.length > 0;
};

/** Next selection for the Select All checkbox: empty when all selected, else a copy of allCategories. */
export const nextSelectAllSelection = (areAllSelected: boolean, allCategories: readonly string[]): string[] => {
  return areAllSelected ? [] : [...allCategories];
};
