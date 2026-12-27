import type { DashboardDay } from '../types/dashboard.ts'
import type { FoodEntry } from '../types/food.ts'
import type { NutritionPlan } from '../types/plan.ts'
import { sumDailyTotals } from './foodDiary.ts'
import { formatNumber } from './format.ts'
import { mlToLiters } from './water.ts'

export type DashboardPlanTargets = Pick<
  NutritionPlan,
  'calorieTarget' | 'macros' | 'waterLiters'
>

/** Build a zero-consumed day from the saved plan. Does not recalculate nutrition. */
export function emptyDashboardDay(plan: DashboardPlanTargets): DashboardDay {
  return {
    calories: { consumed: 0, target: plan.calorieTarget },
    protein: { consumed: 0, target: plan.macros.proteinGrams },
    carbs: { consumed: 0, target: plan.macros.carbGrams },
    fat: { consumed: 0, target: plan.macros.fatGrams },
    waterLiters: { consumed: 0, target: plan.waterLiters },
  }
}

export function remainingOf(progress: { consumed: number; target: number }): number {
  return Math.max(progress.target - progress.consumed, 0)
}

/** Amount past the target. Displayed consumed is never capped. */
export function overTargetAmount(consumed: number, target: number): number {
  return Math.max(consumed - target, 0)
}

export function progressPercent(consumed: number, target: number): number {
  if (target <= 0) return 0
  return Math.min(100, Math.max(0, (consumed / target) * 100))
}

export function isOverTarget(consumed: number, target: number): boolean {
  return overTargetAmount(consumed, target) > 0
}

/** Remaining while under target; "[amount] over target" when over. Values are not capped. */
export function calorieBalanceLabel(consumed: number, target: number): string {
  const over = overTargetAmount(consumed, target)
  if (over > 0) return `${formatNumber(over)} over target`
  return `${formatNumber(remainingOf({ consumed, target }))} remaining`
}

export function formatGrams(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

/** Project today's (or a selected day's) entries onto plan targets. */
export function dashboardDayFromEntries(
  plan: DashboardPlanTargets,
  entries: readonly FoodEntry[],
  waterMl = 0,
): DashboardDay {
  const consumed = sumDailyTotals(entries)
  return {
    calories: { consumed: consumed.calories, target: plan.calorieTarget },
    protein: { consumed: consumed.proteinGrams, target: plan.macros.proteinGrams },
    carbs: { consumed: consumed.carbGrams, target: plan.macros.carbGrams },
    fat: { consumed: consumed.fatGrams, target: plan.macros.fatGrams },
    waterLiters: { consumed: mlToLiters(waterMl), target: plan.waterLiters },
  }
}

export function formatWaterLiters(liters: number): string {
  return liters.toFixed(1)
}
