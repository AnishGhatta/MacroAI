import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../types/food.ts'
import {
  allHistoryDateRange,
  enumerateLocalDateKeys,
  previousEquivalentRange,
  resolveAnalyticsRange,
  rollingLocalDateRange,
} from './dateRange.ts'
import { toLocalDateKey } from './dates.ts'

const today = new Date(2026, 11, 24)

function entry(date: string): FoodEntry {
  return {
    id: date,
    date,
    mealType: 'lunch',
    name: 'Food',
    calories: 100,
    proteinGrams: 10,
    carbGrams: 10,
    fatGrams: 2,
    createdAt: `${date}T12:00:00.000Z`,
  }
}

describe('rollingLocalDateRange', () => {
  it('includes today in an inclusive last-7-day range', () => {
    const range = rollingLocalDateRange(today, 7)
    expect(range.start).toBe('2026-12-18')
    expect(range.end).toBe('2026-12-24')
    expect(range.dates).toEqual([
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ])
  })

  it('crosses month and year boundaries', () => {
    expect(rollingLocalDateRange(new Date(2026, 0, 2), 7).dates).toEqual([
      '2025-12-27',
      '2025-12-28',
      '2025-12-29',
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
    ])
  })

  it('includes leap day when the rolling window covers it', () => {
    expect(rollingLocalDateRange(new Date(2024, 2, 1), 3).dates).toEqual([
      '2024-02-28',
      '2024-02-29',
      '2024-03-01',
    ])
  })

  it('keeps one local date per day across a daylight-saving change', () => {
    const range = rollingLocalDateRange(new Date(2026, 2, 10), 7)
    expect(range.dates).toEqual([
      '2026-03-04',
      '2026-03-05',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
      '2026-03-10',
    ])
    expect(new Set(range.dates).size).toBe(7)
  })
})

describe('enumerateLocalDateKeys', () => {
  it('returns an empty list for inverted or invalid bounds', () => {
    expect(enumerateLocalDateKeys('2026-12-24', '2026-12-18')).toEqual([])
    expect(enumerateLocalDateKeys('2026-02-30', '2026-03-01')).toEqual([])
  })
})

describe('allHistoryDateRange', () => {
  it('returns an empty range when the diary has no recorded history', () => {
    expect(allHistoryDateRange([], {}, today)).toEqual({
      start: null,
      end: null,
      dates: [],
    })
  })

  it('starts at the earliest food or water date and ends today', () => {
    const range = allHistoryDateRange(
      [entry('2026-12-20'), entry('2026-12-22')],
      { '2026-12-19': { waterMl: 500 } },
      today,
    )
    expect(range.start).toBe('2026-12-19')
    expect(range.end).toBe(toLocalDateKey(today))
    expect(range.dates[0]).toBe('2026-12-19')
    expect(range.dates.at(-1)).toBe('2026-12-24')
    expect(range.dates).toHaveLength(6)
  })

  it('excludes future diary dates from all-history bounds', () => {
    const range = allHistoryDateRange([entry('2026-12-26'), entry('2026-12-23')], {}, today)
    expect(range.start).toBe('2026-12-23')
    expect(range.end).toBe('2026-12-24')
  })
})

describe('resolveAnalyticsRange', () => {
  it('builds 14, 30, and 90 day windows that include today', () => {
    expect(resolveAnalyticsRange('14d', [], {}, today).dates).toHaveLength(14)
    expect(resolveAnalyticsRange('30d', [], {}, today).dates).toHaveLength(30)
    expect(resolveAnalyticsRange('90d', [], {}, today).dates).toHaveLength(90)
    expect(resolveAnalyticsRange('90d', [], {}, today).end).toBe('2026-12-24')
  })
})

describe('previousEquivalentRange', () => {
  it('returns the immediately preceding span of the same length', () => {
    const current = rollingLocalDateRange(today, 7)
    expect(previousEquivalentRange(current)).toEqual(rollingLocalDateRange(new Date(2026, 11, 17), 7))
  })
})
