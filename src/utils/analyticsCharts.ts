import type {
  AnalyticsChartSeries,
  DailyNutritionRecord,
} from '../types/analytics.ts'
import type { NutritionPlan } from '../types/plan.ts'

type ChartPlan = Pick<NutritionPlan, 'calorieTarget' | 'macros' | 'waterLiters'>

/** Chart-ready series with null gaps for unlogged food or water days. */
export function toAnalyticsChartSeries(
  days: readonly DailyNutritionRecord[],
  plan: ChartPlan | null,
): AnalyticsChartSeries {
  return {
    dates: days.map((day) => day.date),
    calories: days.map((day) => day.calories),
    proteinGrams: days.map((day) => day.proteinGrams),
    carbGrams: days.map((day) => day.carbGrams),
    fatGrams: days.map((day) => day.fatGrams),
    waterMl: days.map((day) => day.waterMl),
    currentTargets: plan
      ? {
          calories: plan.calorieTarget,
          proteinGrams: plan.macros.proteinGrams,
          carbGrams: plan.macros.carbGrams,
          fatGrams: plan.macros.fatGrams,
          waterMl: plan.waterLiters * 1000,
        }
      : null,
  }
}
