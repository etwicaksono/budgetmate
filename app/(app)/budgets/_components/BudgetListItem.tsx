/**
 * Budget list row (mobile + desktop layout) for the Budgets page, extracted
 * verbatim from `app/(app)/budgets/page.tsx`. A plain render function so the
 * React tree keeps its previous shape; the page owns all state and handlers.
 */

import React from 'react';
import { FaChevronRight, FaEdit, FaListUl } from 'react-icons/fa';
import { getLegacyFaIconComponent } from '@/utils/iconUtils';
import { BudgetProgressBar } from '@/components/budgets/BudgetProgressBar';
import type { CombinedBudgetItem } from '@/lib/budgets/types';

interface BudgetListItemProps {
  item: CombinedBudgetItem;
  isChild?: boolean;
  listViewMode: 'grouped' | 'flat';
  expandedCategories: Record<string, boolean>;
  hoveredItemId: string | null;
  showProjections: boolean;
  toggleCategory: (e: React.MouseEvent, categoryId: string) => void;
  handleShowTransactions: (item: CombinedBudgetItem) => void;
  handleEdit: (categoryId: string) => void;
  setHoveredItemId: (id: string | null) => void;
}

export function renderBudgetItem({
  item,
  isChild = false,
  listViewMode,
  expandedCategories,
  hoveredItemId,
  showProjections,
  toggleCategory,
  handleShowTransactions,
  handleEdit,
  setHoveredItemId,
}: BudgetListItemProps) {
  const IconComponent = getLegacyFaIconComponent(item.category.icon || 'FaGift');
  const categoryColor = item.category.color || '#6c757d';
  const hasChildren = !isChild && item.children && item.children.length > 0;

  const chevron = (
    <div
      style={{ width: '20px', cursor: 'pointer', visibility: hasChildren ? 'visible' : 'hidden', flexShrink: 0 }}
      onClick={(e) => { e.stopPropagation(); toggleCategory(e, item.category.id); }}
    >
      <FaChevronRight
        size={12}
        style={{
          transform: expandedCategories[item.category.id] ? 'rotate(90deg)' : 'none',
          transition: 'transform 0.2s',
          color: 'var(--bs-secondary)'
        }}
      />
    </div>
  );

  const iconEl = (
    <div
      className="flex-shrink-0"
      style={{ backgroundColor: categoryColor, width: '32px', height: '32px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <IconComponent size={14} color="#fff" />
    </div>
  );

  const transactionsButton = (
    <button
      className="btn btn-sm btn-link text-muted p-1"
      style={{ flexShrink: 0 }}
      onClick={(e) => { e.stopPropagation(); handleShowTransactions(item); }}
      aria-label={`View ${item.category.name} transactions`}
      title="View transactions"
    >
      <FaListUl size={15} />
    </button>
  );

  return (
    <>
      {/* ── MOBILE LAYOUT (hidden on md+) ── */}
      <div
        className={`d-md-none px-3 py-3 ${isChild ? 'bg-light border-top' : ''}`}
        style={{
          borderBottom: isChild ? 'none' : '1px solid var(--bs-gray-200)',
          borderLeft: hoveredItemId === item.category.id ? '4px solid var(--bs-primary)' : '4px solid transparent',
          backgroundColor: hoveredItemId === item.category.id ? 'var(--bs-light)' : (isChild ? 'var(--bs-light)' : 'transparent'),
          cursor: 'pointer',
          transition: 'all 0.2s'
        }}
        onTouchStart={() => setHoveredItemId(item.category.id)}
        onClick={(e) => {
          if (!isChild && hasChildren) {
            toggleCategory(e, item.category.id);
          } else {
            handleShowTransactions(item);
          }
        }}
      >
        {/* Header row: chevron + icon + name + edit */}
        <div className="d-flex align-items-center gap-2 mb-2">
          {!isChild && listViewMode === 'grouped' ? chevron : <div style={{ width: '20px', flexShrink: 0 }} />}
          {iconEl}
          <span className="fw-semibold flex-grow-1 d-flex align-items-center flex-wrap" style={{ fontSize: '14px', lineHeight: 1.3 }}>
            {item.parentName && listViewMode === 'flat' ? (
              <>
                <span className="text-muted fw-normal me-1 text-truncate" title={item.parentName} style={{ maxWidth: '40%' }}>
                  {item.parentName}
                </span>
                <FaChevronRight size={8} className="text-muted me-1 opacity-50 flex-shrink-0" />
              </>
            ) : null}
            <span className="text-truncate" title={item.category.name}>{item.category.name}</span>
          </span>
          {transactionsButton}
          {(!hasChildren || isChild || listViewMode === 'flat') && (
            <button
              className="btn btn-sm btn-link text-muted p-1"
              style={{ flexShrink: 0 }}
              onClick={(e) => { e.stopPropagation(); handleEdit(item.category.id); }}
              aria-label={`Edit ${item.category.name} budget`}
            >
              <FaEdit size={15} />
            </button>
          )}
        </div>
        {/* Progress bars stacked */}
        <div className={isChild ? 'ps-0' : 'ps-4'}>
          <BudgetProgressBar spent={item.spentMonthly} basicLimit={item.basicMonthly} extendLimit={item.extendMonthly} label="Monthly Pace" isParent={!isChild} />
          <BudgetProgressBar spent={showProjections ? item.projectedAnnual : item.spentAnnual} basicLimit={item.basicAnnual} extendLimit={item.extendAnnual} label={showProjections ? "Projected Annual Pace" : "Annual Pace"} isParent={!isChild} isProjection={showProjections} />
        </div>
      </div>

      {/* ── DESKTOP LAYOUT (hidden on mobile) ── */}
      <div
        className={`d-none d-md-flex justify-content-between align-items-center w-100 px-3 py-3 ${isChild ? 'border-top' : ''}`}
        style={{
          cursor: 'pointer',
          transition: 'all 0.2s',
          borderBottom: isChild ? 'none' : '1px solid var(--bs-gray-200)',
          borderLeft: hoveredItemId === item.category.id ? '4px solid var(--bs-primary)' : '4px solid transparent',
          backgroundColor: hoveredItemId === item.category.id ? 'var(--bs-light)' : (isChild ? 'var(--bs-light)' : 'transparent')
        }}
        onClick={(e) => {
          if (!isChild && hasChildren) {
            toggleCategory(e, item.category.id);
          } else {
            handleShowTransactions(item);
          }
        }}
        onMouseEnter={() => setHoveredItemId(item.category.id)}
        onMouseLeave={() => setHoveredItemId(null)}
      >
        <div className="d-flex align-items-center" style={{ width: '25%', minWidth: '200px' }}>
          {!isChild && listViewMode === 'grouped' ? chevron : <div style={{ width: '20px' }} />}
          <div className="mx-2">{iconEl}</div>
          <span className="fw-semibold text-truncate d-flex align-items-center" style={{ fontSize: '15px' }}>
            {item.parentName && listViewMode === 'flat' ? (
              <>
                <span className="text-muted fw-normal me-1 text-truncate" title={item.parentName} style={{ maxWidth: '40%' }}>
                  {item.parentName}
                </span>
                <FaChevronRight size={8} className="text-muted me-1 opacity-50 flex-shrink-0" />
              </>
            ) : null}
            <span className="text-truncate" title={item.category.name}>{item.category.name}</span>
          </span>
        </div>

        <div className="flex-grow-1 px-4 d-flex gap-4 align-items-center">
          <BudgetProgressBar spent={item.spentMonthly} basicLimit={item.basicMonthly} extendLimit={item.extendMonthly} label="Monthly Pace" isParent={!isChild} />
          <BudgetProgressBar spent={showProjections ? item.projectedAnnual : item.spentAnnual} basicLimit={item.basicAnnual} extendLimit={item.extendAnnual} label={showProjections ? "Projected Annual Pace" : "Annual Pace"} isParent={!isChild} isProjection={showProjections} />
        </div>

        <div className="d-flex justify-content-end align-items-center gap-2 pe-3" style={{ width: '88px' }}>
          <div
            className="text-muted"
            style={{ opacity: hoveredItemId === item.category.id ? 0.8 : 0, transition: 'opacity 0.2s', zIndex: 10, cursor: 'pointer' }}
            onClick={(e) => { e.stopPropagation(); handleShowTransactions(item); }}
            title="View transactions"
            aria-label={`View ${item.category.name} transactions`}
          >
            <FaListUl size={16} />
          </div>
          {(!hasChildren || isChild || listViewMode === 'flat') && (
            <button
              className="btn btn-sm btn-link text-muted p-0 border-0"
              style={{ opacity: hoveredItemId === item.category.id ? 0.8 : 0, transition: 'opacity 0.2s', zIndex: 10 }}
              onClick={(e) => { e.stopPropagation(); handleEdit(item.category.id); }}
              aria-label={`Edit ${item.category.name} budget`}
              title="Edit budget"
            >
              <FaEdit size={16} />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
