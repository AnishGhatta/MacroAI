import type { DailyDiaryState } from './daily.ts'
import type { FoodEntry } from './food.ts'
import type { NutritionPlan } from './plan.ts'

export const ANALYTICS_RANGE_IDS = ['7d', '14d', '30d', '90d', 'all'] as const

export type AnalyticsRangeId = (typeof ANALYTICS_RANGE_IDS)[number]

export type RollingDayCount = 7 | 14 | 30 | 90

/** Inclusive local-date span. Empty history uses null bounds and no dates. */
export interface LocalDateRange {
  start: string | null
  end: string | null
  dates: readonly string[]
}

/**
 * One local calendar day derived from the diary.
 * Unlogged food or water stays null so missing days are not treated as zero intake.
 */
export interface DailyNutritionRecord {
  date: string
  foodLogged: boolean
  waterRecorded: boolean
  entryCount: number
  calories: number | null
  proteinGrams: number | null
  carbGrams: number | null
  fatGrams: number | null
  waterMl: number | null
}

export interface NutritionRangeSummary {
  totalDays: number
  foodLoggedDays: number
  waterRecordedDays: number
  foodEntryCount: number
  totalRecordedCalories: number
  totalRecordedProteinGrams: number
  totalRecordedCarbGrams: number
  totalRecordedFatGrams: number
  totalRecordedWaterMl: number
  averageRecordedCalories: number | null
  averageRecordedProteinGrams: number | null
  averageRecordedCarbGrams: number | null
  averageRecordedFatGrams: number | null
  averageRecordedWaterMl: number | null
}

export interface TargetComparisonMetric {
  averageRecorded: number
  currentTarget: number
  ratio: number | null
}

/** Comparisons use the current plan only. Historical target snapshots are not stored. */
export interface CurrentTargetComparison {
  basis: 'current-targets'
  calories: TargetComparisonMetric | null
  proteinGrams: TargetComparisonMetric | null
  carbGrams: TargetComparisonMetric | null
  fatGrams: TargetComparisonMetric | null
  waterLiters: TargetComparisonMetric | null
}

export interface MacroEnergyDistribution {
  proteinKcal: number
  carbKcal: number
  fatKcal: number
  totalMacroKcal: number
  proteinPercent: number | null
  carbPercent: number | null
  fatPercent: number | null
}

export interface AnalyticsChartSeries {
  dates: readonly string[]
  calories: readonly (number | null)[]
  proteinGrams: readonly (number | null)[]
  carbGrams: readonly (number | null)[]
  fatGrams: readonly (number | null)[]
  waterMl: readonly (number | null)[]
  currentTargets: {
    calories: number
    proteinGrams: number
    carbGrams: number
    fatGrams: number
    waterMl: number
  } | null
}

export interface PeriodMetricComparison {
  currentAverage: number | null
  previousAverage: number | null
  delta: number | null
  percentChange: number | null
}

export interface HistoricalPeriodComparison {
  currentRange: LocalDateRange
  previousRange: LocalDateRange
  current: NutritionRangeSummary
  previous: NutritionRangeSummary
  comparable: boolean
  calories: PeriodMetricComparison
  proteinGrams: PeriodMetricComparison
  carbGrams: PeriodMetricComparison
  fatGrams: PeriodMetricComparison
  waterMl: PeriodMetricComparison
}

export interface NutritionAnalytics {
  rangeId: AnalyticsRangeId
  range: LocalDateRange
  days: readonly DailyNutritionRecord[]
  summary: NutritionRangeSummary
  targets: CurrentTargetComparison | null
  macros: MacroEnergyDistribution
  charts: AnalyticsChartSeries
  previousPeriod: HistoricalPeriodComparison | null
}

export interface NutritionAnalyticsInput {
  entries: readonly FoodEntry[]
  days: DailyDiaryState['days']
  plan: Pick<NutritionPlan, 'calorieTarget' | 'macros' | 'waterLiters'> | null
  rangeId: AnalyticsRangeId
  today: Date
}
