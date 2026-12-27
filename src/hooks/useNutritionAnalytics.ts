import { useMemo } from 'react'
import type { AnalyticsRangeId, NutritionAnalytics } from '../types/analytics.ts'
import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import type { NutritionPlan } from '../types/plan.ts'
import { startOfLocalDay } from '../utils/dates.ts'
import { buildNutritionAnalytics } from '../utils/nutritionAnalytics.ts'

interface UseNutritionAnalyticsArgs {
  entries: readonly FoodEntry[]
  days: DailyDiaryState['days']
  plan: Pick<NutritionPlan, 'calorieTarget' | 'macros' | 'waterLiters'> | null
  rangeId: AnalyticsRangeId
  today: Date
}

/** Derive analytics from the live diary and current plan. Nothing is persisted. */
export function useNutritionAnalytics({
  entries,
  days,
  plan,
  rangeId,
  today,
}: UseNutritionAnalyticsArgs): NutritionAnalytics {
  const todayTime = startOfLocalDay(today).getTime()

  return useMemo(
    () =>
      buildNutritionAnalytics({
        entries,
        days,
        plan,
        rangeId,
        today: new Date(todayTime),
      }),
    [entries, days, plan, rangeId, todayTime],
  )
}
