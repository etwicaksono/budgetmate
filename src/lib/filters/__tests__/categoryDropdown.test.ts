/**
 * Characterization tests for the pure CategoryDropdown helpers (backlog #13).
 *
 * Every helper is compared against a LITERAL copy of the algorithm that lived in
 * `CategoryDropdown.tsx` before the extraction, so the move to
 * `src/lib/filters/categoryDropdown.ts` is proven behaviour-preserving —
 * including the documented quirks (no-trim lower-casing, tree-only search,
 * insertion-order sets, parent/child suppression rules, length-only select-all).
 * No React, no DOM: pure functions only.
 */
import type { CategoryTree } from '../categoryDropdown';
import {
  areAllCategoriesSelected,
  DEFAULT_CATEGORY_COLOR,
  findParentForCategory,
  filterCategoriesBySearch,
  isCategorySelected,
  isParentIndeterminate,
  nextSelectAllSelection,
  resolveCategoryColor,
  shouldShowCategory,
  toggleCategorySelection,
} from '../categoryDropdown';

// ─── Literal reference implementations (copied from the original source) ───

const referenceResolveColor = (value: string | null | undefined): string => {
  return typeof value === 'string' && value.trim().length > 0 ? value : '#6c757d';
};

const referenceFindParent = (category: string, categoryTree: CategoryTree): string | null => {
  for (const [parent, children] of Object.entries(categoryTree)) {
    if (Array.isArray(children) && children.includes(category)) {
      return parent;
    }
  }
  return null;
};

const referenceFilter = (categorySearch: string, categoryTree: CategoryTree, allCategories: string[]) => {
  if (!categorySearch.trim()) {
    return { filteredCategories: allCategories, directMatchParents: [] as string[] };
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

  return { filteredCategories: Array.from(resultSet), directMatchParents: directParents };
};

const referenceShouldShow = (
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
  const parent = referenceFindParent(category, categoryTree);
  if (!parent) {
    return true;
  }
  return !directMatchParents.includes(parent);
};

const referenceToggle = (
  previous: string[],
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
      return previous.includes(category) ? previous.filter((entry) => entry !== category) : [...previous, category];
    }
    const allChildrenSelected = children.every((child) => previous.includes(child));
    if (allChildrenSelected) {
      return previous.filter((entry) => entry !== category && !children.includes(entry));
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

const referenceIsSelected = (
  category: string,
  selectedCategories: string[],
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

const referenceIndeterminate = (parentCategory: string, selectedCategories: string[], categoryTree: CategoryTree): boolean => {
  const children = categoryTree[parentCategory] ?? [];
  if (children.length === 0) return false;
  const selectedChildrenCount = children.filter((child) => selectedCategories.includes(child)).length;
  return selectedChildrenCount > 0 && selectedChildrenCount < children.length;
};

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const TREE: CategoryTree = {
  Food: ['Groceries', 'Restaurants', 'Coffee'],
  Transport: ['Fuel', 'Parking'],
  Utilities: ['Electricity'],
  Salary: [],
  'Orphan Parent': undefined,
};

const ALL = ['Food', 'Groceries', 'Restaurants', 'Coffee', 'Transport', 'Fuel', 'Parking', 'Utilities', 'Electricity', 'Salary', 'External'];

const SELECTIONS: string[][] = [[], ['Groceries'], ['Groceries', 'Restaurants', 'Coffee'], ['Food'], ['Food', 'Groceries'], ['Groceries', 'Groceries'], ALL.slice(), ['External'], ['Fuel', 'Parking', 'Transport'], ['Restaurants', 'Coffee']];

const CATEGORIES = [...ALL, 'Unknown'];

// ─── resolveCategoryColor ─────────────────────────────────────────────────────

describe('resolveCategoryColor', () => {
  test('returns the raw non-empty string as-is (trim is only used for validation)', () => {
    expect(resolveCategoryColor('#ff0000')).toBe('#ff0000');
    expect(resolveCategoryColor('  #abc  ')).toBe('  #abc  ');
    expect(resolveCategoryColor('rgb(1,2,3)')).toBe('rgb(1,2,3)');
  });

  test('empty, whitespace-only, null and undefined fall back to the default colour', () => {
    expect(DEFAULT_CATEGORY_COLOR).toBe('#6c757d');
    for (const value of ['', '   ', '\t\n', null, undefined]) {
      expect(resolveCategoryColor(value)).toBe('#6c757d');
      expect(resolveCategoryColor(value)).toBe(referenceResolveColor(value));
    }
  });

  test('is equivalent to the original for a range of values', () => {
    const values = ['#fff', ' x ', '', ' ', null, undefined, '0', 'false'];
    for (const value of values) {
      expect(resolveCategoryColor(value)).toBe(referenceResolveColor(value));
    }
  });
});

// ─── findParentForCategory ────────────────────────────────────────────────────

describe('findParentForCategory', () => {
  test('returns the first parent in insertion order that lists the category', () => {
    const shared: CategoryTree = { A: ['X'], B: ['X', 'Y'] };
    expect(findParentForCategory('X', shared)).toBe('A');
    const reversed: CategoryTree = { B: ['X', 'Y'], A: ['X'] };
    expect(findParentForCategory('Y', reversed)).toBe('B');
    expect(findParentForCategory('X', reversed)).toBe('B');
  });

  test('returns null for parents, unknown names, empty and undefined children', () => {
    expect(findParentForCategory('Food', TREE)).toBeNull();
    expect(findParentForCategory('Groceries', TREE)).toBe('Food');
    expect(findParentForCategory('Electricity', TREE)).toBe('Utilities');
    expect(findParentForCategory('Salary', TREE)).toBeNull();
    expect(findParentForCategory('Unknown', TREE)).toBeNull();
    expect(findParentForCategory('Orphan Parent', {})).toBeNull();
    expect(findParentForCategory('X', {})).toBeNull();
  });

  test('is equivalent to the original for every category and a few trees', () => {
    for (const tree of [TREE, {}, { Food: ['Food'] }]) {
      for (const category of CATEGORIES) {
        expect(findParentForCategory(category, tree)).toBe(referenceFindParent(category, tree));
      }
    }
  });
});

// ─── filterCategoriesBySearch ─────────────────────────────────────────────────

describe('filterCategoriesBySearch (search filtering)', () => {
  test('an empty or whitespace-only search returns allCategories unchanged (same reference)', () => {
    for (const search of ['', '   ']) {
      const result = filterCategoriesBySearch(search, TREE, ALL);
      expect(result.filteredCategories).toBe(ALL);
      expect(result.directMatchParents).toEqual([]);
    }
  });

  test('searches the tree only — categories missing from the tree are never returned', () => {
    const result = filterCategoriesBySearch('External', TREE, ALL);
    expect(result.filteredCategories).toEqual([]);
    const resultAll = filterCategoriesBySearch('a', TREE, ALL);
    expect(resultAll.filteredCategories).not.toContain('External');
  });

  test('lower-cases WITHOUT trimming and keeps insertion (not sorted) order', () => {
    const result = filterCategoriesBySearch('  FOOD', TREE, ALL);
    expect(result.filteredCategories).toEqual([]);
    expect(result.directMatchParents).toEqual([]);

    const result2 = filterCategoriesBySearch('oo', TREE, ALL);
    expect(result2.filteredCategories).toEqual(['Food']);

    const result2b = filterCategoriesBySearch('ee', TREE, ALL);
    expect(result2b.filteredCategories).toEqual(['Coffee']);

    // Case-insensitive through toLowerCase(): an upper-case query still matches.
    const result3 = filterCategoriesBySearch('TRANSPORT', TREE, ALL);
    expect(result3.filteredCategories).toEqual(['Transport']);
    expect(result3.directMatchParents).toEqual(['Transport']);
  });

  test('a matching parent is also reported as a direct-match parent; matching children are not', () => {
    const result = filterCategoriesBySearch('foo', TREE, ALL);
    expect(result.filteredCategories).toEqual(['Food']);
    expect(result.directMatchParents).toEqual(['Food']);

    const result2 = filterCategoriesBySearch('fuel', TREE, ALL);
    expect(result2.filteredCategories).toEqual(['Fuel']);
    expect(result2.directMatchParents).toEqual([]);
  });

  test('skips non-array children and ignores undefined entries', () => {
    const result = filterCategoriesBySearch('orphan', TREE, ALL);
    expect(result.filteredCategories).toEqual(['Orphan Parent']);
    expect(result.directMatchParents).toEqual(['Orphan Parent']);
  });

  test('is equivalent to the original for many searches and trees', () => {
    const searches = ['', ' ', 'a', 'FOOD', '  Food', 'o', 'trans', 'salary', 'utilities', 'zzz', 'e', 'R'];
    for (const search of searches) {
      for (const tree of [TREE, {}, { Food: undefined, Transport: ['Fuel'] }]) {
        const all = tree === TREE ? ALL : ['External'];
        const actual = filterCategoriesBySearch(search, tree, all);
        const expected = referenceFilter(search, tree, all);
        expect(actual.filteredCategories).toEqual(expected.filteredCategories);
        expect(actual.directMatchParents).toEqual(expected.directMatchParents);
      }
    }
  });
});

// ─── shouldShowCategory ───────────────────────────────────────────────────────

describe('shouldShowCategory', () => {
  test('every category is shown when the search is empty or whitespace-only', () => {
    for (const search of ['', '   ']) {
      for (const category of CATEGORIES) {
        expect(shouldShowCategory(category, TREE, search, [])).toBe(true);
      }
    }
  });

  test('a parent with children is only shown when it directly matches the search', () => {
    expect(shouldShowCategory('Food', TREE, 'foo', ['Food'])).toBe(true);
    expect(shouldShowCategory('Food', TREE, 'cof', [])).toBe(false);
    expect(shouldShowCategory('Transport', TREE, 'fuel', [])).toBe(false);
    // A parent whose direct match was suppressed by the raw search still counts.
    expect(shouldShowCategory('Food', TREE, '  food', ['Food'])).toBe(true);
  });

  test('a child is suppressed when its parent directly matches the search', () => {
    expect(shouldShowCategory('Groceries', TREE, 'food', ['Food'])).toBe(false);
    expect(shouldShowCategory('Groceries', TREE, 'grocer', [])).toBe(true);
    expect(shouldShowCategory('Coffee', TREE, 'oo', [])).toBe(true);
  });

  test('a category with no parent (leaf parent, external, unknown) is shown', () => {
    expect(shouldShowCategory('Salary', TREE, 'salary', ['Salary'])).toBe(true);
    expect(shouldShowCategory('External', TREE, 'external', [])).toBe(true);
    expect(shouldShowCategory('Unknown', TREE, 'zzz', [])).toBe(true);
  });

  test('is equivalent to the original across searches, selections of direct parents and categories', () => {
    const searches = ['', ' ', 'foo', 'cof', 'fuel', 'salary', 'transport', 'zzz', 'o'];
    for (const search of searches) {
      const { directMatchParents } = referenceFilter(search, TREE, ALL);
      for (const category of CATEGORIES) {
        expect(shouldShowCategory(category, TREE, search, directMatchParents)).toBe(referenceShouldShow(category, TREE, search, directMatchParents));
      }
      // Also with an arbitrary direct-parent list (parent passed in from the tree).
      for (const category of CATEGORIES) {
        expect(shouldShowCategory(category, TREE, search, ['Food', 'Transport'])).toBe(referenceShouldShow(category, TREE, search, ['Food', 'Transport']));
      }
    }
  });
});

// ─── toggleCategorySelection (reducer) ───────────────────────────────────────

describe('toggleCategorySelection (reducer)', () => {
  test('is equivalent to the original for every selection, category, isParent flag and single-select', () => {
    for (const previous of SELECTIONS) {
      for (const category of CATEGORIES) {
        for (const isParent of [undefined, false, true]) {
          for (const isSingleSelect of [false, true]) {
            const actual = toggleCategorySelection(previous, category, TREE, isSingleSelect, isParent === undefined ? undefined : { isParent });
            expect(actual).toEqual(referenceToggle(previous, category, TREE, isSingleSelect, isParent === undefined ? undefined : { isParent }));
          }
        }
      }
    }
  });

  test('does not mutate the previous selection', () => {
    const previous = ['Food', 'Groceries'];
    toggleCategorySelection(previous, 'Restaurants', TREE, false);
    toggleCategorySelection(previous, 'Food', TREE, false, { isParent: true });
    expect(previous).toEqual(['Food', 'Groceries']);
  });

  test('plain leaf toggle: removes when present (all duplicates), appends when absent', () => {
    expect(toggleCategorySelection(['A', 'B'], 'A', TREE, false)).toEqual(['B']);
    expect(toggleCategorySelection(['A', 'A'], 'A', TREE, false)).toEqual([]);
    expect(toggleCategorySelection(['A'], 'B', TREE, false)).toEqual(['A', 'B']);
    expect(toggleCategorySelection([], 'B', TREE, false)).toEqual(['B']);
  });

  test('single select: selecting the same category clears, otherwise replaces with only that category', () => {
    expect(toggleCategorySelection(['Food', 'Groceries'], 'Food', TREE, true)).toEqual([]);
    expect(toggleCategorySelection(['Food'], 'Groceries', TREE, true)).toEqual(['Groceries']);
    expect(toggleCategorySelection([], 'X', TREE, true)).toEqual(['X']);
    // isParent is ignored in single-select mode.
    expect(toggleCategorySelection(['Food'], 'Food', TREE, true, { isParent: true })).toEqual([]);
  });

  test('parent leaf (no children, unknown, undefined children) behaves like a plain toggle', () => {
    expect(toggleCategorySelection([], 'Salary', TREE, false, { isParent: true })).toEqual(['Salary']);
    expect(toggleCategorySelection(['Salary'], 'Salary', TREE, false, { isParent: true })).toEqual([]);
    expect(toggleCategorySelection([], 'Unknown', TREE, false, { isParent: true })).toEqual(['Unknown']);
    expect(toggleCategorySelection(['Orphan Parent'], 'Orphan Parent', TREE, false, { isParent: true })).toEqual([]);
  });

  test('parent full select: all children already selected → removes the parent AND every child', () => {
    expect(toggleCategorySelection(['Food', 'Groceries', 'Restaurants', 'Coffee', 'External'], 'Food', TREE, false, { isParent: true })).toEqual(['External']);
    // One child missing → NOT a full selection: the partial branch runs (parent removed, missing child added).
    expect(toggleCategorySelection(['Food', 'Restaurants', 'Coffee'], 'Food', TREE, false, { isParent: true })).toEqual(['Restaurants', 'Coffee', 'Groceries']);
  });

  test('parent partial select: deletes the parent, keeps other entries, adds missing children (Set order)', () => {
    const result = toggleCategorySelection(['External', 'Food', 'Groceries', 'Groceries'], 'Food', TREE, false, { isParent: true });
    expect(result).toEqual(['External', 'Groceries', 'Restaurants', 'Coffee']);
  });

  test('duplicate entries are only de-duplicated through the parent branch', () => {
    expect(toggleCategorySelection(['A', 'A'], 'B', TREE, false)).toEqual(['A', 'A', 'B']);
    expect(toggleCategorySelection(['A', 'A'], 'Food', TREE, false, { isParent: true })).toEqual(['A', 'Groceries', 'Restaurants', 'Coffee']);
  });
});

// ─── isCategorySelected vs toggle (checked-vs-toggle) ────────────────────────

describe('isCategorySelected', () => {
  test('is equivalent to the original for every selection, category and isParent flag', () => {
    for (const selected of SELECTIONS) {
      for (const category of CATEGORIES) {
        for (const isParent of [undefined, false, true]) {
          const options = isParent === undefined ? undefined : { isParent };
          expect(isCategorySelected(category, selected, TREE, options)).toBe(referenceIsSelected(category, selected, TREE, options));
        }
      }
    }
  });

  test('a parent is "checked" only when every child is selected; the parent name alone does not count', () => {
    expect(isCategorySelected('Food', ['Food'], TREE, { isParent: true })).toBe(false);
    expect(isCategorySelected('Food', ['Groceries', 'Restaurants', 'Coffee'], TREE, { isParent: true })).toBe(true);
    expect(isCategorySelected('Food', ['Groceries', 'Restaurants'], TREE, { isParent: true })).toBe(false);
    expect(isCategorySelected('Salary', ['Salary'], TREE, { isParent: true })).toBe(true);
    expect(isCategorySelected('Unknown', [], TREE, { isParent: true })).toBe(false);
  });

  test('without isParent the check is a plain membership test, even for a parent with children', () => {
    expect(isCategorySelected('Food', ['Food'], TREE)).toBe(true);
    expect(isCategorySelected('Food', ['Groceries'], TREE)).toBe(false);
    expect(isCategorySelected('Unknown', ['Unknown'], TREE)).toBe(true);
  });

  test('QUIRK: the search (flat) branch checks a parent WITHOUT isParent although it toggles WITH isParent', () => {
    // previous = ['Food'] → "checked" is true but toggle({ isParent: true }) selects all children.
    const previous = ['Food'];
    expect(isCategorySelected('Food', previous, TREE)).toBe(true);
    expect(toggleCategorySelection(previous, 'Food', TREE, false, { isParent: true })).toEqual(['Groceries', 'Restaurants', 'Coffee']);
    // previous = ['Groceries'] → "checked" is false but toggle({ isParent: true }) does NOT select Groceries; it adds the rest.
    const partial = ['Groceries'];
    expect(isCategorySelected('Food', partial, TREE)).toBe(false);
    expect(toggleCategorySelection(partial, 'Food', TREE, false, { isParent: true })).toEqual(['Groceries', 'Restaurants', 'Coffee']);
  });
});

// ─── isParentIndeterminate ───────────────────────────────────────────────────

describe('isParentIndeterminate', () => {
  test('is equivalent to the original for every selection and parent', () => {
    for (const selected of SELECTIONS) {
      for (const category of CATEGORIES) {
        expect(isParentIndeterminate(category, selected, TREE)).toBe(referenceIndeterminate(category, selected, TREE));
      }
    }
  });

  test('true only when some but not all children are selected; never for leaf parents', () => {
    expect(isParentIndeterminate('Food', ['Groceries'], TREE)).toBe(true);
    expect(isParentIndeterminate('Food', ['Groceries', 'Restaurants', 'Coffee'], TREE)).toBe(false);
    expect(isParentIndeterminate('Food', [], TREE)).toBe(false);
    expect(isParentIndeterminate('Food', ['Food'], TREE)).toBe(false);
    expect(isParentIndeterminate('Salary', ['Salary'], TREE)).toBe(false);
    expect(isParentIndeterminate('Unknown', ['Groceries'], TREE)).toBe(false);
  });
});

// ─── select all ───────────────────────────────────────────────────────────────

describe('select all', () => {
  test('areAllCategoriesSelected is length-only, not membership', () => {
    expect(areAllCategoriesSelected([], [])).toBe(false);
    expect(areAllCategoriesSelected(['External'], ALL)).toBe(false);
    expect(areAllCategoriesSelected(ALL.slice(), ALL)).toBe(true);
    expect(areAllCategoriesSelected(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'], ALL)).toBe(true);
    expect(areAllCategoriesSelected(['Groceries', 'Groceries', 'Coffee', 'Restaurants', 'Transport', 'Fuel', 'Parking', 'Utilities', 'Electricity', 'Salary', 'External'], ALL)).toBe(true);
  });

  test('nextSelectAllSelection clears when all are selected and copies allCategories otherwise', () => {
    expect(nextSelectAllSelection(true, ALL)).toEqual([]);
    const next = nextSelectAllSelection(false, ALL);
    expect(next).toEqual(ALL);
    expect(next).not.toBe(ALL);
  });
});
