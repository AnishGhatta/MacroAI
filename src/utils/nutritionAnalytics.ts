import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import type { NutritionPlan } from '../types/plan.ts'
import type {
  CurrentTargetComparison,
  DailyNutritionRecord,
  HistoricalPeriodComparison,
  LocalDateRange,
  MacroEnergyDistribution,
  NutritionAnalytics,
  NutritionAnalyticsInput,
  NutritionRangeSummary,
  PeriodMetricComparison,
  TargetComparisonMetric,
} from '../types/analytics.ts'
import { toAnalyticsChartSeries } from './analyticsCharts.ts'
import {
  previousEquivalentRange,
  resolveAnalyticsRange,
} from './dateRange.ts'
import { startOfLocalDay, toLocalDateKey } from './dates.ts'
import { sumDailyTotals } from './foodDiary.ts'
import { mlToLiters, waterMlForDate } from './water.ts'

type ChartPlan = Pick<NutritionPlan, 'calorieTarget' | 'macros' | 'waterLiters'>

export const MACRO_KCAL_PER_GRAM = {
  protein: 4,
  carb: 4,
  fat: 9,
} as const

export const MACRO_ENERGY_NOTE =
  'Macro-derived energy uses 4 kcal/g protein, 4 kcal/g carbohydrate, and 9 kcal/g fat. It may differ from recorded food calories because of rounding, fiber, alcohol, sugar alcohols, and provider conventions.'

const EMPTY_SUMMARY: NutritionRangeSummary = {
  totalDays: 0,
  foodLoggedDays: 0,
  waterRecordedDays: 0,
  foodEntryCount: 0,
  totalRecordedCalories: 0,
  totalRecordedProteinGrams: 0,
  totalRecordedCarbGrams: 0,
  totalRecordedFatGrams: 0,
  totalRecordedWaterMl: 0,
  averageRecordedCalories: null,
  averageRecordedProteinGrams: null,
  averageRecordedCarbGrams: null,
  averageRecordedFatGrams: null,
  averageRecordedWaterMl: null,
}

function averageOrNull(total: number, count: number): number | null {
  return count > 0 ? total / count : null
}

function groupEntriesByDate(
  entries: readonly FoodEntry[],
  todayKey: string,
): Map<string, FoodEntry[]> {
  const grouped = new Map<string, FoodEntry[]>()
  for (const entry of entries) {
    if (entry.date > todayKey) continue
    const current = grouped.get(entry.date)
    if (current) current.push(entry)
    else grouped.set(entry.date, [entry])
  }
  return grouped
}

/** Build chronological daily records for a selected inclusive range. */
export function buildDailyNutritionHistory(
  entries: readonly FoodEntry[],
  days: DailyDiaryState['days'],
  range: LocalDateRange,
  today: Date,
): DailyNutritionRecord[] {
  const todayKey = toLocalDateKey(startOfLocalDay(today))
  const grouped = groupEntriesByDate(entries, todayKey)

  return range.dates.flatMap((date) => {
    if (date > todayKey) return []
    const dayEntries = grouped.get(date) ?? []
    const foodLogged = dayEntries.length > 0
    const totals = foodLogged ? sumDailyTotals(dayEntries) : null
    const waterMl = waterMlForDate(days, date)
    const waterRecorded = waterMl > 0

    return [
      {
        date,
        foodLogged,
        waterRecorded,
        entryCount: dayEntries.length,
        calories: totals ? totals.calories : null,
        proteinGrams: totals ? totals.proteinGrams : null,
        carbGrams: totals ? totals.carbGrams : null,
        fatGrams: totals ? totals.fatGrams : null,
        waterMl: waterRecorded ? waterMl : null,
      },
    ]
  })
}

export function summarizeNutritionHistory(
  records: readonly DailyNutritionRecord[],
): NutritionRangeSummary {
  if (records.length === 0) return EMPTY_SUMMARY

  let foodLoggedDays = 0
  let waterRecordedDays = 0
  let foodEntryCount = 0
  let totalRecordedCalories = 0
  let totalRecordedProteinGrams = 0
  let totalRecordedCarbGrams = 0
  let totalRecordedFatGrams = 0
  let totalRecordedWaterMl = 0

  for (const record of records) {
    foodEntryCount += record.entryCount
    if (record.foodLogged) {
      foodLoggedDays += 1
      totalRecordedCalories += record.calories ?? 0
      totalRecordedProteinGrams += record.proteinGrams ?? 0
      totalRecordedCarbGrams += record.carbGrams ?? 0
      totalRecordedFatGrams += record.fatGrams ?? 0
    }
    if (record.waterRecorded && record.waterMl !== null) {
      waterRecordedDays += 1
      totalRecordedWaterMl += record.waterMl
    }
  }

  return {
    totalDays: records.length,
    foodLoggedDays,
    waterRecordedDays,
    foodEntryCount,
    totalRecordedCalories,
    totalRecordedProteinGrams,
    totalRecordedCarbGrams,
    totalRecordedFatGrams,
    totalRecordedWaterMl,
    averageRecordedCalories: averageOrNull(totalRecordedCalories, foodLoggedDays),
    averageRecordedProteinGrams: averageOrNull(totalRecordedProteinGrams, foodLoggedDays),
    averageRecordedCarbGrams: averageOrNull(totalRecordedCarbGrams, foodLoggedDays),
    averageRecordedFatGrams: averageOrNull(totalRecordedFatGrams, foodLoggedDays),
    averageRecordedWaterMl: averageOrNull(totalRecordedWaterMl, waterRecordedDays),
  }
}

function compareMetric(
  averageRecorded: number | null,
  currentTarget: number,
): TargetComparisonMetric | null {
  if (averageRecorded === null) return null
  return {
    averageRecorded,
    currentTarget,
    ratio: currentTarget > 0 ? averageRecorded / currentTarget : null,
  }
}

/** Compare recorded averages with the current plan. Historical targets are unavailable. */
export function compareToCurrentTargets(
  summary: NutritionRangeSummary,
  plan: ChartPlan | null,
): CurrentTargetComparison | null {
  if (!plan) return null
  return {
    basis: 'current-targets',
    calories: compareMetric(summary.averageRecordedCalories, plan.calorieTarget),
    proteinGrams: compareMetric(summary.averageRecordedProteinGrams, plan.macros.proteinGrams),
    carbGrams: compareMetric(summary.averageRecordedCarbGrams, plan.macros.carbGrams),
    fatGrams: compareMetric(summary.averageRecordedFatGrams, plan.macros.fatGrams),
    waterLiters: compareMetric(
      summary.averageRecordedWaterMl === null ? null : mlToLiters(summary.averageRecordedWaterMl),
      plan.waterLiters,
    ),
  }
}

function percentOf(part: number, total: number): number | null {
  return total > 0 ? (part / total) * 100 : null
}

/** Energy share from recorded macros. Missing or zero-energy macros yield null percentages. */
export function macroEnergyDistribution(
  summary: NutritionRangeSummary,
): MacroEnergyDistribution {
  if (summary.foodLoggedDays === 0) {
    return {
      proteinKcal: 0,
      carbKcal: 0,
      fatKcal: 0,
      totalMacroKcal: 0,
      proteinPercent: null,
      carbPercent: null,
      fatPercent: null,
    }
  }

  const proteinKcal = summary.totalRecordedProteinGrams * MACRO_KCAL_PER_GRAM.protein
  const carbKcal = summary.totalRecordedCarbGrams * MACRO_KCAL_PER_GRAM.carb
  const fatKcal = summary.totalRecordedFatGrams * MACRO_KCAL_PER_GRAM.fat
  const totalMacroKcal = proteinKcal + carbKcal + fatKcal

  return {
    proteinKcal,
    carbKcal,
    fatKcal,
    totalMacroKcal,
    proteinPercent: percentOf(proteinKcal, totalMacroKcal),
    carbPercent: percentOf(carbKcal, totalMacroKcal),
    fatPercent: percentOf(fatKcal, totalMacroKcal),
  }
}

function comparePeriodMetric(
  currentAverage: number | null,
  previousAverage: number | null,
): PeriodMetricComparison {
  if (currentAverage === null || previousAverage === null) {
    return {
      currentAverage,
      previousAverage,
      delta: null,
      percentChange: null,
    }
  }

  return {
    currentAverage,
    previousAverage,
    delta: currentAverage - previousAverage,
    percentChange:
      previousAverage === 0 ? null : ((currentAverage - previousAverage) / previousAverage) * 100,
  }
}

/**
 * Compare a selected range with the immediately preceding equivalent span.
 * Requires at least one recorded observation in both periods for that metric.
 */
export function compareHistoricalPeriods(
  entries: readonly FoodEntry[],
  days: DailyDiaryState['days'],
  currentRange: LocalDateRange,
  today: Date,
): HistoricalPeriodComparison | null {
  const previousRange = previousEquivalentRange(currentRange)
  if (currentRange.dates.length === 0 || previousRange.dates.length === 0) return null

  const current = summarizeNutritionHistory(
    buildDailyNutritionHistory(entries, days, currentRange, today),
  )
  const previous = summarizeNutritionHistory(
    buildDailyNutritionHistory(entries, days, previousRange, today),
  )

  return {
    currentRange,
    previousRange,
    current,
    previous,
    comparable: current.foodLoggedDays > 0 && previous.foodLoggedDays > 0,
    calories: comparePeriodMetric(
      current.averageRecordedCalories,
      previous.averageRecordedCalories,
    ),
    proteinGrams: comparePeriodMetric(
      current.averageRecordedProteinGrams,
      previous.averageRecordedProteinGrams,
    ),
    carbGrams: comparePeriodMetric(
      current.averageRecordedCarbGrams,
      previous.averageRecordedCarbGrams,
    ),
    fatGrams: comparePeriodMetric(current.averageRecordedFatGrams, previous.averageRecordedFatGrams),
    waterMl: comparePeriodMetric(current.averageRecordedWaterMl, previous.averageRecordedWaterMl),
  }
}

export function buildNutritionAnalytics(input: NutritionAnalyticsInput): NutritionAnalytics {
  const today = startOfLocalDay(input.today)
  const range = resolveAnalyticsRange(input.rangeId, input.entries, input.days, today)
  const days = buildDailyNutritionHistory(input.entries, input.days, range, today)
  const summary = summarizeNutritionHistory(days)

  return {
    rangeId: input.rangeId,
    range,
    days,
    summary,
    targets: compareToCurrentTargets(summary, input.plan),
    macros: macroEnergyDistribution(summary),
    charts: toAnalyticsChartSeries(days, input.plan),
    previousPeriod: compareHistoricalPeriods(input.entries, input.days, range, today),
  }
}
