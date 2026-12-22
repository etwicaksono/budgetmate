/**
 * Presentation blocks for the four period range selector tabs (Custom / Weeks /
 * Months / Years), extracted verbatim from `PeriodRangeSelector.tsx`.
 *
 * These are plain render functions (not components) that the selector calls
 * under the same `activeView` conditions, so the rendered React tree keeps its
 * previous shape. All state and handlers stay in the selector.
 */

import React from 'react';
import { Button } from 'react-bootstrap';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import type { IconBaseProps, IconType } from 'react-icons';
import { MONTH_NAMES, WEEKDAY_LABELS, formatMonthLabel } from './periodRangeUtils';
import type { ActivePeriodMeta } from './periodNavigationContext';
import type { CalendarCell } from './periodRangeCalendar';
import type { QuickButton } from './periodRangeQuickPresets';

export type IconRenderable = IconType | React.ComponentType<IconBaseProps>;

export const renderIcon = (
  IconComponent: IconRenderable,
  props: IconBaseProps = {}
): React.ReactNode => React.createElement(IconComponent as React.ComponentType<IconBaseProps>, props);

export interface CustomRangeViewProps {
  visibleYear: number;
  visibleMonth: number;
  calendarCells: CalendarCell[];
  quickButtons: QuickButton[];
  renderDayButton: (cell: CalendarCell) => React.ReactNode;
  onShiftMonth: (offset: number) => void;
  onQuickButtonClick: (button: QuickButton) => void;
}

export function renderCustomRangeView({
  visibleYear,
  visibleMonth,
  calendarCells,
  quickButtons,
  renderDayButton,
  onShiftMonth,
  onQuickButtonClick,
}: CustomRangeViewProps) {
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftMonth(-1);
          }}
        >
          {renderIcon(FaChevronLeft)}
        </Button>
        <span className="fw-semibold">{formatMonthLabel(visibleYear, visibleMonth)}</span>
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftMonth(1);
          }}
        >
          {renderIcon(FaChevronRight)}
        </Button>
      </div>

      <div className="calendar mb-3">
        <div className="d-grid mb-2" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {WEEKDAY_LABELS.map((weekday) => (
            <div key={weekday} className="text-center text-muted small">
              {weekday}
            </div>
          ))}
        </div>
        <div className="d-grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem' }}>
          {calendarCells.map((cell) => renderDayButton(cell))}
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2">
        {quickButtons.map((button) => (
          <Button
            key={button.label}
            size="sm"
            variant="outline-secondary"
            onClick={() => {
              onQuickButtonClick(button);
            }}
          >
            {button.label}
          </Button>
        ))}
      </div>
    </>
  );
}

export interface WeeksRangeViewProps {
  visibleWeekMonth: { year: number; month: number };
  weekCalendarCells: CalendarCell[];
  renderWeekDayButton: (cell: CalendarCell, index: number) => React.ReactNode;
  onShiftWeekMonth: (direction: number) => void;
  onHoverEnd: () => void;
}

export function renderWeeksRangeView({
  visibleWeekMonth,
  weekCalendarCells,
  renderWeekDayButton,
  onShiftWeekMonth,
  onHoverEnd,
}: WeeksRangeViewProps) {
  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-2">
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftWeekMonth(-1);
          }}
        >
          {renderIcon(FaChevronLeft)}
        </Button>
        <span className="fw-semibold">
          {formatMonthLabel(visibleWeekMonth.year, visibleWeekMonth.month)}
        </span>
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftWeekMonth(1);
          }}
        >
          {renderIcon(FaChevronRight)}
        </Button>
      </div>
      <div className="week-calendar">
        <div className="d-grid mb-2" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {WEEKDAY_LABELS.map((weekday) => (
            <div key={weekday} className="text-center text-muted small">
              {weekday}
            </div>
          ))}
        </div>
        <div
          className="d-grid"
          style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem 0' }}
          onMouseLeave={onHoverEnd}
        >
          {weekCalendarCells.map((cell, index) => renderWeekDayButton(cell, index))}
        </div>
      </div>
    </>
  );
}

export interface MonthsRangeViewProps {
  visibleYear: number;
  activePeriod: ActivePeriodMeta;
  onShiftYear: (offset: number) => void;
  onMonthClick: (monthIndex: number) => void;
}

export function renderMonthsRangeView({
  visibleYear,
  activePeriod,
  onShiftYear,
  onMonthClick,
}: MonthsRangeViewProps) {
  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-2">
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftYear(-1);
          }}
        >
          {renderIcon(FaChevronLeft)}
        </Button>
        <span className="fw-semibold">{visibleYear}</span>
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftYear(1);
          }}
        >
          {renderIcon(FaChevronRight)}
        </Button>
      </div>
      <div
        className="d-grid"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.25rem' }}
      >
        {MONTH_NAMES.map((monthName, index) => {
          const isSelected =
            activePeriod.type === 'month' &&
            activePeriod.year === visibleYear &&
            activePeriod.month === index;
          return (
            <Button
              key={monthName}
              variant={isSelected ? 'success' : 'outline-secondary'}
              onClick={() => {
                onMonthClick(index);
              }}
              style={{ padding: '0.75rem 0.5rem' }}
            >
              {monthName}
            </Button>
          );
        })}
      </div>
    </>
  );
}

export interface YearsRangeViewProps {
  yearRangeStart: number;
  yearRangeEnd: number;
  activePeriod: ActivePeriodMeta;
  /** Shifts the visible year and the 12-year window by `offset` years. */
  onShiftYears: (offset: number) => void;
  onYearClick: (year: number) => void;
}

export function renderYearsRangeView({
  yearRangeStart,
  yearRangeEnd,
  activePeriod,
  onShiftYears,
  onYearClick,
}: YearsRangeViewProps) {
  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-2">
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftYears(-12);
          }}
        >
          {renderIcon(FaChevronLeft)}
        </Button>
        <span className="fw-semibold">{`${yearRangeStart.toString()} - ${yearRangeEnd.toString()}`}</span>
        <Button
          variant="link"
          className="text-secondary p-0"
          onClick={() => {
            onShiftYears(12);
          }}
        >
          {renderIcon(FaChevronRight)}
        </Button>
      </div>
      <div
        className="d-grid"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.25rem' }}
      >
        {Array.from({ length: 12 }, (_, index) => yearRangeStart + index).map((year) => {
          const isSelected =
            activePeriod.type === 'year' && activePeriod.year === year;
          return (
            <Button
              key={year}
              variant={isSelected ? 'success' : 'outline-secondary'}
              onClick={() => {
                onYearClick(year);
              }}
              style={{ padding: '0.75rem 0.5rem' }}
            >
              {year}
            </Button>
          );
        })}
      </div>
    </>
  );
}
