import { describe, expect, it } from 'vitest'
import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import { toAnalyticsChartSeries } from './analyticsCharts.ts'
import { rollingLocalDateRange } from './dateRange.ts'
import {
  buildDailyNutritionHistory,
  buildNutritionAnalytics,
  compareHistoricalPeriods,
  compareToCurrentTargets,
  MACRO_ENERGY_NOTE,
  macroEnergyDistribution,
  summarizeNutritionHistory,
} from './nutritionAnalytics.ts'
import { createFoodEntry, removeFoodEntry, updateFoodEntry } from './foodDiary.ts'
import { adjustWaterForDate } from './water.ts'

const today = new Date(2026, 11, 24)

const plan = {
  calorieTarget: 2000,
  macros: { proteinGrams: 150, carbGrams: 200, fatGrams: 60 },
  waterLiters: 3,
}

function food(
  overrides: Partial<FoodEntry> & Pick<FoodEntry, 'id' | 'date'>,
): FoodEntry {
  return {
    mealType: 'lunch',
    name: 'Food',
    calories: 500,
    proteinGrams: 30,
    carbGrams: 40,
    fatGrams: 15,
    createdAt: `${overrides.date}T12:00:00.000Z`,
    ...overrides,
  }
}

describe('buildDailyNutritionHistory', () => {
  it('returns an empty history for an empty range', () => {
    expect(
      buildDailyNutritionHistory([], {}, { start: null, end: null, dates: [] }, today),
    ).toEqual([])
  })

  it('keeps unlogged days missing instead of treating them as zero intake', () => {
    const range = rollingLocalDateRange(today, 3)
    const records = buildDailyNutritionHistory(
      [food({ id: '1', date: '2026-12-24', calories: 1800 })],
      {},
      range,
      today,
    )
    expect(records.map((day) => day.date)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24'])
    expect(records[0]).toMatchObject({
      foodLogged: false,
      calories: null,
      proteinGrams: null,
      waterMl: null,
    })
    expect(records[2]).toMatchObject({
      foodLogged: true,
      calories: 1800,
      entryCount: 1,
    })
  })

  it('treats an explicit zero-calorie entry as recorded food', () => {
    const records = buildDailyNutritionHistory(
      [food({ id: 'zero', date: '2026-12-24', calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 })],
      {},
      rollingLocalDateRange(today, 1),
      today,
    )
    expect(records[0]).toMatchObject({
      foodLogged: true,
      calories: 0,
      proteinGrams: 0,
      entryCount: 1,
    })
  })

  it('records water-only days independently from food logging', () => {
    const records = buildDailyNutritionHistory(
      [],
      { '2026-12-24': { waterMl: 750 } },
      rollingLocalDateRange(today, 1),
      today,
    )
    expect(records[0]).toMatchObject({
      foodLogged: false,
      waterRecorded: true,
      calories: null,
      waterMl: 750,
    })
  })

  it('sums calories and macros from multiple entries on the same day', () => {
    const records = buildDailyNutritionHistory(
      [
        food({ id: 'a', date: '2026-12-24', calories: 400, proteinGrams: 20, carbGrams: 30, fatGrams: 10 }),
        food({ id: 'b', date: '2026-12-24', calories: 250, proteinGrams: 15, carbGrams: 20, fatGrams: 8 }),
      ],
      {},
      rollingLocalDateRange(today, 1),
      today,
    )
    expect(records[0]).toMatchObject({
      calories: 650,
      proteinGrams: 35,
      carbGrams: 50,
      fatGrams: 18,
      entryCount: 2,
    })
  })

  it('excludes future-dated entries from today-bounded history', () => {
    const records = buildDailyNutritionHistory(
      [food({ id: 'future', date: '2026-12-25', calories: 900 })],
      { '2026-12-25': { waterMl: 500 } },
      rollingLocalDateRange(today, 1),
      today,
    )
    expect(records[0]).toMatchObject({ foodLogged: false, calories: null, waterMl: null })
  })
})

describe('summarizeNutritionHistory', () => {
  it('averages only days with recorded food or water', () => {
    const records = buildDailyNutritionHistory(
      [
        food({ id: '1', date: '2026-12-22', calories: 1800, proteinGrams: 120, carbGrams: 160, fatGrams: 50 }),
        food({ id: '2', date: '2026-12-24', calories: 2200, proteinGrams: 140, carbGrams: 180, fatGrams: 70 }),
      ],
      { '2026-12-23': { waterMl: 1000 }, '2026-12-24': { waterMl: 2000 } },
      rollingLocalDateRange(today, 3),
      today,
    )
    expect(summarizeNutritionHistory(records)).toMatchObject({
      totalDays: 3,
      foodLoggedDays: 2,
      waterRecordedDays: 2,
      foodEntryCount: 2,
      totalRecordedCalories: 4000,
      averageRecordedCalories: 2000,
      averageRecordedProteinGrams: 130,
      averageRecordedWaterMl: 1500,
    })
  })

  it('returns null averages when nothing was recorded', () => {
    const summary = summarizeNutritionHistory(
      buildDailyNutritionHistory([], {}, rollingLocalDateRange(today, 7), today),
    )
    expect(summary.foodLoggedDays).toBe(0)
    expect(summary.averageRecordedCalories).toBeNull()
    expect(summary.averageRecordedWaterMl).toBeNull()
    expect(summary.totalRecordedCalories).toBe(0)
  })
})

describe('compareToCurrentTargets', () => {
  it('compares recorded averages with the current plan only', () => {
    const summary = summarizeNutritionHistory(
      buildDailyNutritionHistory(
        [food({ id: '1', date: '2026-12-24', calories: 1800, proteinGrams: 120, carbGrams: 160, fatGrams: 50 })],
        { '2026-12-24': { waterMl: 1500 } },
        rollingLocalDateRange(today, 1),
        today,
      ),
    )
    expect(compareToCurrentTargets(summary, plan)).toEqual({
      basis: 'current-targets',
      calories: { averageRecorded: 1800, currentTarget: 2000, ratio: 0.9 },
      proteinGrams: { averageRecorded: 120, currentTarget: 150, ratio: 0.8 },
      carbGrams: { averageRecorded: 160, currentTarget: 200, ratio: 0.8 },
      fatGrams: { averageRecorded: 50, currentTarget: 60, ratio: 50 / 60 },
      waterLiters: { averageRecorded: 1.5, currentTarget: 3, ratio: 0.5 },
    })
  })

  it('returns null ratios when a current target is zero', () => {
    const summary = summarizeNutritionHistory(
      buildDailyNutritionHistory(
        [food({ id: '1', date: '2026-12-24', calories: 100 })],
        {},
        rollingLocalDateRange(today, 1),
        today,
      ),
    )
    expect(
      compareToCurrentTargets(summary, {
        ...plan,
        calorieTarget: 0,
      })?.calories,
    ).toEqual({ averageRecorded: 100, currentTarget: 0, ratio: null })
  })
})

describe('macroEnergyDistribution', () => {
  it('uses 4/4/9 energy factors and the macro-derived denominator', () => {
    const summary = summarizeNutritionHistory(
      buildDailyNutritionHistory(
        [food({ id: '1', date: '2026-12-24', proteinGrams: 50, carbGrams: 50, fatGrams: 20, calories: 700 })],
        {},
        rollingLocalDateRange(today, 1),
        today,
      ),
    )
    const macros = macroEnergyDistribution(summary)
    expect(macros.proteinKcal).toBe(200)
    expect(macros.carbKcal).toBe(200)
    expect(macros.fatKcal).toBe(180)
    expect(macros.totalMacroKcal).toBe(580)
    expect(macros.proteinPercent).toBeCloseTo((200 / 580) * 100)
    expect(MACRO_ENERGY_NOTE).toMatch(/may differ from recorded food calories/)
  })

  it('does not invent percentages when no usable macro energy exists', () => {
    expect(macroEnergyDistribution(summarizeNutritionHistory([]))).toMatchObject({
      totalMacroKcal: 0,
      proteinPercent: null,
      carbPercent: null,
      fatPercent: null,
    })
    const zeroMacros = summarizeNutritionHistory(
      buildDailyNutritionHistory(
        [food({ id: 'z', date: '2026-12-24', calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 })],
        {},
        rollingLocalDateRange(today, 1),
        today,
      ),
    )
    expect(macroEnergyDistribution(zeroMacros).proteinPercent).toBeNull()
  })
})

describe('chart series and period comparison', () => {
  it('preserves missing-data gaps in chronological chart series', () => {
    const analytics = buildNutritionAnalytics({
      entries: [food({ id: '1', date: '2026-12-24', calories: 1800 })],
      days: {},
      plan,
      rangeId: '7d',
      today,
    })
    const charts = toAnalyticsChartSeries(analytics.days, plan)
    expect(charts.dates).toHaveLength(7)
    expect(charts.calories.slice(0, 6).every((value) => value === null)).toBe(true)
    expect(charts.calories[6]).toBe(1800)
    expect(charts.currentTargets?.calories).toBe(2000)
  })

  it('compares last 7 days with the previous 7 when both periods have food logs', () => {
    const comparison = compareHistoricalPeriods(
      [
        food({ id: 'prev', date: '2026-12-14', calories: 1600 }),
        food({ id: 'curr', date: '2026-12-24', calories: 2000 }),
      ],
      {},
      rollingLocalDateRange(today, 7),
      today,
    )
    expect(comparison?.previousRange.start).toBe('2026-12-11')
    expect(comparison?.previousRange.end).toBe('2026-12-17')
    expect(comparison?.comparable).toBe(true)
    expect(comparison?.calories.currentAverage).toBe(2000)
    expect(comparison?.calories.previousAverage).toBe(1600)
    expect(comparison?.calories.delta).toBe(400)
    expect(comparison?.calories.percentChange).toBe(25)
  })

  it('omits percent change when the previous average is zero or unavailable', () => {
    const comparison = compareHistoricalPeriods(
      [
        food({
          id: 'prev',
          date: '2026-12-14',
          calories: 0,
          proteinGrams: 0,
          carbGrams: 0,
          fatGrams: 0,
        }),
        food({ id: 'curr', date: '2026-12-24', calories: 1800 }),
      ],
      {},
      rollingLocalDateRange(today, 7),
      today,
    )
    expect(comparison?.calories.previousAverage).toBe(0)
    expect(comparison?.calories.percentChange).toBeNull()
    expect(comparison?.calories.delta).toBe(1800)
  })
})

describe('diary compatibility', () => {
  it('updates analytics after food additions, edits, deletions, and water changes', () => {
    let entries: FoodEntry[] = []
    let days: DailyDiaryState['days'] = {}

    const created = createFoodEntry({
      date: '2026-12-24',
      mealType: 'breakfast',
      name: 'Manual oats',
      calories: 150,
      proteinGrams: 5,
      carbGrams: 27,
      fatGrams: 3,
    })
    entries = [...entries, created]
    expect(
      buildNutritionAnalytics({ entries, days, plan, rangeId: '7d', today }).summary
        .averageRecordedCalories,
    ).toBe(150)

    entries = updateFoodEntry(entries, created.id, {
      date: '2026-12-24',
      mealType: 'breakfast',
      name: 'Manual oats',
      calories: 180,
      proteinGrams: 6,
      carbGrams: 30,
      fatGrams: 4,
    })
    expect(
      buildNutritionAnalytics({ entries, days, plan, rangeId: '7d', today }).summary
        .totalRecordedCalories,
    ).toBe(180)

    days = adjustWaterForDate(days, '2026-12-24', 500)
    expect(
      buildNutritionAnalytics({ entries, days, plan, rangeId: '7d', today }).summary
        .averageRecordedWaterMl,
    ).toBe(500)

    entries = removeFoodEntry(entries, created.id)
    const afterDelete = buildNutritionAnalytics({ entries, days, plan, rangeId: '7d', today })
    expect(afterDelete.summary.foodLoggedDays).toBe(0)
    expect(afterDelete.summary.averageRecordedCalories).toBeNull()
    expect(afterDelete.days.at(-1)?.waterRecorded).toBe(true)
  })

  it('aggregates stored entries from every logging method through the shared diary shape', () => {
    const entries = [
      food({ id: 'manual', date: '2026-12-24', name: 'Phase 7C manual oats', calories: 150 }),
      food({ id: 'usda', date: '2026-12-24', name: 'Banana, raw', calories: 122 }),
      food({ id: 'ai', date: '2026-12-24', name: 'Egg, whole, boiled or poached', calories: 143 }),
      food({ id: 'photo', date: '2026-12-24', name: 'Banana, raw', calories: 122 }),
      food({ id: 'barcode', date: '2026-12-24', name: 'Cheerios (General Mills)', calories: 140 }),
    ]
    const analytics = buildNutritionAnalytics({
      entries,
      days: {},
      plan,
      rangeId: 'all',
      today,
    })
    expect(analytics.summary.foodEntryCount).toBe(5)
    expect(analytics.summary.totalRecordedCalories).toBe(677)
    expect(analytics.range.start).toBe('2026-12-24')
  })

  it('builds a year of daily records without dropping dates', () => {
    const entries = Array.from({ length: 365 }, (_, index) => {
      const date = new Date(2026, 0, 1 + index)
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      return food({ id: `d${index}`, date: key, calories: 1800 + (index % 5) })
    })
    const started = performance.now()
    const analytics = buildNutritionAnalytics({
      entries,
      days: {},
      plan,
      rangeId: 'all',
      today: new Date(2026, 11, 31),
    })
    expect(analytics.days).toHaveLength(365)
    expect(analytics.summary.foodLoggedDays).toBe(365)
    expect(performance.now() - started).toBeLessThan(250)
  })
})
