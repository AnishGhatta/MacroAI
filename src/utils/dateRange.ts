import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import type {
  AnalyticsRangeId,
  LocalDateRange,
  RollingDayCount,
} from '../types/analytics.ts'
import {
  addLocalDays,
  parseLocalDateKey,
  startOfLocalDay,
  toLocalDateKey,
} from './dates.ts'

export const ROLLING_RANGE_DAYS: Record<Exclude<AnalyticsRangeId, 'all'>, RollingDayCount> = {
  '7d': 7,
  '14d': 14,
  '30d': 30,
  '90d': 90,
}

const EMPTY_RANGE: LocalDateRange = { start: null, end: null, dates: [] }

/** Inclusive chronological YYYY-MM-DD keys from start through end. */
export function enumerateLocalDateKeys(startKey: string, endKey: string): string[] {
  const start = parseLocalDateKey(startKey)
  const end = parseLocalDateKey(endKey)
  if (!start || !end || startKey > endKey) return []

  const dates: string[] = []
  let cursor = start
  while (toLocalDateKey(cursor) <= endKey) {
    dates.push(toLocalDateKey(cursor))
    cursor = addLocalDays(cursor, 1)
  }
  return dates
}

export function localDateRange(startKey: string, endKey: string): LocalDateRange {
  const dates = enumerateLocalDateKeys(startKey, endKey)
  if (dates.length === 0) return EMPTY_RANGE
  return { start: dates[0] ?? null, end: dates[dates.length - 1] ?? null, dates }
}

/** Rolling ranges include today and never extend into future local dates. */
export function rollingLocalDateRange(today: Date, dayCount: number): LocalDateRange {
  if (!Number.isInteger(dayCount) || dayCount <= 0) return EMPTY_RANGE
  const end = startOfLocalDay(today)
  const start = addLocalDays(end, -(dayCount - 1))
  return localDateRange(toLocalDateKey(start), toLocalDateKey(end))
}

function earliestRecordedDateKey(
  entries: readonly FoodEntry[],
  days: DailyDiaryState['days'],
  todayKey: string,
): string | null {
  let earliest: string | null = null
  for (const entry of entries) {
    if (entry.date > todayKey) continue
    if (!parseLocalDateKey(entry.date)) continue
    if (earliest === null || entry.date < earliest) earliest = entry.date
  }
  for (const dateKey of Object.keys(days)) {
    if (dateKey > todayKey) continue
    if (!parseLocalDateKey(dateKey)) continue
    if ((days[dateKey]?.waterMl ?? 0) <= 0) continue
    if (earliest === null || dateKey < earliest) earliest = dateKey
  }
  return earliest
}

/** All available history runs from the earliest recorded local date through today. */
export function allHistoryDateRange(
  entries: readonly FoodEntry[],
  days: DailyDiaryState['days'],
  today: Date,
): LocalDateRange {
  const todayKey = toLocalDateKey(startOfLocalDay(today))
  const earliest = earliestRecordedDateKey(entries, days, todayKey)
  if (!earliest) return EMPTY_RANGE
  return localDateRange(earliest, todayKey)
}

export function resolveAnalyticsRange(
  rangeId: AnalyticsRangeId,
  entries: readonly FoodEntry[],
  days: DailyDiaryState['days'],
  today: Date,
): LocalDateRange {
  if (rangeId === 'all') return allHistoryDateRange(entries, days, today)
  return rollingLocalDateRange(today, ROLLING_RANGE_DAYS[rangeId])
}

/** Immediately preceding span of the same inclusive length. */
export function previousEquivalentRange(range: LocalDateRange): LocalDateRange {
  if (!range.start || range.dates.length === 0) return EMPTY_RANGE
  const start = parseLocalDateKey(range.start)
  if (!start) return EMPTY_RANGE
  const previousEnd = addLocalDays(start, -1)
  const previousStart = addLocalDays(previousEnd, -(range.dates.length - 1))
  return localDateRange(toLocalDateKey(previousStart), toLocalDateKey(previousEnd))
}
