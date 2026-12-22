import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FaCaretDown, FaCaretRight } from 'react-icons/fa';
import type { ComponentType } from 'react';
import type { IconType } from 'react-icons';
import {
  useFloating,
  offset,
  flip,
  shift,
  autoUpdate,
} from '@floating-ui/react';
import { CategoryDropdownPanel } from './category-dropdown/CategoryDropdownPanel';
import { ClearButton } from '@/components/common/ClearButton';
import {
  areAllCategoriesSelected,
  filterCategoriesBySearch,
  isCategorySelected as isCategorySelectedIn,
  isParentIndeterminate as isParentIndeterminateIn,
  nextSelectAllSelection,
  shouldShowCategory as shouldShowCategoryIn,
  toggleCategorySelection,
  type CategoryColorMap,
  type CategoryTree,
} from '@/lib/filters/categoryDropdown';

type IconComponent = ComponentType<{ className?: string; size?: number }>;

interface CategoryDropdownProps {
  selectedCategories: string[];
  setSelectedCategories: React.Dispatch<React.SetStateAction<string[]>>;
  categoryTree: CategoryTree;
  parentCategoryColors: CategoryColorMap;
  categoryIcons?: Record<string, string | undefined>;
  allCategories: string[];
  entityLabelSingular?: string;
  entityLabelPlural?: string;
  searchPlaceholder?: string;
  clearSelectedLabel?: string;
  isSingleSelect?: boolean;
  leadingIcon?: IconComponent | IconType | null;
}

const coerceIconComponent = (icon: IconComponent | IconType | undefined | null): IconComponent | null => {
  if (!icon) {
    return null;
  }
  return icon as unknown as IconComponent;
};

const CaretDownIcon = coerceIconComponent(FaCaretDown);
const CaretRightIcon = coerceIconComponent(FaCaretRight);

export const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
  selectedCategories,
  setSelectedCategories,
  categoryTree,
  parentCategoryColors,
  categoryIcons = {},
  allCategories,
  entityLabelSingular: _entityLabelSingular = 'category',
  entityLabelPlural,
  searchPlaceholder,
  isSingleSelect = false,
  leadingIcon = null,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean | undefined>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);
  const referenceRef = useRef<HTMLDivElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);

  const floatingData = useFloating({
    open: isOpen,
    onOpenChange: setIsOpen,
    middleware: [
      offset(4),
      flip({
        padding: 8,
      }),
      shift({
        padding: 8,
      }),
    ],
    whileElementsMounted: autoUpdate,
  });
  const { floatingStyles } = floatingData;
  const placeholderText = `All ${entityLabelPlural}`;
  const LeadingIcon = coerceIconComponent(leadingIcon);
  const leadingPaddingLeft = LeadingIcon ? '2.5rem' : '0.75rem';

  const { filteredCategories, directMatchParents } = useMemo(
    () => filterCategoriesBySearch(categorySearch, categoryTree, allCategories),
    [categorySearch, categoryTree, allCategories],
  );

  const shouldShowCategory = useCallback(
    (category: string): boolean => shouldShowCategoryIn(category, categoryTree, categorySearch, directMatchParents),
    [categorySearch, categoryTree, directMatchParents],
  );

  const toggleCategory = useCallback(
    (category: string, options?: { isParent?: boolean }) => {
      setSelectedCategories((previous) => toggleCategorySelection(previous, category, categoryTree, isSingleSelect, options));

      if (categorySearch) {
        setCategorySearch('');
      }
    },
    [categoryTree, setSelectedCategories, categorySearch, isSingleSelect],
  );

  const isCategorySelected = useCallback(
    (category: string, options?: { isParent?: boolean }): boolean =>
      isCategorySelectedIn(category, selectedCategories, categoryTree, options),
    [selectedCategories, categoryTree],
  );

  const isParentIndeterminate = useCallback(
    (parentCategory: string): boolean => isParentIndeterminateIn(parentCategory, selectedCategories, categoryTree),
    [categoryTree, selectedCategories],
  );

  const clearSelectedCategories = useCallback(() => {
    setSelectedCategories([]);
  }, [setSelectedCategories]);

  const areAllSelected = areAllCategoriesSelected(selectedCategories, allCategories);

  const toggleSelectAll = useCallback(() => {
    setSelectedCategories(nextSelectAllSelection(areAllSelected, allCategories));
  }, [areAllSelected, allCategories, setSelectedCategories]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!isOpen) return;

      const target = event.target as Node | null;
      if (!target) return;

      const isClickOnReference = referenceRef.current && referenceRef.current.contains(target);
      const isClickOnFloating = floatingRef.current && floatingRef.current.contains(target);

      if (!isClickOnReference && !isClickOnFloating) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setCategorySearch('');
    }
  }, [isOpen]);

  const focusInput = () => {
    const triggerFocus = () => {
      inputRef.current?.focus();
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(triggerFocus);
    } else {
      window.setTimeout(triggerFocus, 0);
    }
  };

  const handleContainerClick = () => {
    setIsOpen((previous) => {
      const nextIsOpen = !previous;
      if (!previous) {
        focusInput();
      }
      return nextIsOpen;
    });
  };

  const referenceWidth = referenceRef.current?.offsetWidth ?? 300;
  const dropdownMinWidth = referenceWidth.toString() + 'px';
  const selectedCount = selectedCategories.length;

  return (
    <div
      className="position-relative"
      ref={(el) => {
        referenceRef.current = el;
        floatingData.refs.setReference(el);
      }}
    >
      <div
        className="d-flex flex-wrap align-items-center"
        style={{
          minHeight: '38px',
          border: '1px solid #ced4da',
          borderRadius: '0.375rem',
          padding: `0.375rem 2rem 0.375rem ${leadingPaddingLeft}`,
          cursor: 'pointer',
          position: 'relative',
          backgroundColor: '#fff',
        }}
        onClick={handleContainerClick}
      >
        {LeadingIcon && (
          <span className="position-absolute start-0 ms-2">
            <LeadingIcon size={16} />
          </span>
        )}
        <div className="d-flex flex-wrap align-items-center flex-grow-1 gap-1">
          {selectedCategories.length === 0 && <span className="text-muted small">{placeholderText}</span>}
          {selectedCategories.length > 0 && (
            <span className="d-inline-flex align-items-center gap-1 small text-muted">
              {selectedCount} selected
              {!isSingleSelect && (
                <ClearButton
                  size={12}
                  ariaLabel="Clear selection"
                  onClick={clearSelectedCategories}
                />
              )}
            </span>
          )}
        </div>
        <span
          className="position-absolute"
          style={{ right: '0.5rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
        >
          {CaretDownIcon && CaretRightIcon && (isOpen ? <CaretDownIcon /> : <CaretRightIcon />)}
        </span>
      </div>
      {isOpen && (
        <div
          ref={(el) => {
            floatingRef.current = el;
            floatingData.refs.setFloating(el);
          }}
          className="bg-white border rounded shadow-sm"
          style={{
            position: floatingStyles.position as 'absolute' | 'fixed',
            top: floatingStyles.top ?? 0,
            left: floatingStyles.left ?? 0,
            minWidth: dropdownMinWidth,
            zIndex: 1050,
            pointerEvents: 'auto',
          }}
        >
          <CategoryDropdownPanel
            inputRef={inputRef}
            categorySearch={categorySearch}
            setCategorySearch={setCategorySearch}
            focusInput={focusInput}
            searchPlaceholder={searchPlaceholder}
            isSingleSelect={isSingleSelect}
            areAllSelected={areAllSelected}
            toggleSelectAll={toggleSelectAll}
            filteredCategories={filteredCategories}
            shouldShowCategory={shouldShowCategory}
            categoryTree={categoryTree}
            parentCategoryColors={parentCategoryColors}
            categoryIcons={categoryIcons}
            isCategorySelected={isCategorySelected}
            isParentIndeterminate={isParentIndeterminate}
            toggleCategory={toggleCategory}
            expandedCategories={expandedCategories}
            setExpandedCategories={setExpandedCategories}
            setSelectedCategories={setSelectedCategories}
            caretDownIcon={CaretDownIcon}
            caretRightIcon={CaretRightIcon}
          />
        </div>
      )}
    </div>
  );
};
