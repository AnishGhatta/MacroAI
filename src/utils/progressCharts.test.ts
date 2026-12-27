import { describe, expect, it } from 'vitest'
import { macroEnergyDistribution, summarizeNutritionHistory } from './nutritionAnalytics.ts'
import { buildDailyNutritionHistory } from './nutritionAnalytics.ts'
import { rollingLocalDateRange } from './dateRange.ts'
import {
  chartAxisMax,
  donutSegments,
  mapSeriesToPoints,
  maxDateTicksForWidth,
  pickAxisTickIndexes,
} from './progressCharts.ts'

const today = new Date(2026, 11, 24)

describe('mapSeriesToPoints', () => {
  it('keeps missing observations null and recorded zeros distinct', () => {
    const points = mapSeriesToPoints(
      ['2026-12-22', '2026-12-23', '2026-12-24'],
      [null, 0, 1800],
    )
    expect(points).toEqual([
      { date: '2026-12-22', value: null, recorded: false },
      { date: '2026-12-23', value: 0, recorded: true },
      { date: '2026-12-24', value: 1800, recorded: true },
    ])
  })

  it('keeps every observation for long ranges', () => {
    const dates = Array.from({ length: 90 }, (_, index) => `d${index}`)
    const values = dates.map((_, index) => (index % 3 === 0 ? index : null))
    expect(mapSeriesToPoints(dates, values)).toHaveLength(90)
  })
})

describe('chart axis helpers', () => {
  it('includes the current target when scaling the axis', () => {
    expect(chartAxisMax([1200, null, 1500], 2000)).toBeGreaterThanOrEqual(2000)
  })

  it('thins date labels without dropping observations', () => {
    const ticks = pickAxisTickIndexes(90, 6)
    expect(ticks[0]).toBe(0)
    expect(ticks.at(-1)).toBe(89)
    expect(ticks.length).toBeLessThanOrEqual(6)
    expect(ticks.length).toBeGreaterThan(2)
  })

  it('thins short date ranges on narrow chart widths', () => {
    expect(maxDateTicksForWidth(280, 7)).toBe(4)
    expect(maxDateTicksForWidth(390, 7)).toBe(5)
    expect(maxDateTicksForWidth(640, 7)).toBe(7)
    expect(pickAxisTickIndexes(7, maxDateTicksForWidth(280, 7))).toEqual([0, 2, 4, 6])
  })
})

describe('donutSegments', () => {
  it('builds segments from macro-derived percentages', () => {
    const summary = summarizeNutritionHistory(
      buildDailyNutritionHistory(
        [
          {
            id: '1',
            date: '2026-12-24',
            mealType: 'lunch',
            name: 'Meal',
            calories: 700,
            proteinGrams: 50,
            carbGrams: 50,
            fatGrams: 20,
            createdAt: '2026-12-24T12:00:00.000Z',
          },
        ],
        {},
        rollingLocalDateRange(today, 1),
        today,
      ),
    )
    const segments = donutSegments(macroEnergyDistribution(summary))
    expect(segments).toHaveLength(3)
    expect(segments?.[0]?.id).toBe('protein')
    expect(segments?.reduce((sum, segment) => sum + segment.percent, 0)).toBeCloseTo(100)
  })

  it('returns no segments when macro energy is missing or zero', () => {
    expect(
      donutSegments({
        proteinKcal: 0,
        carbKcal: 0,
        fatKcal: 0,
        totalMacroKcal: 0,
        proteinPercent: null,
        carbPercent: null,
        fatPercent: null,
      }),
    ).toBeNull()
  })
})
