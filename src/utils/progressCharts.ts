import type { MacroEnergyDistribution } from '../types/analytics.ts'
import { parseLocalDateKey } from './dates.ts'

export interface BarChartPoint {
  date: string
  value: number | null
  recorded: boolean
}

export interface DonutSegment {
  id: 'protein' | 'carbs' | 'fat'
  percent: number
  startPercent: number
  endPercent: number
}

/** Map chart-ready series onto points. Missing observations stay null, not zero. */
export function mapSeriesToPoints(
  dates: readonly string[],
  values: readonly (number | null)[],
): BarChartPoint[] {
  return dates.map((date, index) => {
    const value = values[index] ?? null
    return {
      date,
      value,
      recorded: value !== null,
    }
  })
}

function niceCeil(value: number): number {
  if (value <= 0) return 1
  const exponent = Math.floor(Math.log10(value))
  const magnitude = 10 ** exponent
  const normalized = value / magnitude
  const nice =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

/** Upper bound that includes recorded values and the current target, with headroom. */
export function chartAxisMax(
  values: readonly (number | null)[],
  target: number | null,
): number {
  let peak = target && target > 0 ? target : 0
  for (const value of values) {
    if (value !== null && value > peak) peak = value
  }
  if (peak <= 0) return 1
  return niceCeil(peak * 1.12)
}

export function chartAxisTicks(max: number): number[] {
  if (max <= 0) return [0, 1]
  const step = niceCeil(max / 4)
  const ticks: number[] = []
  for (let value = 0; value <= max + step / 2; value += step) {
    ticks.push(Number(value.toFixed(6)))
    if (ticks.length > 6) break
  }
  if (ticks[ticks.length - 1] !== max && (ticks[ticks.length - 1] ?? 0) < max) {
    ticks.push(max)
  }
  return ticks
}

/** Keep first, last, and evenly spaced labels. Observations themselves are never dropped. */
export function pickAxisTickIndexes(length: number, maxTicks: number): number[] {
  if (length <= 0) return []
  if (length <= maxTicks) return Array.from({ length }, (_, index) => index)

  const indexes = new Set<number>([0, length - 1])
  const inner = Math.max(maxTicks - 2, 0)
  for (let i = 1; i <= inner; i += 1) {
    indexes.add(Math.round((i * (length - 1)) / (inner + 1)))
  }
  return [...indexes].sort((a, b) => a - b)
}

export function maxDateTicksForWidth(width: number, length: number): number {
  if (length <= 0) return 0
  if (width < 360) return Math.min(length, 4)
  if (width < 420) return Math.min(length, 5)
  if (length <= 7) return length
  if (width < 720) return length > 60 ? 5 : 6
  return length > 90 ? 7 : 8
}

export function formatChartDateLabel(dateKey: string, rangeLength: number): string {
  const date = parseLocalDateKey(dateKey)
  if (!date) return dateKey
  if (rangeLength > 60) {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }
  if (rangeLength > 14) {
    return date.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatChartDetailDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey)
  if (!date) return dateKey
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Donut segments from Phase 8A percentages. Zero or missing energy yields no segments. */
export function donutSegments(macros: MacroEnergyDistribution): DonutSegment[] | null {
  if (
    macros.totalMacroKcal <= 0 ||
    macros.proteinPercent === null ||
    macros.carbPercent === null ||
    macros.fatPercent === null
  ) {
    return null
  }

  const parts: Array<{ id: DonutSegment['id']; percent: number }> = [
    { id: 'protein', percent: macros.proteinPercent },
    { id: 'carbs', percent: macros.carbPercent },
    { id: 'fat', percent: macros.fatPercent },
  ]

  let cursor = 0
  return parts.map((part) => {
    const startPercent = cursor
    cursor += part.percent
    return {
      id: part.id,
      percent: part.percent,
      startPercent,
      endPercent: cursor,
    }
  })
}

export function recordedZeroMarkerHeight(plotHeight: number): number {
  return Math.max(3, Math.round(plotHeight * 0.012))
}
