import type { DailyDiaryState, DailyMetrics } from '../types/daily.ts'

export const QUICK_ADD_WATER_ML = [250, 500] as const
export const CUSTOM_WATER_ML_MAX = 10_000

export function waterMlForDate(
  days: DailyDiaryState['days'],
  dateKey: string,
): number {
  return days[dateKey]?.waterMl ?? 0
}

export function mlToLiters(ml: number): number {
  return ml / 1000
}

/** Formats stored milliliters as liters without inventing extra float error. */
export function formatWaterMlAsLiters(ml: number): string {
  if (ml === 0) return '0'
  if (ml % 100 === 0) return (ml / 1000).toFixed(1)
  if (ml % 10 === 0) return (ml / 1000).toFixed(2)
  return (Math.round(ml) / 1000).toString()
}

export function addWaterMl(currentMl: number, deltaMl: number): number {
  if (!Number.isFinite(currentMl) || !Number.isFinite(deltaMl)) {
    return Math.max(0, Number.isFinite(currentMl) ? Math.trunc(currentMl) : 0)
  }
  return Math.max(0, Math.trunc(currentMl) + Math.trunc(deltaMl))
}

export function setWaterForDate(
  days: DailyDiaryState['days'],
  dateKey: string,
  waterMl: number,
): DailyDiaryState['days'] {
  const nextMl = addWaterMl(waterMl, 0)
  if (nextMl === 0) {
    if (!(dateKey in days)) return days
    const next = { ...days }
    delete next[dateKey]
    return next
  }
  const current = days[dateKey]
  const nextDay: DailyMetrics = { waterMl: nextMl }
  if (current?.waterMl === nextMl) return days
  return { ...days, [dateKey]: nextDay }
}

export function adjustWaterForDate(
  days: DailyDiaryState['days'],
  dateKey: string,
  deltaMl: number,
): DailyDiaryState['days'] {
  return setWaterForDate(days, dateKey, addWaterMl(waterMlForDate(days, dateKey), deltaMl))
}

export function parseWaterMlInput(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  if (!Number.isInteger(value) || value <= 0 || value > CUSTOM_WATER_ML_MAX) return null
  return value
}
