import {
  buildCustomCalendarCells,
  buildWeekCalendarCells,
  getWeekEndDate,
  isValidWeekRange,
  normalizeToWeekStart,
  shiftYearMonth,
} from '../periodRangeCalendar';

const isoAt = (cells: ReturnType<typeof buildCustomCalendarCells>, iso: string) =>
  cells.find((cell) => cell.iso === iso);

describe('normalizeToWeekStart / getWeekEndDate', () => {
  it('normalises a Sunday to the preceding Monday', () => {
    expect(normalizeToWeekStart(new Date(2026, 11, 20)).getDay()).toBe(1);
    expect(normalizeToWeekStart(new Date(2026, 11, 20)).getDate()).toBe(14);
  });

  it('keeps a Monday unchanged', () => {
    const monday = normalizeToWeekStart(new Date(2026, 11, 14));
    expect([monday.getDay(), monday.getDate()]).toEqual([1, 14]);
  });

  it('normalises across a year boundary (Thu 1 Jan 2026 -> Mon 29 Dec 2025)', () => {
    const start = normalizeToWeekStart(new Date(2026, 0, 1));
    expect([start.getFullYear(), start.getMonth(), start.getDate()]).toEqual([2025, 11, 29]);
  });

  it('accepts an ISO string and strips the time to local midnight', () => {
    const fromString = normalizeToWeekStart('2026-12-20T15:30:00');
    expect([fromString.getHours(), fromString.getMinutes(), fromString.getDate()]).toEqual([
      0, 0, 14,
    ]);
  });

  it('does not mutate the input date', () => {
    const input = new Date(2026, 11, 20);
    normalizeToWeekStart(input);
    expect(input.getDate()).toBe(20);
  });

  it('returns the Sunday six days after the week start', () => {
    const end = getWeekEndDate(new Date(2026, 11, 14));
    expect([end.getDay(), end.getDate()]).toEqual([0, 20]);
  });
});

describe('shiftYearMonth', () => {
  it('moves December forward into January of the next year', () => {
    expect(shiftYearMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
  });

  it('moves January backward into December of the previous year', () => {
    expect(shiftYearMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });

  it('keeps the year inside the same calendar year', () => {
    expect(shiftYearMonth({ year: 2026, month: 5 }, -1)).toEqual({ year: 2026, month: 4 });
    expect(shiftYearMonth({ year: 2026, month: 5 }, 1)).toEqual({ year: 2026, month: 6 });
  });
});

describe('buildCustomCalendarCells', () => {
  const empty = { rangeStart: '', rangeEnd: '' };

  it('always produces 42 cells starting on a Monday', () => {
    const cells = buildCustomCalendarCells({ visibleYear: 2026, visibleMonth: 11, ...empty });
    expect(cells).toHaveLength(42);
    expect(new Date(2026, 10, 30).getDay()).toBe(1); // Mon 30 Nov 2026
    expect(cells[0]?.iso).toBe('2026-11-30');
  });

  it('includes leading/trailing cells from other months', () => {
    // December 2026 starts on a Tuesday: 1 leading November cell and the grid
    // runs through 10 January 2027.
    const cells = buildCustomCalendarCells({ visibleYear: 2026, visibleMonth: 11, ...empty });
    expect(cells[0]).toMatchObject({ iso: '2026-11-30', day: 30, isCurrentMonth: false });
    expect(cells[41]).toMatchObject({ iso: '2027-01-10', day: 10, isCurrentMonth: false });
    expect(cells[1]).toMatchObject({ iso: '2026-12-01', day: 1, isCurrentMonth: true });
    expect(cells.filter((cell) => cell.isCurrentMonth)).toHaveLength(31);
  });

  it('starts the grid on the 1st when the month begins on a Monday', () => {
    // December 2025 is a Monday.
    const cells = buildCustomCalendarCells({ visibleYear: 2025, visibleMonth: 11, ...empty });
    expect(cells[0]).toMatchObject({ iso: '2025-12-01', isCurrentMonth: true });
    expect(cells[41]?.iso).toBe('2026-01-11');
  });

  it('marks start/end exactly and highlights the days strictly between them', () => {
    const cells = buildCustomCalendarCells({
      visibleYear: 2026,
      visibleMonth: 11,
      rangeStart: '2026-12-10',
      rangeEnd: '2026-12-15',
    });
    expect(isoAt(cells, '2026-12-10')).toMatchObject({ isStart: true, isEnd: false, inRange: false });
    for (const day of ['11', '12', '13', '14']) {
      expect(isoAt(cells, `2026-12-${day}`)).toMatchObject({ isStart: false, isEnd: false, inRange: true });
    }
    expect(isoAt(cells, '2026-12-15')).toMatchObject({ isStart: false, isEnd: true, inRange: false });
    expect(isoAt(cells, '2026-12-09')).toMatchObject({ isStart: false, isEnd: false, inRange: false });
    expect(isoAt(cells, '2026-12-16')).toMatchObject({ isStart: false, isEnd: false, inRange: false });
  });

  it('highlights a reversed range using min/max while keeping the flags on the raw start/end', () => {
    const cells = buildCustomCalendarCells({
      visibleYear: 2026,
      visibleMonth: 11,
      rangeStart: '2026-12-15',
      rangeEnd: '2026-12-10',
    });
    expect(isoAt(cells, '2026-12-15')).toMatchObject({ isStart: true, isEnd: false, inRange: false });
    expect(isoAt(cells, '2026-12-10')).toMatchObject({ isStart: false, isEnd: true, inRange: false });
    for (const day of ['11', '12', '13', '14']) {
      expect(isoAt(cells, `2026-12-${day}`)?.inRange).toBe(true);
    }
  });

  it('does not highlight anything when only a start date is selected', () => {
    const cells = buildCustomCalendarCells({
      visibleYear: 2026,
      visibleMonth: 11,
      rangeStart: '2026-12-10',
      rangeEnd: '',
    });
    expect(isoAt(cells, '2026-12-10')).toMatchObject({ isStart: true, inRange: false });
    expect(cells.some((cell) => cell.inRange)).toBe(false);
    expect(cells.filter((cell) => cell.isStart || cell.isEnd)).toHaveLength(1);
  });
});

describe('isValidWeekRange', () => {
  it('accepts a Monday to Sunday range of exactly seven days', () => {
    expect(isValidWeekRange('2026-12-14', '2026-12-20')).toBe(true);
  });

  it('accepts a week that spans a year boundary', () => {
    // Mon 29 Dec 2025 -> Sun 4 Jan 2026
    expect(isValidWeekRange('2025-12-29', '2026-01-04')).toBe(true);
  });

  it('rejects a range that is not aligned to Monday/Sunday', () => {
    expect(isValidWeekRange('2026-12-15', '2026-12-21')).toBe(false);
    expect(isValidWeekRange('2026-12-14', '2026-12-21')).toBe(false);
  });

  it('rejects an incomplete selection', () => {
    expect(isValidWeekRange('', '2026-12-20')).toBe(false);
    expect(isValidWeekRange('2026-12-14', '')).toBe(false);
    expect(isValidWeekRange('', '')).toBe(false);
  });
});

describe('buildWeekCalendarCells', () => {
  it('highlights the whole selected week inclusively (Monday..Sunday)', () => {
    const rangeStart = '2026-12-14';
    const rangeEnd = '2026-12-20';
    const cells = buildWeekCalendarCells({
      visibleWeekMonth: { year: 2026, month: 11 },
      rangeStart,
      rangeEnd,
      isValidWeekSelection: isValidWeekRange(rangeStart, rangeEnd),
    });
    expect(cells).toHaveLength(42);
    const highlighted = cells.filter((cell) => cell.inRange);
    expect(highlighted.map((cell) => cell.iso)).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17',
      '2026-12-18', '2026-12-19', '2026-12-20',
    ]);
    expect(isoAt(cells, '2026-12-14')).toMatchObject({ isStart: true, isEnd: false });
    expect(isoAt(cells, '2026-12-20')).toMatchObject({ isStart: false, isEnd: true });
    expect(isoAt(cells, '2026-12-13')?.inRange).toBe(false);
    expect(isoAt(cells, '2026-12-21')?.inRange).toBe(false);
  });

  it('highlights nothing when the selection is not a valid week', () => {
    const rangeStart = '2026-12-15';
    const rangeEnd = '2026-12-21';
    const cells = buildWeekCalendarCells({
      visibleWeekMonth: { year: 2026, month: 11 },
      rangeStart,
      rangeEnd,
      isValidWeekSelection: isValidWeekRange(rangeStart, rangeEnd),
    });
    expect(cells.some((cell) => cell.inRange || cell.isStart || cell.isEnd)).toBe(false);
  });

  it('builds the grid for a month that starts on a Monday and crosses the year', () => {
    const cells = buildWeekCalendarCells({
      visibleWeekMonth: { year: 2025, month: 11 },
      rangeStart: '',
      rangeEnd: '',
      isValidWeekSelection: false,
    });
    expect(cells[0]?.iso).toBe('2025-12-01');
    expect(cells[41]?.iso).toBe('2026-01-11');
    expect(cells[41]?.isCurrentMonth).toBe(false);
  });
});
