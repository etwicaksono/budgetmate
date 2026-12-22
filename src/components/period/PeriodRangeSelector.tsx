import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Dropdown, Button, ButtonGroup } from 'react-bootstrap';
import { FaCalendarAlt } from 'react-icons/fa';
import {
  toISODate,
  parseISODate,
  formatWeekLabel,
  formatCustomRangeLabel,
} from './periodRangeUtils';
import {
  PeriodNavigationContext,
  type PeriodRange,
  type ActivePeriodMeta,
} from './periodNavigationContext';
import {
  buildCustomCalendarCells,
  buildWeekCalendarCells,
  getWeekEndDate,
  isValidWeekRange,
  normalizeToWeekStart,
  shiftYearMonth,
} from './periodRangeCalendar';
import type { CalendarCell } from './periodRangeCalendar';
import { buildQuickButtons } from './periodRangeQuickPresets';
import type { QuickButton } from './periodRangeQuickPresets';
import { renderIcon, renderCustomRangeView, renderMonthsRangeView, renderWeeksRangeView, renderYearsRangeView } from './periodRangeSelectorViews';

export {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  toISODate,
  parseISODate,
  getMonthRange,
  getYearRange,
  getWeekRange,
  getTodayRange,
  getRollingDaysRange,
  getRollingMonthsRange,
  formatMonthLabel,
  formatWeekLabel,
  formatCustomRangeLabel,
  getPresetRange,
} from './periodRangeUtils';

type ViewMode = 'custom' | 'weeks' | 'months' | 'years';

export interface PeriodRangeSelectorProps {
  label?: string;
  activePeriod?: ActivePeriodMeta;
  customRange?: PeriodRange;
  onSelectPreset?: (presetKey: string) => void;
  onSelectMonth?: (year: number, month: number) => void;
  onSelectYear?: (year: number) => void;
  onCustomChange?: (range: PeriodRange) => void;
  onApplyCustom?: (range: PeriodRange) => void;
  onQuickSelect?: (range: PeriodRange, label: string, meta?: ActivePeriodMeta) => void;
}

const VIEW_TABS: Array<{ key: ViewMode; label: string }> = [
  { key: 'custom', label: 'Custom' },
  { key: 'weeks', label: 'Weeks' },
  { key: 'months', label: 'Months' },
  { key: 'years', label: 'Years' },
];

const PeriodRangeSelector: React.FC<PeriodRangeSelectorProps> = ({
  label,
  activePeriod,
  customRange,
  onSelectPreset,
  onSelectMonth,
  onSelectYear,
  onCustomChange,
  onApplyCustom,
  onQuickSelect,
}) => {
  const context = useContext(PeriodNavigationContext);

  const contextState = context?.state;
  const contextActions = context?.actions;

  const resolvedActivePeriod: ActivePeriodMeta = useMemo(
    () => activePeriod ?? contextState?.activePeriod ?? { type: 'custom' },
    [activePeriod, contextState?.activePeriod]
  );
  const resolvedCustomRange = useMemo(
    () => customRange ?? contextState?.customRangeDraft ?? { start: '', end: '' },
    [customRange, contextState?.customRangeDraft]
  );
  const resolvedLabel = label ?? contextState?.periodLabel ?? 'This month';

  const resolvedOnSelectPreset = onSelectPreset ?? contextActions?.handleSelectPreset;
  const resolvedOnSelectMonth = onSelectMonth ?? contextActions?.handleSelectMonth;
  const resolvedOnSelectYear = onSelectYear ?? contextActions?.handleSelectYear;
  const resolvedOnCustomChange = onCustomChange ?? contextActions?.handleCustomDraftChange;
  const resolvedOnApplyCustom = onApplyCustom ?? contextActions?.handleCustomApply;
  const resolvedOnQuickSelect = onQuickSelect ?? contextActions?.handleQuickSelect;

  const [show, setShow] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<ViewMode>('custom');

  const initialDateSource = resolvedCustomRange.start
    ? parseISODate(resolvedCustomRange.start)
    : null;
  const initialDate = initialDateSource ?? new Date();

  const [visibleYear, setVisibleYear] = useState<number>(initialDate.getFullYear());
  const [visibleMonth, setVisibleMonth] = useState<number>(initialDate.getMonth());
  const [visibleWeekMonth, setVisibleWeekMonth] = useState<{ year: number; month: number }>(() => ({
    year: initialDate.getFullYear(),
    month: initialDate.getMonth(),
  }));
  const currentYear = new Date().getFullYear();
  const [yearRangeStart, setYearRangeStart] = useState<number>(currentYear - 5);
  const [yearRangeEnd, setYearRangeEnd] = useState<number>(currentYear + 6);
  const [hoveredWeekStart, setHoveredWeekStart] = useState<string | null>(null);

  useEffect(() => {
    if (resolvedCustomRange.start) {
      const startDate = parseISODate(resolvedCustomRange.start);
      if (startDate) {
        setVisibleYear(startDate.getFullYear());
        setVisibleMonth(startDate.getMonth());
        setVisibleWeekMonth({ year: startDate.getFullYear(), month: startDate.getMonth() });
      }
    }
  }, [resolvedCustomRange.start]);

  useEffect(() => {
    if (resolvedActivePeriod.type === 'month' && typeof resolvedActivePeriod.month === 'number') {
      setVisibleYear((previous) => resolvedActivePeriod.year ?? previous);
      setVisibleMonth(resolvedActivePeriod.month);
    } else if (resolvedActivePeriod.type === 'year' && resolvedActivePeriod.year) {
      setVisibleYear(resolvedActivePeriod.year);
    }
  }, [resolvedActivePeriod]);

  const quickButtons = useMemo<QuickButton[]>(() => buildQuickButtons(), []);

  const applyQuickRange = useCallback(
    (range: PeriodRange, appliedLabel: string, meta: ActivePeriodMeta = { type: 'custom' }) => {
      const normalized: PeriodRange = { start: range.start, end: range.end };
      resolvedOnCustomChange?.({ ...normalized });
      const quickSelectLabel = appliedLabel.length > 0 ? appliedLabel : formatCustomRangeLabel(normalized);
      resolvedOnQuickSelect?.(normalized, quickSelectLabel, meta);
      if (normalized.start) {
        const base = parseISODate(normalized.start) ?? new Date(normalized.start);
        setVisibleYear(base.getFullYear());
        setVisibleMonth(base.getMonth());
        if (meta.type === 'week') {
          setVisibleWeekMonth({ year: base.getFullYear(), month: base.getMonth() });
        }
      }
      if (meta.type === 'custom') {
        setActiveView('custom');
      }
    },
    [resolvedOnCustomChange, resolvedOnQuickSelect]
  );

  const handleQuickButtonClick = useCallback(
    (button: QuickButton) => {
      if (button.presetKey && resolvedOnSelectPreset) {
        resolvedOnSelectPreset(button.presetKey);
        if (button.presetKey === 'thisMonth' || button.presetKey === 'lastMonth') {
          setActiveView('months');
        } else if (button.presetKey === 'thisYear' || button.presetKey === 'lastYear') {
          setActiveView('years');
        }
        return;
      }
      const outcome = button.result();
      applyQuickRange(outcome.range, outcome.label, outcome.meta ?? { type: 'custom' });
    },
    [applyQuickRange, resolvedOnSelectPreset]
  );

  const handleDayClick = useCallback(
    (iso: string) => {
      const { start, end } = resolvedCustomRange;
      if (!start || (start && end)) {
        resolvedOnCustomChange?.({ start: iso, end: '' });
        return;
      }
      const currentDate = parseISODate(iso) ?? new Date(iso);
      const startDate = parseISODate(start) ?? new Date(start);
      if (currentDate < startDate) {
        const updated: PeriodRange = { start: iso, end: start };
        resolvedOnCustomChange?.(updated);
        resolvedOnApplyCustom?.(updated);
      } else {
        const updated: PeriodRange = { start, end: iso };
        resolvedOnCustomChange?.(updated);
        resolvedOnApplyCustom?.(updated);
      }
    },
    [resolvedCustomRange, resolvedOnApplyCustom, resolvedOnCustomChange]
  );

  const calendarCells = useMemo<CalendarCell[]>(
    () =>
      buildCustomCalendarCells({
        visibleYear,
        visibleMonth,
        rangeStart: resolvedCustomRange.start,
        rangeEnd: resolvedCustomRange.end,
      }),
    [resolvedCustomRange.end, resolvedCustomRange.start, visibleMonth, visibleYear]
  );

  const renderDayButton = useCallback(
    (cell: CalendarCell) => {
      const isActive = cell.isStart || cell.isEnd;
      const classes = ['btn', 'btn-sm', 'border-0', 'rounded-circle'];
      if (isActive) {
        classes.push('btn-success', 'text-white');
      } else {
        classes.push('btn-outline-secondary');
        if (!cell.isCurrentMonth) {
          classes.push('text-muted');
        }
      }
      const style: React.CSSProperties = {
        width: '2rem',
        height: '2rem',
        backgroundColor: !isActive && cell.inRange ? 'rgba(25,135,84,0.15)' : undefined,
      };
      return (
        <button
          key={cell.iso}
          type="button"
          className={classes.join(' ')}
          style={style}
          onClick={() => {
            handleDayClick(cell.iso);
          }}
        >
          {cell.day}
        </button>
      );
    },
    [handleDayClick]
  );

  // Check if current selection is a valid week (Mon-Sun, exactly 7 days)
  const isValidWeekSelection = useMemo(
    () => isValidWeekRange(resolvedCustomRange.start, resolvedCustomRange.end),
    [resolvedCustomRange.start, resolvedCustomRange.end]
  );

  // Week calendar cells for the weeks picker view
  const weekCalendarCells = useMemo<CalendarCell[]>(
    () =>
      buildWeekCalendarCells({
        visibleWeekMonth,
        rangeStart: resolvedCustomRange.start,
        rangeEnd: resolvedCustomRange.end,
        isValidWeekSelection,
      }),
    [isValidWeekSelection, resolvedCustomRange.end, resolvedCustomRange.start, visibleWeekMonth]
  );

  const handleWeekDayClick = useCallback(
    (iso: string) => {
      const clickedDate = parseISODate(iso) ?? new Date(iso);
      const weekStart = normalizeToWeekStart(clickedDate);
      const weekEnd = getWeekEndDate(weekStart);
      const startIso = toISODate(weekStart);
      const endIso = toISODate(weekEnd);
      const label = formatWeekLabel(weekStart, weekEnd);
      
      applyQuickRange({ start: startIso, end: endIso }, label, { type: 'week' });
    },
    [applyQuickRange]
  );

  const getWeekStartForDate = useCallback((iso: string): string => {
    const date = parseISODate(iso) ?? new Date(iso);
    const weekStart = normalizeToWeekStart(date);
    return toISODate(weekStart);
  }, []);

  const renderWeekDayButton = useCallback(
    (cell: CalendarCell, index: number) => {
      const weekStartIso = getWeekStartForDate(cell.iso);
      const isHovered = hoveredWeekStart === weekStartIso;
      const isSelected = cell.inRange;
      const isWeekStart = index % 7 === 0;
      const isWeekEnd = index % 7 === 6;
      
      const classes = ['btn', 'btn-sm', 'border-0'];
      
      // Determine background and text styling
      let backgroundColor: string | undefined;
      let textColor: string | undefined;
      
      if (isSelected) {
        backgroundColor = 'rgb(25, 135, 84)';
        textColor = '#fff';
      } else if (isHovered) {
        backgroundColor = 'rgba(25, 135, 84, 0.15)';
      }
      
      if (!cell.isCurrentMonth && !isSelected) {
        textColor = '#adb5bd';
      }
      
      const style: React.CSSProperties = {
        width: '2rem',
        height: '2rem',
        backgroundColor,
        color: textColor,
        borderRadius: isSelected
          ? isWeekStart
            ? '50% 0 0 50%'
            : isWeekEnd
            ? '0 50% 50% 0'
            : '0'
          : isHovered
          ? isWeekStart
            ? '50% 0 0 50%'
            : isWeekEnd
            ? '0 50% 50% 0'
            : '0'
          : '50%',
        transition: 'background-color 0.15s ease',
      };
      
      return (
        <button
          key={cell.iso}
          type="button"
          className={classes.join(' ')}
          style={style}
          onClick={() => handleWeekDayClick(cell.iso)}
          onMouseEnter={() => setHoveredWeekStart(weekStartIso)}
          onMouseLeave={() => setHoveredWeekStart(null)}
        >
          {cell.day}
        </button>
      );
    },
    [getWeekStartForDate, handleWeekDayClick, hoveredWeekStart]
  );

  const shiftWeekMonth = useCallback((direction: number) => {
    setVisibleWeekMonth((previous) => shiftYearMonth(previous, direction));
    setActiveView('weeks');
  }, []);

  const handleMonthClick = useCallback(
    (monthIndex: number) => {
      resolvedOnSelectMonth?.(visibleYear, monthIndex);
      setActiveView('months');
    },
    [resolvedOnSelectMonth, visibleYear]
  );

  const handleYearClick = useCallback(
    (year: number) => {
      resolvedOnSelectYear?.(year);
      setVisibleYear(year);
      setActiveView('years');
    },
    [resolvedOnSelectYear]
  );

  const handleCalendarShift = useCallback(
    (offset: number) => {
      const next = new Date(visibleYear, visibleMonth + offset, 1);
      setVisibleYear(next.getFullYear());
      setVisibleMonth(next.getMonth());
    },
    [visibleMonth, visibleYear]
  );

  const handleToggle = useCallback((nextShow: boolean | undefined) => {
    setShow(nextShow ?? false);
  }, []);

  return (
    <Dropdown show={show} onToggle={handleToggle} className="period-range-dropdown">
      <Dropdown.Toggle variant="outline-secondary" className="d-flex align-items-center justify-content-between w-100">
        <div className="d-flex align-items-center gap-2 m-auto">
          {renderIcon(FaCalendarAlt)}
          <span className="period-range-selector__year-label">{resolvedLabel}</span>
        </div>
      </Dropdown.Toggle>
      <Dropdown.Menu className="p-2 p-md-3 period-range-selector w-100">
        <ButtonGroup className="w-100 mb-3">
          {VIEW_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={activeView === tab.key ? 'success' : 'outline-secondary'}
              size="sm"
            onClick={() => {
              setActiveView(tab.key);
            }}
            >
              {tab.label}
            </Button>
          ))}
        </ButtonGroup>

        {activeView === 'custom' &&
          renderCustomRangeView({
            visibleYear,
            visibleMonth,
            calendarCells,
            quickButtons,
            renderDayButton,
            onShiftMonth: handleCalendarShift,
            onQuickButtonClick: handleQuickButtonClick,
          })}

        {activeView === 'weeks' &&
          renderWeeksRangeView({
            visibleWeekMonth,
            weekCalendarCells,
            renderWeekDayButton,
            onShiftWeekMonth: shiftWeekMonth,
            onHoverEnd: () => {
              setHoveredWeekStart(null);
            },
          })}

        {activeView === 'months' &&
          renderMonthsRangeView({
            visibleYear,
            activePeriod: resolvedActivePeriod,
            onShiftYear: (offset) => {
              setVisibleYear((year) => year + offset);
            },
            onMonthClick: handleMonthClick,
          })}

        {activeView === 'years' &&
          renderYearsRangeView({
            yearRangeStart,
            yearRangeEnd,
            activePeriod: resolvedActivePeriod,
            onShiftYears: (offset) => {
              setVisibleYear((year) => year + offset);
              setYearRangeStart((start) => start + offset);
              setYearRangeEnd((end) => end + offset);
            },
            onYearClick: handleYearClick,
          })}
      </Dropdown.Menu>
    </Dropdown>
  );
};

export default PeriodRangeSelector;
