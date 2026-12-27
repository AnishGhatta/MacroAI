import { describe, expect, it } from 'vitest'
import type { HistoricalPeriodComparison } from '../types/analytics.ts'
import {
  DEFAULT_PROGRESS_RANGE,
  foodPeriodComparisons,
  formatAverageCalories,
  formatAverageGrams,
  formatAverageWater,
  formatRangeInterval,
  formatTargetPair,
  sparseComparisonNote,
  visualTargetPercent,
  waterPeriodComparison,
} from './progressDisplay.ts'

const emptyMetric = {
  currentAverage: null,
  previousAverage: null,
  delta: null,
  percentChange: null,
}

function comparison(
  overrides: Partial<HistoricalPeriodComparison> = {},
): HistoricalPeriodComparison {
  return {
    currentRange: { start: '2026-12-18', end: '2026-12-24', dates: [] },
    previousRange: { start: '2026-12-11', end: '2026-12-17', dates: [] },
    current: {
      totalDays: 7,
      foodLoggedDays: 4,
      waterRecordedDays: 3,
      foodEntryCount: 6,
      totalRecordedCalories: 8000,
      totalRecordedProteinGrams: 480,
      totalRecordedCarbGrams: 700,
      totalRecordedFatGrams: 220,
      totalRecordedWaterMl: 6000,
      averageRecordedCalories: 2000,
      averageRecordedProteinGrams: 120,
      averageRecordedCarbGrams: 175,
      averageRecordedFatGrams: 55,
      averageRecordedWaterMl: 2000,
    },
    previous: {
      totalDays: 7,
      foodLoggedDays: 3,
      waterRecordedDays: 2,
      foodEntryCount: 4,
      totalRecordedCalories: 4800,
      totalRecordedProteinGrams: 300,
      totalRecordedCarbGrams: 500,
      totalRecordedFatGrams: 160,
      totalRecordedWaterMl: 3000,
      averageRecordedCalories: 1600,
      averageRecordedProteinGrams: 100,
      averageRecordedCarbGrams: 166.7,
      averageRecordedFatGrams: 53.3,
      averageRecordedWaterMl: 1500,
    },
    comparable: true,
    calories: {
      currentAverage: 2000,
      previousAverage: 1600,
      delta: 400,
      percentChange: 25,
    },
    proteinGrams: {
      currentAverage: 120,
      previousAverage: 100,
      delta: 20,
      percentChange: 20,
    },
    carbGrams: emptyMetric,
    fatGrams: emptyMetric,
    waterMl: {
      currentAverage: 2000,
      previousAverage: 1500,
      delta: 500,
      percentChange: 500 / 15,
    },
    ...overrides,
  }
}

describe('progress display formatting', () => {
  it('defaults the progress range to the last 7 days', () => {
    expect(DEFAULT_PROGRESS_RANGE).toBe('7d')
  })

  it('formats recorded averages and leaves missing averages unavailable', () => {
    expect(formatAverageCalories(1833.4)).toBe('1,833 kcal')
    expect(formatAverageCalories(null)).toBe('Unavailable')
    expect(formatAverageGrams(120.25)).toBe('120.3 g')
    expect(formatAverageGrams(null)).toBe('Unavailable')
    expect(formatAverageWater(1500)).toBe('1.5 L')
    expect(formatAverageWater(null)).toBe('Unavailable')
  })

  it('formats the selected inclusive date interval', () => {
    expect(
      formatRangeInterval({
        start: '2026-12-18',
        end: '2026-12-24',
        dates: ['2026-12-18', '2026-12-24'],
      }),
    ).toBe('Dec 18 – Dec 24, 2026')
    expect(formatRangeInterval({ start: null, end: null, dates: [] })).toBeNull()
  })

  it('keeps over-target values visible instead of capping the displayed amounts', () => {
    expect(formatTargetPair(2300, 2000, 'kcal')).toBe('2,300 of 2,000 kcal')
    expect(visualTargetPercent(1.15)).toBe(100)
  })
})

describe('previous-period presentation', () => {
  it('omits food comparisons when the periods are not comparable', () => {
    expect(foodPeriodComparisons(comparison({ comparable: false }))).toEqual([])
    expect(foodPeriodComparisons(null)).toEqual([])
  })

  it('includes observation counts and omits undefined percentage changes', () => {
    const lines = foodPeriodComparisons(
      comparison({
        calories: {
          currentAverage: 1800,
          previousAverage: 0,
          delta: 1800,
          percentChange: null,
        },
      }),
    )
    expect(lines[0]).toMatch(/1,800 kcal compared with 0 kcal/)
    expect(lines[0]).toMatch(/Based on 4 and 3 recorded days/)
    expect(lines[0]).not.toMatch(/%/)
  })

  it('shows water comparisons independently of food comparability', () => {
    expect(waterPeriodComparison(comparison({ comparable: false }))).toMatch(
      /Average recorded water/,
    )
  })

  it('flags sparse observation counts', () => {
    expect(sparseComparisonNote(1, 4)).toMatch(/small number of recorded days/)
    expect(sparseComparisonNote(4, 3)).toBeNull()
  })
})
