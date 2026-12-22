/**
 * Summary cards and loading skeletons for the Budgets page, extracted verbatim
 * from `app/(app)/budgets/page.tsx`. Plain render functions so the React tree
 * keeps its previous shape; the page passes its currency formatters in.
 */

import { ListGroup, OverlayTrigger, Placeholder, Tooltip } from 'react-bootstrap';
import { FaInfoCircle } from 'react-icons/fa';

interface BudgetSummaryBarProps {
  label: string;
  spent: number;
  basicLimit: number;
  extendLimit: number;
  isProjection?: boolean;
  formatCurrency: (value: number) => string;
  formatShort: (value: number) => string;
}

export function renderSummaryBar({
  label,
  spent,
  basicLimit,
  extendLimit,
  isProjection = false,
  formatCurrency,
  formatShort,
}: BudgetSummaryBarProps) {
  const budget = basicLimit + extendLimit;
  const absSpent = Math.abs(spent);
  const truePercentage = budget > 0 ? (absSpent / budget) * 100 : (absSpent > 0 ? 100 : 0);
  const isOver    = truePercentage > 100;
  const isAtLimit = truePercentage === 100;
  const barWidth  = Math.min(truePercentage, 100);
  const overageStr = isOver ? `+${(truePercentage - 100).toFixed(1)}%` : null;

  const ORANGE = '#f97316';
  let variant = 'success';
  if (isOver) variant = 'danger';
  else if (truePercentage >= 80) variant = 'warning';
  else if (isProjection) variant = 'info';

  const badge = (
    <div className="d-flex align-items-center gap-1">
      {overageStr && (
        <span className="badge bg-danger text-white" style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px' }}>
          {overageStr}
        </span>
      )}
      <span
        className={`badge bg-${variant} bg-opacity-10 text-${variant} fw-bold px-2 py-1 border border-${variant} border-opacity-25`}
        style={isAtLimit ? { backgroundColor: `${ORANGE}1a`, color: ORANGE, borderColor: `${ORANGE}40` } : {}}
      >
        {Math.min(truePercentage, 100).toFixed(1)}%
      </span>
    </div>
  );

  const progressBar = (
    <div className="progress w-100" style={{ height: '8px', backgroundColor: 'var(--bs-gray-200)', borderRadius: '4px' }}>
      <div
        className={`progress-bar${isOver ? ' bg-danger progress-bar-striped progress-bar-animated' : isAtLimit ? '' : ` bg-${variant}`}${isProjection && !isOver ? ' progress-bar-striped opacity-75' : ''}`}
        role="progressbar"
        style={{
          width: `${barWidth}%`,
          transition: 'width 0.5s ease-in-out',
          ...(isAtLimit ? { backgroundColor: ORANGE } : {})
        }}
      />
    </div>
  );

  const summaryTooltipId = `summary-tooltip-${label.replace(/\s+/g, '-').toLowerCase()}`;

  const infoIcon = budget > 0 ? (
    <OverlayTrigger
      placement="top"
      overlay={
        <Tooltip id={summaryTooltipId}>
          <div className="text-start" style={{ fontSize: '12px', lineHeight: 1.6 }}>
            <div>Basic: <strong>{formatCurrency(basicLimit)}</strong></div>
            {extendLimit > 0 && (
              <div style={{ color: '#fbbf24' }}>Extend: <strong>{formatCurrency(extendLimit)}</strong></div>
            )}
            <hr className="my-1 border-secondary opacity-50" />
            <div>Total budget: <strong>{formatCurrency(budget)}</strong></div>
            <div style={budget - absSpent < 0 ? { color: '#f87171' } : {}}>
              Remaining: <strong>{formatCurrency(budget - absSpent)}</strong>
            </div>
            {isProjection && (
              <div className="mt-1 pt-1 border-top border-secondary border-opacity-50 text-info fst-italic" style={{ fontSize: '10px' }}>
                *Annualized projection based on current monthly average
              </div>
            )}
          </div>
        </Tooltip>
      }
    >
      <span className="text-muted d-inline-flex align-items-center ms-1" style={{ cursor: 'help', opacity: 0.55 }}>
        <FaInfoCircle size={12} />
      </span>
    </OverlayTrigger>
  ) : null;

  // Mobile limits: compact format; tooltip shows full
  const limitsCompact = (
    <div className="d-flex flex-wrap align-items-baseline gap-1" style={{ fontSize: '12px' }}>
      <span className="text-muted opacity-75">/</span>
      <span className="text-secondary">{formatShort(basicLimit)}</span>
      {extendLimit > 0 && (
        <span style={{ color: '#d97706', fontWeight: 500 }}>+ {formatShort(extendLimit)}</span>
      )}
      {infoIcon}
    </div>
  );

  return (
    <div className="p-3 bg-white rounded-3 shadow-sm border" style={{ borderColor: 'var(--bs-gray-200)' }}>
      {/* ── MOBILE layout ── */}
      <div className="d-md-none">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <div className="text-muted fw-bold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>{label}</div>
          {badge}
        </div>
        <div className={`fw-bold mb-1 ${isOver ? 'text-danger' : 'text-dark'}`} style={{ fontSize: '1.15rem' }}>
          {formatShort(absSpent)}
        </div>
        <div className="mb-2">{limitsCompact}</div>
        {progressBar}
      </div>

      {/* ── DESKTOP layout (original compact horizontal) ── */}
      <div className="d-none d-md-block">
        <div className="d-flex justify-content-between align-items-end mb-3">
          <div>
            <div className="text-muted fw-bold text-uppercase mb-1" style={{ fontSize: '11px', letterSpacing: '0.5px' }}>{label}</div>
            <div className="fs-5 fw-bold text-dark d-flex align-items-baseline gap-2">
              <span className={isOver ? 'text-danger' : ''}>{formatCurrency(absSpent)}</span>
              <span className="text-muted fs-6 fw-normal">/</span>
              <span className="fs-6 text-secondary">{formatCurrency(basicLimit)}</span>
              {extendLimit > 0 && (
                <span className="fs-6" style={{ color: '#d97706', fontWeight: 500 }}>+ {formatCurrency(extendLimit)}</span>
              )}
              {infoIcon}
            </div>
          </div>
          <div className="text-end">{badge}</div>
        </div>
        {progressBar}
      </div>
    </div>
  );
}

export function renderSummaryBarSkeleton(key: string) {
  return (
    <div key={key} className="p-3 bg-white rounded-3 shadow-sm border" style={{ borderColor: 'var(--bs-gray-200)' }}>
      <Placeholder animation="glow">
        <Placeholder xs={4} className="d-block mb-3" style={{ height: '12px' }} />
        <Placeholder xs={6} className="d-block mb-2" style={{ height: '24px' }} />
        <Placeholder xs={8} className="d-block mb-3" style={{ height: '12px' }} />
        <Placeholder xs={12} className="d-block rounded" style={{ height: '8px' }} />
      </Placeholder>
    </div>
  );
}

export function renderBudgetListSkeleton() {
  return (
    <ListGroup>
      {Array.from({ length: 4 }).map((_, index) => (
        <ListGroup.Item key={`budget-skeleton-${index}`} className="p-3 overflow-hidden">
          <div className="d-flex align-items-center gap-3">
            <Placeholder animation="glow">
              <Placeholder className="rounded" style={{ width: '20px', height: '20px' }} />
            </Placeholder>
            <Placeholder animation="glow">
              <Placeholder className="rounded" style={{ width: '32px', height: '32px' }} />
            </Placeholder>
            <div className="flex-grow-1">
              <Placeholder animation="glow">
                <Placeholder xs={4} className="d-block mb-2" style={{ height: '16px' }} />
                <Placeholder xs={12} className="d-block mb-2 rounded" style={{ height: '10px' }} />
                <Placeholder xs={9} className="d-block rounded" style={{ height: '10px' }} />
              </Placeholder>
            </div>
          </div>
        </ListGroup.Item>
      ))}
    </ListGroup>
  );
}
