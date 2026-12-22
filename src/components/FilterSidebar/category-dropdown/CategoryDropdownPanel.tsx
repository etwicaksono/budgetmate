import React, {
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { Form } from 'react-bootstrap';
import type { ComponentType } from 'react';
import { CategoryDropdownItem } from '../CategoryDropdownItem';
import { ClearButton } from '@/components/common/ClearButton';
import {
  findParentForCategory,
  resolveCategoryColor,
  type CategoryColorMap,
  type CategoryTree,
} from '@/lib/filters/categoryDropdown';

type IconComponent = ComponentType<{ className?: string; size?: number }>;

/**
 * Controlled contents of the CategoryDropdown floating panel (search box,
 * select-all row and the category list). Extracted verbatim from the parent;
 * it owns NO state, refs or floating-ui logic — everything is passed in so the
 * parent keeps its state, focus handling and the outer floating `<div>`.
 */
interface CategoryDropdownPanelProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  categorySearch: string;
  setCategorySearch: React.Dispatch<React.SetStateAction<string>>;
  focusInput: () => void;
  searchPlaceholder: string | undefined;
  isSingleSelect: boolean;
  areAllSelected: boolean;
  toggleSelectAll: () => void;
  filteredCategories: string[];
  shouldShowCategory: (category: string) => boolean;
  categoryTree: CategoryTree;
  parentCategoryColors: CategoryColorMap;
  categoryIcons: Record<string, string | undefined>;
  isCategorySelected: (category: string, options?: { isParent?: boolean }) => boolean;
  isParentIndeterminate: (parentCategory: string) => boolean;
  toggleCategory: (category: string, options?: { isParent?: boolean }) => void;
  expandedCategories: Record<string, boolean | undefined>;
  setExpandedCategories: React.Dispatch<React.SetStateAction<Record<string, boolean | undefined>>>;
  setSelectedCategories: React.Dispatch<React.SetStateAction<string[]>>;
  caretDownIcon: IconComponent | null;
  caretRightIcon: IconComponent | null;
}

export const CategoryDropdownPanel: React.FC<CategoryDropdownPanelProps> = ({
  inputRef,
  categorySearch,
  setCategorySearch,
  focusInput,
  searchPlaceholder,
  isSingleSelect,
  areAllSelected,
  toggleSelectAll,
  filteredCategories,
  shouldShowCategory,
  categoryTree,
  parentCategoryColors,
  categoryIcons,
  isCategorySelected,
  isParentIndeterminate,
  toggleCategory,
  expandedCategories,
  setExpandedCategories,
  setSelectedCategories,
  caretDownIcon: CaretDownIcon,
  caretRightIcon: CaretRightIcon,
}) => {
  return (
    <>
      <div className="p-2 border-bottom">
        <div className="position-relative">
          <Form.Control
            ref={inputRef}
            type="text"
            size="sm"
            placeholder={searchPlaceholder}
            value={categorySearch}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              setCategorySearch(event.target.value);
            }}
            autoComplete="off"
            onClick={(event: ReactMouseEvent<HTMLInputElement>) => {
              event.stopPropagation();
            }}
          />
          {categorySearch && (
            <ClearButton
              className="position-absolute top-50 end-0 translate-middle-y"
              onClick={() => {
                setCategorySearch('');
                focusInput();
              }}
            />
          )}
        </div>
      </div>
      {!isSingleSelect && (
        <div className="px-2 py-1 border-bottom bg-light">
          <Form.Check
            type="checkbox"
            id="select-all-categories"
            label={areAllSelected ? "Unselect All" : "Select All"}
            checked={areAllSelected}
            onChange={toggleSelectAll}
            className="small text-muted mb-0"
            style={{ cursor: 'pointer' }}
          />
        </div>
      )}
      <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
        {categorySearch ? (
          filteredCategories.length === 0 ? (
            <div className="p-3 text-center text-muted small">No categories found</div>
          ) : (
            filteredCategories
              .filter((category) => shouldShowCategory(category))
              .map((category) => {
                const childCategories = categoryTree[category] ?? [];
                const hasChildren = childCategories.length > 0;
                const parent = findParentForCategory(category, categoryTree);
                const color = parent ? resolveCategoryColor(parentCategoryColors[parent]) : resolveCategoryColor(parentCategoryColors[category]);
                const icon = parent ? categoryIcons[category] || categoryIcons[parent] : categoryIcons[category];
                const isSelected = isCategorySelected(category);

                return (
                  <CategoryDropdownItem
                    key={category}
                    name={category}
                    color={color}
                    icon={icon}
                    isSelected={isSelected}
                    onClick={() => toggleCategory(category, { isParent: hasChildren })}
                  />
                );
              })
          )
        ) : (
          Object.entries(categoryTree).map(([parent, children]) => {
            const parentColor = resolveCategoryColor(parentCategoryColors[parent]);
            const parentIcon = categoryIcons[parent];
            const childCategories = Array.isArray(children) ? children : [];
            const hasChildren = childCategories.length > 0;
            const parentSelection = isCategorySelected(parent, { isParent: true });
            const parentIndeterminate = isParentIndeterminate(parent);
            const isExpanded = expandedCategories[parent] === true;

            return (
              <div key={parent}>
                <CategoryDropdownItem
                  name={parent}
                  color={parentColor}
                  icon={parentIcon}
                  isSelected={parentSelection}
                  isIndeterminate={parentIndeterminate}
                  onClick={() => {
                    if (hasChildren) {
                      setExpandedCategories((previous) => ({
                        ...previous,
                        [parent]: !previous[parent],
                      }));
                    } else {
                      toggleCategory(parent, { isParent: hasChildren });
                    }
                  }}
                  onCheckboxClick={() => {
                    // If indeterminate, uncheck all; otherwise toggle normally
                    if (parentIndeterminate) {
                      setSelectedCategories((prev) =>
                        prev.filter((cat) => !childCategories.includes(cat) && cat !== parent)
                      );
                    } else {
                      toggleCategory(parent, { isParent: true });
                    }
                  }}
                  isBold
                  rightElement={
                    hasChildren ? (
                      <span style={{ color: parentColor }}>
                        {CaretDownIcon && CaretRightIcon && (isExpanded ? <CaretDownIcon size={12} /> : <CaretRightIcon size={12} />)}
                      </span>
                    ) : undefined
                  }
                />
                {hasChildren && isExpanded && childCategories.map((child) => {
                  const childColor = parentColor;
                  const childIcon = categoryIcons[child] || parentIcon;
                  const isChildSelected = isCategorySelected(child);

                  return (
                    <CategoryDropdownItem
                      key={child}
                      name={child}
                      color={childColor}
                      icon={childIcon}
                      isSelected={isChildSelected}
                      onClick={() => toggleCategory(child)}
                      className="ps-5 pe-3"
                    />
                  );
                })}
              </div>
            );
          })
        )}
      </div>
    </>
  );
};
