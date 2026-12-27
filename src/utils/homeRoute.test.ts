import { describe, expect, it } from 'vitest'
import { homeHash, parseHomeHash, resolveDashboardDate } from './homeRoute.ts'
import { toLocalDateKey } from './dates.ts'

describe('parseHomeHash', () => {
  it('defaults empty and unknown hashes to the dashboard', () => {
    expect(parseHomeHash('')).toEqual({ screen: 'dashboard', dateKey: null })
    expect(parseHomeHash('#')).toEqual({ screen: 'dashboard', dateKey: null })
    expect(parseHomeHash('#/dashboard')).toEqual({ screen: 'dashboard', dateKey: null })
    expect(parseHomeHash('#/unknown')).toEqual({ screen: 'dashboard', dateKey: null })
  })

  it('opens progress from the progress hash', () => {
    expect(parseHomeHash('#/progress')).toEqual({ screen: 'progress', dateKey: null })
    expect(parseHomeHash('#progress')).toEqual({ screen: 'progress', dateKey: null })
  })

  it('preserves a valid dashboard date and ignores invalid dates', () => {
    expect(parseHomeHash('#/dashboard?date=2026-12-20')).toEqual({
      screen: 'dashboard',
      dateKey: '2026-12-20',
    })
    expect(parseHomeHash('#/dashboard?date=2026-13-40')).toEqual({
      screen: 'dashboard',
      dateKey: null,
    })
    expect(parseHomeHash('#/progress?date=2026-12-20')).toEqual({
      screen: 'progress',
      dateKey: null,
    })
  })
})

describe('homeHash', () => {
  it('round-trips dashboard, progress, and dated dashboard routes', () => {
    expect(homeHash()).toBe('#/dashboard')
    expect(homeHash({ screen: 'progress', dateKey: null })).toBe('#/progress')
    expect(homeHash({ screen: 'dashboard', dateKey: '2026-12-18' })).toBe(
      '#/dashboard?date=2026-12-18',
    )
    expect(parseHomeHash(homeHash({ screen: 'dashboard', dateKey: '2026-12-18' }))).toEqual({
      screen: 'dashboard',
      dateKey: '2026-12-18',
    })
  })
})

describe('resolveDashboardDate', () => {
  const today = new Date(2026, 11, 25)

  it('uses today when the dashboard hash has no date', () => {
    expect(toLocalDateKey(resolveDashboardDate(null, today))).toBe('2026-12-25')
  })

  it('keeps a historical dashboard date from the hash', () => {
    expect(toLocalDateKey(resolveDashboardDate('2026-12-24', today))).toBe('2026-12-24')
  })

  it('falls back to today for future or invalid dates', () => {
    expect(toLocalDateKey(resolveDashboardDate('2026-12-26', today))).toBe('2026-12-25')
    expect(toLocalDateKey(resolveDashboardDate('2026-13-40', today))).toBe('2026-12-25')
  })
})
