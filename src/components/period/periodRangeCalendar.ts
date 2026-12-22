/**
 * Pure calendar helpers for the period range selector.
 *
 * Extracted verbatim from `PeriodRangeSelector.tsx` so the grid maths and the
 * highlight rules (exclusive bounds for the custom range, inclusive bounds for
 * whole weeks) can be unit tested without rendering. All dates are local
 * date/time, matching the selector's existing behaviour.
 */

import { toISODate, parseISODate } from './periodRangeUtils';

export interface CalendarCell {
  iso: string;
  day: number;
  isCurrentMonth: boolean;
  isStart: boolean;
  isEnd: boolean;
  inRange: boolean;
}

export const normalizeToWeekStart = (input: Date | string): Date => {
  const base = input instanceof Date ? new Date(input) : new Date(input);
  const offset = (base.getDay() + 6) % 7;
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() - offset);
  return base;
};

export const getWeekEndDate = (startDate: Date): Date => {
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);
  return endDate;
};

/** Moves a `{ year, month }` cursor by whole months, rolling over the year. */
export function shiftYearMonth(
  previous: { year: number; month: number },
  direction: number
): { year: number; month: number } {
  let year = previous.year;
  let month = previous.month + direction;
  while (month < 0) {
    month += 12;
    year -= 1;
  }
  while (month > 11) {
    month -= 12;
    year += 1;
  }
  return { year, month };
}

interface CustomCalendarCellsParams {
  visibleYear: number;
  visibleMonth: number;
  /** Current custom-range draft bounds; days strictly between them are highlighted. */
  rangeStart: string;
  rangeEnd: string;
}

/** Builds the 42-cell (6 week) Monday-first grid for the custom-range tab. */
export function buildCustomCalendarCells({
  visibleYear,
  visibleMonth,
  rangeStart,
  rangeEnd,
}: CustomCalendarCellsParams): CalendarCell[] {
  const firstOfMonth = new Date(visibleYear, visibleMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const calendarStart = new Date(visibleYear, visibleMonth, 1 - startOffset);
  const cells: CalendarCell[] = [];
  const startTime = rangeStart
    ? (parseISODate(rangeStart) ?? new Date(rangeStart)).getTime()
    : null;
  const endTime = rangeEnd
    ? (parseISODate(rangeEnd) ?? new Date(rangeEnd)).getTime()
    : null;
  for (let index = 0; index < 42; index += 1) {
    const current = new Date(calendarStart);
    current.setDate(calendarStart.getDate() + index);
    const iso = toISODate(current);
    const currentTime = current.getTime();
    const isStart = !!startTime && currentTime === startTime;
    const isEnd = !!endTime && currentTime === endTime;
    const inRange =
      !!startTime &&
      !!endTime &&
      currentTime > Math.min(startTime, endTime) &&
      currentTime < Math.max(startTime, endTime);
    cells.push({
      iso,
      day: current.getDate(),
      isCurrentMonth: current.getMonth() === visibleMonth,
      isStart,
      isEnd,
      inRange,
    });
  }
  return cells;
}

// Check if current selection is a valid week (Mon-Sun, exactly 7 days)
export function isValidWeekRange(start: string, end: string): boolean {
  if (!start || !end) return false;

  const startDate = parseISODate(start) ?? new Date(start);
  const endDate = parseISODate(end) ?? new Date(end);

  // Check if start is Monday (day 1 in JS after adjustment)
  const startDay = startDate.getDay();
  const isStartMonday = startDay === 1;

  // Check if end is Sunday (day 0 in JS)
  const endDay = endDate.getDay();
  const isEndSunday = endDay === 0;

  // Check if exactly 6 days apart (Mon to Sun = 6 days difference)
  const daysDiff = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const isSevenDays = daysDiff === 6;

  return isStartMonday && isEndSunday && isSevenDays;
}

interface WeekCalendarCellsParams {
  visibleWeekMonth: { year: number; month: number };
  rangeStart: string;
  rangeEnd: string;
  /** Pre-computed `isValidWeekRange(...)`; when false the selection is not highlighted. */
  isValidWeekSelection: boolean;
}

// Week calendar cells for the weeks picker view
export function buildWeekCalendarCells({
  visibleWeekMonth,
  rangeStart,
  rangeEnd,
  isValidWeekSelection,
}: WeekCalendarCellsParams): CalendarCell[] {
  const { year, month } = visibleWeekMonth;
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const calendarStart = new Date(year, month, 1 - startOffset);
  const cells: CalendarCell[] = [];

  // Only use selection if it's a valid week
  const selectedStartTime = isValidWeekSelection && rangeStart
    ? (parseISODate(rangeStart) ?? new Date(rangeStart)).getTime()
    : null;
  const selectedEndTime = isValidWeekSelection && rangeEnd
    ? (parseISODate(rangeEnd) ?? new Date(rangeEnd)).getTime()
    : null;

  for (let index = 0; index < 42; index += 1) {
    const current = new Date(calendarStart);
    current.setDate(calendarStart.getDate() + index);
    const iso = toISODate(current);
    const currentTime = current.getTime();
    const isStart = !!selectedStartTime && currentTime === selectedStartTime;
    const isEnd = !!selectedEndTime && currentTime === selectedEndTime;
    const inRange =
      !!selectedStartTime &&
      !!selectedEndTime &&
      currentTime >= selectedStartTime &&
      currentTime <= selectedEndTime;
    cells.push({
      iso,
      day: current.getDate(),
      isCurrentMonth: current.getMonth() === month,
      isStart,
      isEnd,
      inRange,
    });
  }
  return cells;
}
