import type { WeighIn, WeightHistoryState, WeightUnit } from '../types/weight.ts'
import { isFutureLocalDay, parseLocalDateKey, startOfLocalDay, toLocalDateKey } from './dates.ts'
import { kgToLbs, lbsToKg, roundTo } from './units.ts'
import { parseNumber } from './validation.ts'

/** Wider than onboarding so later weigh-ins are not blocked by plan-setup bounds. */
export const WEIGHT_LBS_LIMITS = { min: 50, max: 1000 } as const

export const EMPTY_WEIGHT_HISTORY: WeightHistoryState = {
  entries: [],
  displayUnit: 'lb',
}

export function isWeightUnit(value: unknown): value is WeightUnit {
  return value === 'lb' || value === 'kg'
}

export function weightFromLbs(weightLbs: number, unit: WeightUnit): number {
  return unit === 'kg' ? lbsToKg(weightLbs) : weightLbs
}

export function weightToLbs(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? kgToLbs(value) : value
}

export function convertDisplayedWeight(
  value: number,
  from: WeightUnit,
  to: WeightUnit,
): number {
  if (from === to) return value
  return weightFromLbs(weightToLbs(value, from), to)
}

export function isValidWeightLbs(weightLbs: number): boolean {
  return (
    Number.isFinite(weightLbs) &&
    weightLbs >= WEIGHT_LBS_LIMITS.min &&
    weightLbs <= WEIGHT_LBS_LIMITS.max
  )
}

export function sortWeighIns(entries: readonly WeighIn[]): WeighIn[] {
  return [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** Later records for the same date replace earlier ones. */
export function dedupeWeighIns(entries: readonly WeighIn[]): WeighIn[] {
  const byDate = new Map<string, WeighIn>()
  for (const entry of entries) {
    byDate.set(entry.date, entry)
  }
  return sortWeighIns([...byDate.values()])
}

export function weighInForDate(
  entries: readonly WeighIn[],
  dateKey: string,
): WeighIn | null {
  return entries.find((entry) => entry.date === dateKey) ?? null
}

export function upsertWeighIn(entries: readonly WeighIn[], next: WeighIn): WeighIn[] {
  return dedupeWeighIns([...entries.filter((entry) => entry.date !== next.date), next])
}

export function removeWeighIn(entries: readonly WeighIn[], dateKey: string): WeighIn[] {
  return entries.filter((entry) => entry.date !== dateKey)
}

export function replaceWeighInDate(
  entries: readonly WeighIn[],
  currentDate: string,
  next: WeighIn,
): WeighIn[] {
  return upsertWeighIn(
    entries.filter((entry) => entry.date !== currentDate),
    next,
  )
}

export interface WeightFormInput {
  date: string
  weight: string
  unit: WeightUnit
}

export interface WeightFormValue {
  date: string
  weightLbs: number
}

export function validateWeightForm(
  input: WeightFormInput,
  today: Date,
  existingDates: readonly string[],
  editingDate: string | null,
): string | null {
  const parsedDate = parseLocalDateKey(input.date)
  if (!parsedDate) return 'Enter a valid date.'
  if (isFutureLocalDay(parsedDate, startOfLocalDay(today))) {
    return 'Weigh-ins cannot be saved for a future date.'
  }

  if (input.weight.trim() === '') return 'Enter a weight.'
  const displayed = parseNumber(input.weight)
  if (displayed === null) return 'Enter a numeric weight.'
  if (displayed <= 0) return 'Weight must be greater than zero.'

  const weightLbs = weightToLbs(displayed, input.unit)
  if (!Number.isFinite(weightLbs)) return 'Enter a finite weight.'
  if (!isValidWeightLbs(weightLbs)) {
    const min = roundTo(weightFromLbs(WEIGHT_LBS_LIMITS.min, input.unit), 1)
    const max = roundTo(weightFromLbs(WEIGHT_LBS_LIMITS.max, input.unit), 1)
    return `Enter a weight between ${min} and ${max} ${input.unit}.`
  }

  const dateKey = toLocalDateKey(parsedDate)
  if (existingDates.includes(dateKey) && dateKey !== editingDate) {
    return 'A weigh-in already exists for this date. Edit that record or choose another date.'
  }

  return null
}

export function parseWeightForm(
  input: WeightFormInput,
  today: Date,
  existingDates: readonly string[],
  editingDate: string | null,
): WeightFormValue | null {
  if (validateWeightForm(input, today, existingDates, editingDate)) return null
  const parsedDate = parseLocalDateKey(input.date)
  const displayed = parseNumber(input.weight)
  if (!parsedDate || displayed === null) return null
  return {
    date: toLocalDateKey(parsedDate),
    weightLbs: weightToLbs(displayed, input.unit),
  }
}
