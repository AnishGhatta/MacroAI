import type { WeighIn } from '../types/weight.ts'
import { parseLocalDateKey } from './dates.ts'

export interface WeightChartPoint {
  date: string
  weightLbs: number
  dayOffset: number
}

export interface WeightChartScale {
  min: number
  max: number
  includeGoal: boolean
}

function dayOffset(startKey: string, dateKey: string): number {
  const start = parseLocalDateKey(startKey)
  const date = parseLocalDateKey(dateKey)
  if (!start || !date) return 0
  return Math.round((date.getTime() - start.getTime()) / 86_400_000)
}

/** Map recorded weigh-ins onto calendar offsets. Missing dates are not invented. */
export function mapWeightChartPoints(
  records: readonly WeighIn[],
  rangeStart: string | null,
): WeightChartPoint[] {
  if (!rangeStart || records.length === 0) return []
  return records.map((record) => ({
    date: record.date,
    weightLbs: record.weightLbs,
    dayOffset: Math.max(0, dayOffset(rangeStart, record.date)),
  }))
}

export function weightChartSpanDays(
  rangeStart: string | null,
  rangeEnd: string | null,
): number {
  if (!rangeStart || !rangeEnd) return 0
  return Math.max(0, dayOffset(rangeStart, rangeEnd))
}

/**
 * Scale around recorded weights. A distant goal is omitted so small trends stay readable.
 * The span is at least 8 lb so minor fluctuations are not exaggerated.
 */
export function weightChartScale(
  weights: readonly number[],
  goalWeightLbs: number | null,
): WeightChartScale {
  if (weights.length === 0) {
    return { min: 0, max: 1, includeGoal: false }
  }
  const recordedMin = Math.min(...weights)
  const recordedMax = Math.max(...weights)
  const recordedSpan = Math.max(recordedMax - recordedMin, 8)
  const padding = Math.max(2, recordedSpan * 0.2)
  let min = recordedMin - padding
  let max = recordedMax + padding

  let includeGoal = false
  if (goalWeightLbs !== null) {
    const goalDistance = Math.min(
      Math.abs(goalWeightLbs - recordedMin),
      Math.abs(goalWeightLbs - recordedMax),
    )
    if (goalDistance <= recordedSpan * 1.5 + 8) {
      includeGoal = true
      min = Math.min(min, goalWeightLbs - padding)
      max = Math.max(max, goalWeightLbs + padding)
    }
  }

  if (max - min < 8) {
    const mid = (min + max) / 2
    min = mid - 4
    max = mid + 4
  }

  return { min, max, includeGoal }
}

export function weightChartTicks(min: number, max: number): number[] {
  const span = max - min
  const step = span <= 10 ? 2 : span <= 20 ? 5 : span <= 50 ? 10 : 20
  const start = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let value = start; value <= max + 0.001; value += step) {
    ticks.push(Number(value.toFixed(4)))
  }
  if (ticks.length === 0) return [min, max]
  return ticks
}
