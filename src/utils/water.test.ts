import { describe, expect, it } from 'vitest'
import {
  addWaterMl,
  adjustWaterForDate,
  formatWaterMlAsLiters,
  parseWaterMlInput,
  waterMlForDate,
} from './water.ts'

describe('addWaterMl', () => {
  it('adds intake in milliliters', () => {
    expect(addWaterMl(0, 250)).toBe(250)
    expect(addWaterMl(250, 500)).toBe(750)
    expect(addWaterMl(1500, 250)).toBe(1750)
  })

  it('reduces intake and never goes negative', () => {
    expect(addWaterMl(750, -250)).toBe(500)
    expect(addWaterMl(100, -250)).toBe(0)
    expect(addWaterMl(0, -500)).toBe(0)
  })
})

describe('adjustWaterForDate', () => {
  it('keeps water separate by local date', () => {
    const days = adjustWaterForDate(
      adjustWaterForDate({}, '2026-10-04', 1500),
      '2026-10-03',
      500,
    )
    expect(waterMlForDate(days, '2026-10-04')).toBe(1500)
    expect(waterMlForDate(days, '2026-10-03')).toBe(500)
    expect(waterMlForDate(days, '2026-10-05')).toBe(0)
  })

  it('drops a date once water is reduced to zero', () => {
    const withWater = adjustWaterForDate({}, '2026-10-04', 250)
    const cleared = adjustWaterForDate(withWater, '2026-10-04', -250)
    expect(cleared).toEqual({})
    expect(waterMlForDate(cleared, '2026-10-04')).toBe(0)
  })
})

describe('formatWaterMlAsLiters', () => {
  it('shows tenths for 250 mL steps and two decimals when needed', () => {
    expect(formatWaterMlAsLiters(0)).toBe('0')
    expect(formatWaterMlAsLiters(250)).toBe('0.25')
    expect(formatWaterMlAsLiters(500)).toBe('0.5')
    expect(formatWaterMlAsLiters(1500)).toBe('1.5')
  })
})

describe('parseWaterMlInput', () => {
  it('accepts a positive whole-milliliter amount', () => {
    expect(parseWaterMlInput('250')).toBe(250)
    expect(parseWaterMlInput('')).toBeNull()
    expect(parseWaterMlInput('-100')).toBeNull()
    expect(parseWaterMlInput('12.5')).toBeNull()
  })
})
