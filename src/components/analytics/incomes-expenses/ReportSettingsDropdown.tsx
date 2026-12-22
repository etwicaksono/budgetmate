import { Dropdown, Form } from 'react-bootstrap';
import { RiListSettingsLine } from 'react-icons/ri';

interface ReportSettingsDropdownProps {
  /** Controlled visibility (the parent owns the open state). */
  show: boolean;
  onToggle: (isOpen: boolean) => void;
  numberOfColumns: number;
  onNumberOfColumnsChange?: ((value: number) => void) | undefined;
  showPercentageDiff: boolean;
  onShowPercentageDiffChange: (value: boolean) => void;
  showAverageColumn: boolean;
  onShowAverageColumnChange: (value: boolean) => void;
}

/**
 * Report settings (number of columns, percentage difference, average column).
 * Controlled dropdown; markup, labels, accessible names and styles are kept
 * literally from the original single-file component.
 */
export function ReportSettingsDropdown({
  show,
  onToggle,
  numberOfColumns,
  onNumberOfColumnsChange,
  showPercentageDiff,
  onShowPercentageDiffChange,
  showAverageColumn,
  onShowAverageColumnChange,
}: ReportSettingsDropdownProps) {
  return (
    <Dropdown
      className="d-none d-md-block"
      show={show}
      onToggle={(isOpen) => onToggle(isOpen ?? false)}
    >
      <Dropdown.Toggle
        variant="outline-secondary"
        size="sm"
        className="d-flex align-items-center justify-content-center p-1"
        style={{ width: '36px', height: '36px' }}
        aria-label="Report settings"
        title="Report settings"
      >
        <RiListSettingsLine size={18} />
      </Dropdown.Toggle>

      <Dropdown.Menu
        align="end"
        style={{
          minWidth: '220px',
          padding: '16px',
          borderRadius: '12px',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.15)',
          border: '1px solid #e5e7eb',
          marginTop: '8px',
        }}
      >
        <div style={{ marginBottom: '8px' }}>
          <span style={{ fontSize: '14px', fontWeight: '600', color: '#374151' }}>
            Number of columns
          </span>
        </div>
        <div className="d-flex align-items-center gap-2 mb-3">
          <Form.Range
            min={2}
            max={6}
            value={numberOfColumns}
            onChange={(e) => onNumberOfColumnsChange?.(Number(e.target.value))}
            style={{ flex: 1 }}
          />
        </div>
        <div className="d-flex justify-content-between px-1" style={{ fontSize: '12px', color: '#6b7280', marginTop: '-8px', marginBottom: '12px' }}>
          <span>2</span>
          <span>3</span>
          <span>4</span>
          <span>5</span>
          <span>6</span>
        </div>

        <hr style={{ margin: '12px 0', borderColor: '#e5e7eb' }} />

        <Form.Check
          type="switch"
          id="show-percentage"
          label="Show percentage difference"
          checked={showPercentageDiff}
          onChange={() => onShowPercentageDiffChange(!showPercentageDiff)}
          style={{ fontSize: '14px' }}
        />

        <Form.Check
          type="switch"
          id="show-average-column"
          label="Show average column"
          checked={showAverageColumn}
          onChange={() => onShowAverageColumnChange(!showAverageColumn)}
          style={{ fontSize: '14px', marginTop: '12px' }}
        />

      </Dropdown.Menu>
    </Dropdown>
  );
}
