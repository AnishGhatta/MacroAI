import type {
  AnalyticsRangeId,
  HistoricalPeriodComparison,
  LocalDateRange,
  PeriodMetricComparison,
} from '../types/analytics.ts'
import { formatGrams } from './dashboardDisplay.ts'
import { parseLocalDateKey } from './dates.ts'
import { formatNumber } from './format.ts'
import { formatWaterMlAsLiters } from './water.ts'

export const DEFAULT_PROGRESS_RANGE: AnalyticsRangeId = '7d'

export const PROGRESS_RANGE_OPTIONS: ReadonlyArray<{
  id: AnalyticsRangeId
  label: string
}> = [
  { id: '7d', label: '7 days' },
  { id: '14d', label: '14 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'all', label: 'All time' },
]

export type NutritionMetricId = 'calories' | 'protein' | 'carbs' | 'fat'

export const NUTRITION_METRICS: ReadonlyArray<{
  id: NutritionMetricId
  label: string
  unit: string
  seriesKey: 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams'
  targetKey: 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams'
}> = [
  {
    id: 'calories',
    label: 'Calories',
    unit: 'kcal',
    seriesKey: 'calories',
    targetKey: 'calories',
  },
  {
    id: 'protein',
    label: 'Protein',
    unit: 'g',
    seriesKey: 'proteinGrams',
    targetKey: 'proteinGrams',
  },
  {
    id: 'carbs',
    label: 'Carbohydrates',
    unit: 'g',
    seriesKey: 'carbGrams',
    targetKey: 'carbGrams',
  },
  {
    id: 'fat',
    label: 'Fat',
    unit: 'g',
    seriesKey: 'fatGrams',
    targetKey: 'fatGrams',
  },
]

export const WATER_ZERO_LIMITATION =
  'Days without recorded water are shown as missing. The diary cannot distinguish an unrecorded day from an explicitly recorded zero-water day.'

export const RECORDED_FOOD_AVERAGE_NOTE =
  'Averages use only days with recorded food. Partially logged days are not treated as complete daily intake.'

export function formatUnavailableAverage(): string {
  return 'Unavailable'
}

export function formatAverageCalories(value: number | null): string {
  if (value === null) return formatUnavailableAverage()
  return `${formatNumber(Math.round(value))} kcal`
}

export function formatAverageGrams(value: number | null): string {
  if (value === null) return formatUnavailableAverage()
  return `${formatGrams(value)} g`
}

export function formatAverageWater(ml: number | null): string {
  if (ml === null) return formatUnavailableAverage()
  return `${formatWaterMlAsLiters(ml)} L`
}

export function formatMetricValue(metric: NutritionMetricId, value: number): string {
  if (metric === 'calories') return `${formatNumber(Math.round(value))} kcal`
  return `${formatGrams(value)} g`
}

export function formatWaterChartValue(ml: number): string {
  return `${formatWaterMlAsLiters(ml)} L`
}

function formatRangeDate(dateKey: string, includeYear: boolean): string {
  const date = parseLocalDateKey(dateKey)
  if (!date) return dateKey
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: includeYear ? 'numeric' : undefined,
  })
}

/** Inclusive selected interval, or null when the range has no dates. */
export function formatRangeInterval(range: LocalDateRange): string | null {
  if (!range.start || !range.end) return null
  const start = parseLocalDateKey(range.start)
  const end = parseLocalDateKey(range.end)
  if (!start || !end) return null
  const sameYear = start.getFullYear() === end.getFullYear()
  if (range.start === range.end) return formatRangeDate(range.start, true)
  return `${formatRangeDate(range.start, !sameYear)} – ${formatRangeDate(range.end, true)}`
}

export function formatLoggedDayCount(count: number, kind: 'food' | 'water'): string {
  const noun = kind === 'food' ? 'food-logged day' : 'water-recorded day'
  return `${formatNumber(count)} ${noun}${count === 1 ? '' : 's'}`
}

export function formatMacroPercent(value: number | null): string {
  if (value === null) return formatUnavailableAverage()
  const rounded = Math.round(value * 10) / 10
  return `${Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)}%`
}

export function targetComparisonCaption(): string {
  return 'Compared with current targets. These targets may not have been active on earlier dates.'
}

export function formatTargetPair(
  average: number,
  target: number,
  unit: 'kcal' | 'g' | 'L',
): string {
  if (unit === 'kcal') {
    return `${formatNumber(Math.round(average))} of ${formatNumber(target)} kcal`
  }
  if (unit === 'L') {
    return `${average.toFixed(1)} of ${target.toFixed(1)} L`
  }
  return `${formatGrams(average)} of ${formatGrams(target)} g`
}

export function visualTargetPercent(ratio: number | null): number {
  if (ratio === null || !Number.isFinite(ratio) || ratio <= 0) return 0
  return Math.min(100, ratio * 100)
}

function formatDelta(delta: number, unit: 'kcal' | 'g' | 'ml'): string {
  const absolute = Math.abs(delta)
  const amount =
    unit === 'kcal'
      ? `${formatNumber(Math.round(absolute))} kcal`
      : unit === 'g'
        ? `${formatGrams(absolute)} g`
        : `${formatWaterMlAsLiters(absolute)} L`
  if (delta === 0) return 'unchanged'
  return delta > 0 ? `${amount} higher` : `${amount} lower`
}

export function formatPeriodComparison(
  label: string,
  metric: PeriodMetricComparison,
  unit: 'kcal' | 'g' | 'ml',
  currentDays: number,
  previousDays: number,
): string | null {
  if (metric.currentAverage === null || metric.previousAverage === null || metric.delta === null) {
    return null
  }

  const current =
    unit === 'kcal'
      ? formatAverageCalories(metric.currentAverage)
      : unit === 'g'
        ? formatAverageGrams(metric.currentAverage)
        : formatAverageWater(metric.currentAverage)
  const previous =
    unit === 'kcal'
      ? formatAverageCalories(metric.previousAverage)
      : unit === 'g'
        ? formatAverageGrams(metric.previousAverage)
        : formatAverageWater(metric.previousAverage)

  const change = metric.percentChange
  const roundedPercent = change === null ? null : Math.abs(Math.round(change))
  const percent =
    change === null || roundedPercent === null || (roundedPercent === 0 && metric.delta !== 0)
      ? ''
      : ` (${roundedPercent}% ${change === 0 ? 'change' : change > 0 ? 'higher' : 'lower'})`

  return `${label}: ${current} compared with ${previous} in the previous period, ${formatDelta(metric.delta, unit)}${percent}. Based on ${currentDays} and ${previousDays} recorded days.`
}

export function sparseComparisonNote(
  currentDays: number,
  previousDays: number,
): string | null {
  if (currentDays >= 3 && previousDays >= 3) return null
  return 'These period averages use a small number of recorded days and are not a long-term trend.'
}

export function foodPeriodComparisons(
  comparison: HistoricalPeriodComparison | null,
): string[] {
  if (!comparison?.comparable) return []
  return [
    formatPeriodComparison(
      'Average recorded calories',
      comparison.calories,
      'kcal',
      comparison.current.foodLoggedDays,
      comparison.previous.foodLoggedDays,
    ),
    formatPeriodComparison(
      'Average recorded protein',
      comparison.proteinGrams,
      'g',
      comparison.current.foodLoggedDays,
      comparison.previous.foodLoggedDays,
    ),
  ].filter((line): line is string => line !== null)
}

export function waterPeriodComparison(
  comparison: HistoricalPeriodComparison | null,
): string | null {
  if (!comparison) return null
  return formatPeriodComparison(
    'Average recorded water',
    comparison.waterMl,
    'ml',
    comparison.current.waterRecordedDays,
    comparison.previous.waterRecordedDays,
  )
}

export function metricById(id: NutritionMetricId) {
  const metric = NUTRITION_METRICS.find((item) => item.id === id)
  if (metric) return metric
  return NUTRITION_METRICS[0] ?? {
    id: 'calories',
    label: 'Calories',
    unit: 'kcal',
    seriesKey: 'calories',
    targetKey: 'calories',
  }
}
