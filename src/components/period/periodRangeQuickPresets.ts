/**
 * Quick-range presets shown under the custom calendar in the period range selector.
 *
 * The `result` factories stay lazy so each range is computed at click time, not
 * at render time.
 */

import {
  getWeekRange,
  getTodayRange,
  getRollingDaysRange,
  getRollingMonthsRange,
  getPresetRange,
} from './periodRangeUtils';
import type { PeriodRange, ActivePeriodMeta } from './periodNavigationContext';

export interface QuickButtonResult {
  range: PeriodRange;
  label: string;
  meta?: ActivePeriodMeta;
}

export interface QuickButton {
  label: string;
  presetKey?: string;
  result: () => QuickButtonResult;
}

export function buildQuickButtons(): QuickButton[] {
  return [
    {
      label: 'This week',
      result: () => ({ range: getWeekRange(), label: 'This week', meta: { type: 'week' } }),
    },
    {
      label: 'This month',
      presetKey: 'thisMonth',
      result: () => getPresetRange('thisMonth'),
    },
    {
      label: 'This year',
      presetKey: 'thisYear',
      result: () => getPresetRange('thisYear'),
    },
    {
      label: 'Today',
      result: () => ({ range: getTodayRange(), label: 'Today', meta: { type: 'custom' } }),
    },
    {
      label: '7 days',
      result: () => ({
        range: getRollingDaysRange(7),
        label: 'Last 7 days',
        meta: { type: 'custom' },
      }),
    },
    {
      label: '30 days',
      result: () => ({
        range: getRollingDaysRange(30),
        label: 'Last 30 days',
        meta: { type: 'custom' },
      }),
    },
    {
      label: '90 days',
      result: () => ({
        range: getRollingDaysRange(90),
        label: 'Last 90 days',
        meta: { type: 'custom' },
      }),
    },
    {
      label: '12 months',
      result: () => ({
        range: getRollingMonthsRange(12),
        label: 'Last 12 months',
        meta: { type: 'custom' },
      }),
    },
    {
      label: 'All',
      result: () => ({
        range: { start: '', end: '' },
        label: 'All time',
        meta: { type: 'custom' },
      }),
    },
  ];
}
