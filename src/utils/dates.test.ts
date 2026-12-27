import { describe, expect, it } from 'vitest'
import {
  addLocalDays,
  followLocalToday,
  formatDashboardDate,
  greetingForHour,
  isFutureLocalDay,
  isSameLocalDay,
  parseLocalDateKey,
  shiftSelectableDay,
  startOfLocalDay,
  msUntilNextLocalMidnight,
  syncLocalToday,
  toLocalDateKey,
} from './dates.ts'

describe('local calendar days', () => {
  it('normalizes to midnight local time', () => {
    const date = new Date(2026, 9, 4, 18, 30)
    const start = startOfLocalDay(date)
    expect(start.getHours()).toBe(0)
    expect(start.getMinutes()).toBe(0)
    expect(toLocalDateKey(start)).toBe('2026-10-04')
  })

  it('compares and steps days without UTC drift', () => {
    const today = startOfLocalDay(new Date(2026, 9, 4, 9))
    const yesterday = addLocalDays(today, -1)
    expect(toLocalDateKey(yesterday)).toBe('2026-10-03')
    expect(isSameLocalDay(today, new Date(2026, 9, 4, 23, 59))).toBe(true)
    expect(isFutureLocalDay(addLocalDays(today, 1), today)).toBe(true)
    expect(isFutureLocalDay(yesterday, today)).toBe(false)
  })

  it('blocks navigation into future dates', () => {
    const today = startOfLocalDay(new Date(2026, 9, 4))
    const yesterday = addLocalDays(today, -1)
    expect(shiftSelectableDay(today, 1, today)).toEqual(today)
    expect(shiftSelectableDay(yesterday, 1, today)).toEqual(today)
    expect(shiftSelectableDay(yesterday, -1, today)).toEqual(addLocalDays(today, -2))
  })

  it('formats a readable dashboard date', () => {
    expect(formatDashboardDate(new Date(2026, 9, 4))).toBe('Sunday, October 4')
  })

  it('parses local date keys and rejects impossible calendar days', () => {
    expect(toLocalDateKey(parseLocalDateKey('2024-02-29')!)).toBe('2024-02-29')
    expect(parseLocalDateKey('2025-02-29')).toBeNull()
    expect(parseLocalDateKey('2026-13-01')).toBeNull()
    expect(parseLocalDateKey('10/04/2026')).toBeNull()
  })

  it('advances a frozen today value after the local calendar date changes', () => {
    const frozen = startOfLocalDay(new Date(2026, 11, 24, 23, 50))
    expect(toLocalDateKey(syncLocalToday(frozen, new Date(2026, 11, 24, 23, 59)))).toBe(
      '2026-12-24',
    )
    expect(toLocalDateKey(syncLocalToday(frozen, new Date(2026, 11, 25, 0, 1)))).toBe(
      '2026-12-25',
    )
  })

  it('schedules the next local midnight from the local calendar date', () => {
    const beforeMidnight = new Date(2026, 11, 24, 23, 59, 0)
    expect(msUntilNextLocalMidnight(beforeMidnight)).toBe(60_000)
    const afterMidnight = new Date(2026, 11, 25, 0, 0, 0)
    expect(msUntilNextLocalMidnight(afterMidnight)).toBe(24 * 60 * 60 * 1000)
    const dstSpring = new Date(2026, 2, 8, 1, 30, 0)
    const until = msUntilNextLocalMidnight(dstSpring)
    expect(until).toBeGreaterThan(0)
    expect(until).toBeLessThanOrEqual(24 * 60 * 60 * 1000)
  })

  it('follows the new local today only when the selected day was today', () => {
    const previousToday = startOfLocalDay(new Date(2026, 11, 24))
    const nextToday = startOfLocalDay(new Date(2026, 11, 25))
    const historical = startOfLocalDay(new Date(2026, 11, 20))
    expect(toLocalDateKey(followLocalToday(previousToday, previousToday, nextToday))).toBe(
      '2026-12-25',
    )
    expect(toLocalDateKey(followLocalToday(historical, previousToday, nextToday))).toBe(
      '2026-12-20',
    )
  })
})

describe('greetingForHour', () => {
  it('splits morning, afternoon, and evening', () => {
    expect(greetingForHour(0)).toBe('Good morning')
    expect(greetingForHour(11)).toBe('Good morning')
    expect(greetingForHour(12)).toBe('Good afternoon')
    expect(greetingForHour(16)).toBe('Good afternoon')
    expect(greetingForHour(17)).toBe('Good evening')
    expect(greetingForHour(23)).toBe('Good evening')
  })
})
