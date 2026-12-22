/**
 * Scoped CSS of the Incomes & Expenses report, injected as a <style> string by
 * the report component (NOT migrated to a CSS module on purpose: the rules
 * depend on the `.incomes-expenses-report` wrapper class and the
 * `data-h-fit` attribute toggled by the ResizeObserver).
 */
export const REPORT_STYLES = `
        .incomes-expenses-report .table {
          margin-bottom: 0;
        }
        .incomes-expenses-report .table th {
          border-top: none;
          font-weight: 600;
          padding: 1rem;
          background-color: #f8f9fa;
        }
        .incomes-expenses-report .table td {
          padding: 0.75rem 1rem;
          vertical-align: middle;
        }
        .incomes-expenses-report .table-sticky-scroll {
          /* Fallback while the fit is being measured: keep wide tables scrollable. */
          overflow-x: auto;
        }
        /* When the table fits its container the wrapper is not a scroll container,
           so the sticky header can pin to the viewport while the page scrolls. */
        .incomes-expenses-report .table-sticky-scroll[data-h-fit] {
          overflow-x: visible;
        }
        .incomes-expenses-report .table-sticky-scroll thead th {
          position: sticky;
          top: calc(var(--navbar-height, 73px) - 1px);
          z-index: var(--z-sticky-table-header);
        }
        .incomes-expenses-report .total-row {
          background-color: #f8f9fa;
          font-weight: 600;
        }
        .incomes-expenses-report .margin-row {
          background-color: #f8f9fa;
          font-weight: 600;
          font-size: 0.95rem;
        }
        .incomes-expenses-report .total-income {
          color: #198754;
        }
        .incomes-expenses-report .total-expense {
          color: #dc3545;
        }
        .incomes-expenses-report .parent-row:hover {
          background-color: #f8f9fa;
        }
        .incomes-expenses-report .child-row {
          background-color: #fafbfc;
        }
      `;
