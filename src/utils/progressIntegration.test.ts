import { describe, expect, it } from 'vitest'
import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import { buildNutritionAnalytics } from './nutritionAnalytics.ts'
import { mapSeriesToPoints } from './progressCharts.ts'
import {
  foodPeriodComparisons,
  formatAverageCalories,
  formatAverageWater,
} from './progressDisplay.ts'
import { createFoodEntry, removeFoodEntry, updateFoodEntry } from './foodDiary.ts'
import { adjustWaterForDate } from './water.ts'
import { homeHash, parseHomeHash } from './homeRoute.ts'
import { allHistoryDateRange } from './dateRange.ts'
import { resolveWeightRange } from './weightAnalytics.ts'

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

describe('progress presentation mapping', () => {
  it('maps analytics chart series without converting missing days to zero', () => {
    const analytics = buildNutritionAnalytics({
      entries: [
        food({
          id: 'zero',
          date: '2026-12-23',
          calories: 0,
          proteinGrams: 0,
          carbGrams: 0,
          fatGrams: 0,
        }),
        food({ id: 'logged', date: '2026-12-24', calories: 1800 }),
      ],
      days: {},
      plan,
      rangeId: '7d',
      today,
    })
    const points = mapSeriesToPoints(analytics.charts.dates, analytics.charts.calories)
    expect(points).toHaveLength(7)
    expect(points[4]).toMatchObject({ date: '2026-12-22', value: null, recorded: false })
    expect(points[5]).toMatchObject({ date: '2026-12-23', value: 0, recorded: true })
    expect(points[6]).toMatchObject({ date: '2026-12-24', value: 1800, recorded: true })
    expect(analytics.targets?.basis).toBe('current-targets')
  })

  it('keeps empty-diary averages unavailable', () => {
    const analytics = buildNutritionAnalytics({
      entries: [],
      days: {},
      plan,
      rangeId: '7d',
      today,
    })
    expect(analytics.summary.foodLoggedDays).toBe(0)
    expect(formatAverageCalories(analytics.summary.averageRecordedCalories)).toBe(
      'Unavailable',
    )
    expect(foodPeriodComparisons(analytics.previousPeriod)).toEqual([])
  })

  it('keeps water-only history independent from food averages', () => {
    const analytics = buildNutritionAnalytics({
      entries: [],
      days: { '2026-12-24': { waterMl: 1500 } },
      plan,
      rangeId: '7d',
      today,
    })
    expect(analytics.summary.foodLoggedDays).toBe(0)
    expect(analytics.summary.waterRecordedDays).toBe(1)
    expect(formatAverageCalories(analytics.summary.averageRecordedCalories)).toBe(
      'Unavailable',
    )
    expect(formatAverageWater(analytics.summary.averageRecordedWaterMl)).toBe('1.5 L')
    expect(analytics.charts.waterMl.at(-1)).toBe(1500)
    expect(analytics.charts.calories.at(-1)).toBeNull()
  })

  it('updates mapped analytics after a historical entry is edited and deleted', () => {
    let entries: FoodEntry[] = [
      createFoodEntry({
        date: '2026-12-20',
        mealType: 'dinner',
        name: 'Historical meal',
        calories: 700,
        proteinGrams: 40,
        carbGrams: 60,
        fatGrams: 20,
      }),
    ]
    let days: DailyDiaryState['days'] = {}
    const created = entries[0]
    if (!created) throw new Error('expected a created diary entry')
    entries = updateFoodEntry(entries, created.id, {
      date: '2026-12-20',
      mealType: 'dinner',
      name: 'Historical meal',
      calories: 640,
      proteinGrams: 38,
      carbGrams: 55,
      fatGrams: 18,
    })
    days = adjustWaterForDate(days, '2026-12-20', 750)

    const edited = buildNutritionAnalytics({
      entries,
      days,
      plan,
      rangeId: '7d',
      today,
    })
    expect(edited.summary.totalRecordedCalories).toBe(640)
    expect(edited.summary.averageRecordedWaterMl).toBe(750)

    entries = removeFoodEntry(entries, created.id)
    const deleted = buildNutritionAnalytics({
      entries,
      days,
      plan,
      rangeId: '7d',
      today,
    })
    expect(deleted.summary.foodLoggedDays).toBe(0)
    expect(deleted.summary.waterRecordedDays).toBe(1)
  })

  it('keeps all-time weight history independent from a later nutrition start date', () => {
    const nutrition = allHistoryDateRange(
      [food({ id: 'food', date: '2026-12-20', calories: 1800 })],
      {},
      today,
    )
    const weight = resolveWeightRange(
      'all',
      [
        { date: '2026-10-15', weightLbs: 176.4 },
        { date: '2026-12-24', weightLbs: 170.6 },
      ],
      today,
    )
    expect(nutrition.start).toBe('2026-12-20')
    expect(weight.start).toBe('2026-10-15')
    expect(weight.dates.includes('2026-10-15')).toBe(true)
    expect(nutrition.dates.includes('2026-10-15')).toBe(false)
  })

  it('keeps dashboard navigation compatible with dated diary routes', () => {
    expect(parseHomeHash('#/dashboard')).toEqual({ screen: 'dashboard', dateKey: null })
    expect(homeHash({ screen: 'dashboard', dateKey: '2026-12-20' })).toBe(
      '#/dashboard?date=2026-12-20',
    )
    expect(parseHomeHash('#/progress').screen).toBe('progress')
  })
})
