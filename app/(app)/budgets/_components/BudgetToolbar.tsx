import type { ReactNode } from 'react';
import { Button, Dropdown, Form } from 'react-bootstrap';
import { FaCheckSquare, FaColumns, FaCompressAlt, FaEllipsisV, FaExpandAlt, FaList, FaRegSquare, FaSitemap, FaSort } from 'react-icons/fa';
import type { SortOption } from '@/components/common/SortDropdown';

export interface BudgetToolbarProps {
  // Sort By
  sortBy?: string;
  onSortByChange?: (v: string) => void;
  sortOptions?: SortOption<string>[];

  // View Mode
  viewMode: 'grouped' | 'flat';
  onViewModeChange: (v: 'grouped' | 'flat') => void;

  // Expand / Collapse
  isAllCollapsed: boolean;
  onExpandAll: () => void;
  onCollapseAll: () => void;

  // Table column visibility
  columnOptions?: {
    items: { key: string; label: string; visible: boolean }[];
    onToggle: (key: string) => void;
  };

  // Search Slot
  searchSlot?: ReactNode;

  // Table edit actions
  desktopActions?: ReactNode;
  mobileActions?: ReactNode;
}

export function BudgetToolbar({
  sortBy,
  onSortByChange,
  sortOptions,
  viewMode,
  onViewModeChange,
  isAllCollapsed,
  onExpandAll,
  onCollapseAll,
  columnOptions,
  searchSlot,
  desktopActions,
  mobileActions,
}: BudgetToolbarProps) {
  const ActiveSortIcon = sortOptions?.find(opt => opt.value === sortBy)?.icon ?? FaSort;
  const ViewIcon = viewMode === 'flat' ? FaList : FaSitemap;
  const viewTitle = viewMode === 'flat' ? 'Flat View' : 'Grouped View';
  const ExpandIcon = isAllCollapsed ? FaExpandAlt : FaCompressAlt;
  const expandLabel = isAllCollapsed ? 'Expand All' : 'Collapse All';
  const toggleExpanded = isAllCollapsed ? onExpandAll : onCollapseAll;

  const sortItems = onSortByChange && sortOptions?.map(({ value, title, icon: Icon }) => (
    <Dropdown.Item key={value} as="button" type="button" onClick={() => onSortByChange(value)} active={sortBy === value} className="d-flex align-items-center gap-2">
      <Icon size={12} /> {title}
    </Dropdown.Item>
  ));

  const viewItems = (
    <>
      <Dropdown.Item as="button" type="button" onClick={() => onViewModeChange('grouped')} active={viewMode === 'grouped'} className="d-flex align-items-center">
        <FaSitemap className="me-2" /> Grouped View
      </Dropdown.Item>
      <Dropdown.Item as="button" type="button" onClick={() => onViewModeChange('flat')} active={viewMode === 'flat'} className="d-flex align-items-center">
        <FaList className="me-2" /> Flat View
      </Dropdown.Item>
    </>
  );

  return (
    <div className="d-flex flex-lg-wrap justify-content-between align-items-center p-3 border-bottom bg-white gap-2 rounded-top">
      <div className="budget-toolbar-main d-flex align-items-center gap-2 flex-lg-wrap flex-grow-1">
        {searchSlot && (
          <div className="budget-search-slot d-flex align-items-center bg-white rounded px-2 border border-secondary">
            {searchSlot}
          </div>
        )}

        {!!sortItems?.length && (
          <Dropdown className="d-none d-lg-block">
            <Dropdown.Toggle
              variant="outline-secondary"
              size="sm"
              className="budget-toolbar-toggle d-flex align-items-center justify-content-center p-0"
              title="Sort By"
              aria-label="Sort By"
            >
              <ActiveSortIcon size={12} />
            </Dropdown.Toggle>
            <Dropdown.Menu style={{ maxHeight: '300px', overflowY: 'auto' }}>{sortItems}</Dropdown.Menu>
          </Dropdown>
        )}

        <Dropdown className="d-none d-lg-block">
          <Dropdown.Toggle
            variant={viewMode === 'flat' ? 'primary' : 'outline-secondary'}
            size="sm"
            className="budget-toolbar-toggle d-flex align-items-center justify-content-center p-0"
            title={viewTitle}
            aria-label={viewTitle}
          >
            <ViewIcon size={12} />
          </Dropdown.Toggle>
          <Dropdown.Menu>{viewItems}</Dropdown.Menu>
        </Dropdown>

        {columnOptions && (
          <Dropdown className="d-none d-lg-block">
            <Dropdown.Toggle variant="outline-secondary" size="sm" className="d-flex align-items-center gap-2">
              <FaColumns size={12} /> Columns
            </Dropdown.Toggle>
            <Dropdown.Menu style={{ maxHeight: '300px', overflowY: 'auto' }}>
              {columnOptions.items.map(({ key, label, visible }) => (
                <Dropdown.Item key={key} as="div" onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  columnOptions.onToggle(key);
                }}>
                  <Form.Check type="checkbox" id={`col-${key}`} label={label} checked={visible} onChange={() => {}} style={{ cursor: 'pointer' }} />
                </Dropdown.Item>
              ))}
            </Dropdown.Menu>
          </Dropdown>
        )}
      </div>

      {(viewMode === 'grouped' || desktopActions) && (
        <div className="d-none d-lg-flex align-items-center gap-2 flex-shrink-0">
          {viewMode === 'grouped' && (
            <Button
              variant="outline-secondary"
              size="sm"
              className="budget-toolbar-toggle d-flex align-items-center justify-content-center p-0"
              onClick={toggleExpanded}
              title={expandLabel}
              aria-label={expandLabel}
            >
              <ExpandIcon size={12} />
            </Button>
          )}
          {desktopActions && <div className="d-flex gap-2">{desktopActions}</div>}
        </div>
      )}

      <Dropdown align="end" className="d-lg-none flex-shrink-0">
        <Dropdown.Toggle
          variant="outline-secondary"
          size="sm"
          className="budget-toolbar-toggle budget-toolbar-more d-flex align-items-center justify-content-center p-0"
          title="Budget options"
          aria-label="Budget options"
        >
          <FaEllipsisV size={14} aria-hidden="true" />
        </Dropdown.Toggle>
        <Dropdown.Menu className="budget-toolbar-menu shadow-sm">
          {mobileActions && (
            <>
              {mobileActions}
              <Dropdown.Divider />
            </>
          )}
          <Dropdown.Header>View</Dropdown.Header>
          {viewItems}
          {viewMode === 'grouped' && (
            <Dropdown.Item
              as="button"
              type="button"
              className="d-flex align-items-center gap-2"
              onClick={toggleExpanded}
            >
              <ExpandIcon size={12} /> {expandLabel}
            </Dropdown.Item>
          )}
          {!!sortItems?.length && (
            <>
              <Dropdown.Divider />
              <Dropdown.Header>Sort By</Dropdown.Header>
              {sortItems}
            </>
          )}
          {columnOptions && (
            <>
              <Dropdown.Divider />
              <Dropdown.Header>Columns</Dropdown.Header>
              {columnOptions.items.map(({ key, label, visible }) => (
                <Dropdown.Item
                  as="button"
                  type="button"
                  key={key}
                  aria-pressed={visible}
                  onClick={(event) => {
                    event.stopPropagation();
                    columnOptions.onToggle(key);
                  }}
                  className="d-flex align-items-center gap-2"
                >
                  {visible ? <FaCheckSquare size={12} /> : <FaRegSquare size={12} />}
                  {label}
                </Dropdown.Item>
              ))}
            </>
          )}
        </Dropdown.Menu>
      </Dropdown>
    </div>
  );
}
