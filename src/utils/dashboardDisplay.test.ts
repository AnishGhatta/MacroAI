import { describe, expect, it } from 'vitest'
import type { NutritionPlan } from '../types/plan.ts'
import {
  calorieBalanceLabel,
  dashboardDayFromEntries,
  emptyDashboardDay,
  formatGrams,
  formatWaterLiters,
  isOverTarget,
  overTargetAmount,
  progressPercent,
  remainingOf,
} from './dashboardDisplay.ts'

const plan = {
  goal: 'lose',
  bmr: 1889,
  tdee: 2928,
  calorieTarget: 2428,
  dailyCalorieDifference: -500,
  calorieFloorApplied: false,
  macros: { proteinGrams: 200, carbGrams: 250, fatGrams: 70 },
  waterLiters: 4.1,
  weeklyChangeLbs: -1,
  timeline: { weeks: 20, lbsPerWeek: 1 },
} satisfies NutritionPlan

describe('emptyDashboardDay', () => {
  it('copies plan targets and leaves consumed at zero', () => {
    expect(emptyDashboardDay(plan)).toEqual({
      calories: { consumed: 0, target: 2428 },
      protein: { consumed: 0, target: 200 },
      carbs: { consumed: 0, target: 250 },
      fat: { consumed: 0, target: 70 },
      waterLiters: { consumed: 0, target: 4.1 },
    })
  })

  it('does not invent or recompute targets', () => {
    const custom = {
      ...plan,
      calorieTarget: 1962,
      macros: { proteinGrams: 120, carbGrams: 252, fatGrams: 53 },
      waterLiters: 2.7,
    }
    const day = emptyDashboardDay(custom)
    expect(day.calories.target).toBe(custom.calorieTarget)
    expect(day.protein.target).toBe(custom.macros.proteinGrams)
    expect(day.carbs.target).toBe(custom.macros.carbGrams)
    expect(day.fat.target).toBe(custom.macros.fatGrams)
    expect(day.waterLiters.target).toBe(custom.waterLiters)
  })
})

describe('progress helpers', () => {
  it('computes remaining and percent without exceeding the ring', () => {
    expect(remainingOf({ consumed: 0, target: 2428 })).toBe(2428)
    expect(remainingOf({ consumed: 2500, target: 2428 })).toBe(0)
    expect(overTargetAmount(600, 2428)).toBe(0)
    expect(overTargetAmount(2678, 2428)).toBe(250)
    expect(progressPercent(0, 200)).toBe(0)
    expect(progressPercent(50, 200)).toBe(25)
    expect(progressPercent(300, 200)).toBe(100)
    expect(progressPercent(10, 0)).toBe(0)
    expect(isOverTarget(2428, 2428)).toBe(false)
    expect(isOverTarget(2429, 2428)).toBe(true)
    expect(calorieBalanceLabel(0, 2428)).toBe('2,428 remaining')
    expect(calorieBalanceLabel(2428, 2428)).toBe('0 remaining')
    expect(calorieBalanceLabel(2678, 2428)).toBe('250 over target')
  })

  it('never caps displayed gram amounts', () => {
    expect(formatGrams(50)).toBe('50')
    expect(formatGrams(50.25)).toBe('50.3')
    expect(formatGrams(250)).toBe('250')
  })

  it('formats water liters like the results screen', () => {
    expect(formatWaterLiters(4.1)).toBe('4.1')
    expect(formatWaterLiters(2)).toBe('2.0')
  })
})

describe('dashboardDayFromEntries', () => {
  it('uses plan targets and derived consumed totals only', () => {
    const day = dashboardDayFromEntries(plan, [
      {
        id: '1',
        date: '2026-10-04',
        mealType: 'lunch',
        name: 'Bowl',
        calories: 600,
        proteinGrams: 50,
        carbGrams: 60,
        fatGrams: 10,
        createdAt: '2026-10-04T12:00:00.000Z',
      },
    ])
    expect(day.calories).toEqual({ consumed: 600, target: 2428 })
    expect(day.protein).toEqual({ consumed: 50, target: 200 })
    expect(day.carbs).toEqual({ consumed: 60, target: 250 })
    expect(day.fat).toEqual({ consumed: 10, target: 70 })
    expect(day.waterLiters).toEqual({ consumed: 0, target: 4.1 })
  })

  it('converts stored milliliters to liters without capping at the target', () => {
    const day = dashboardDayFromEntries(plan, [], 4500)
    expect(day.waterLiters).toEqual({ consumed: 4.5, target: 4.1 })
  })
})
