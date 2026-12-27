import type { WeighIn, WeightHistoryState, WeightUnit } from '../types/weight.ts'
import { parseLocalDateKey, startOfLocalDay, toLocalDateKey } from '../utils/dates.ts'
import {
  dedupeWeighIns,
  EMPTY_WEIGHT_HISTORY,
  isValidWeightLbs,
  isWeightUnit,
} from '../utils/weight.ts'

const WEIGHT_HISTORY_KEY = 'macroai:weight-history:v1'
const WEIGHT_HISTORY_VERSION = 1
const LOCAL_DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export const STORAGE_UNREADABLE_WEIGHT =
  'Saved weight history could not be read and was left unchanged.'

export const STORAGE_UNAVAILABLE_WEIGHT =
  'Weight storage is temporarily unavailable. Your last saved weigh-ins were not changed.'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function parseWeighIn(raw: unknown, todayKey: string): WeighIn | null {
  if (!isRecord(raw)) return null
  const date = typeof raw.date === 'string' ? raw.date : ''
  const weightLbs = typeof raw.weightLbs === 'number' ? raw.weightLbs : null
  if (!LOCAL_DATE_KEY.test(date) || !parseLocalDateKey(date)) return null
  if (date > todayKey) return null
  if (weightLbs === null || !isValidWeightLbs(weightLbs)) return null
  return { date, weightLbs }
}

export function parseWeightHistory(
  serialized: string | null,
  today: Date,
): WeightHistoryState {
  if (!serialized) return EMPTY_WEIGHT_HISTORY
  try {
    const raw: unknown = JSON.parse(serialized)
    if (!isRecord(raw) || raw.version !== WEIGHT_HISTORY_VERSION) {
      return EMPTY_WEIGHT_HISTORY
    }
    const todayKey = toLocalDateKey(startOfLocalDay(today))
    const entries = Array.isArray(raw.entries)
      ? dedupeWeighIns(
          raw.entries.flatMap((entry) => {
            const parsed = parseWeighIn(entry, todayKey)
            return parsed ? [parsed] : []
          }),
        )
      : []
    const displayUnit: WeightUnit = isWeightUnit(raw.displayUnit) ? raw.displayUnit : 'lb'
    return { entries, displayUnit }
  } catch {
    return EMPTY_WEIGHT_HISTORY
  }
}

export function serializeWeightHistory(state: WeightHistoryState): string {
  return JSON.stringify({
    version: WEIGHT_HISTORY_VERSION,
    entries: dedupeWeighIns(state.entries),
    displayUnit: state.displayUnit,
  })
}

export function isReadableWeightHistory(serialized: string | null): boolean {
  if (serialized === null) return true
  try {
    const raw: unknown = JSON.parse(serialized)
    return isRecord(raw) && raw.version === WEIGHT_HISTORY_VERSION
  } catch {
    return false
  }
}

export function loadWeightHistory(today: Date = new Date()): WeightHistoryState {
  return readWeightHistory(today).state
}

export function readWeightHistory(
  today: Date = new Date(),
): { state: WeightHistoryState; unreadable: boolean; access: 'ok' | 'unavailable' | 'malformed' } {
  try {
    const raw = localStorage.getItem(WEIGHT_HISTORY_KEY)
    if (!isReadableWeightHistory(raw)) {
      return { state: EMPTY_WEIGHT_HISTORY, unreadable: true, access: 'malformed' }
    }
    return { state: parseWeightHistory(raw, today), unreadable: false, access: 'ok' }
  } catch {
    return { state: EMPTY_WEIGHT_HISTORY, unreadable: true, access: 'unavailable' }
  }
}

export function readWeightBackup(): {
  raw: string | null
  access: 'ok' | 'unavailable' | 'malformed'
} {
  try {
    const raw = localStorage.getItem(WEIGHT_HISTORY_KEY)
    if (!isReadableWeightHistory(raw)) return { raw, access: 'malformed' }
    return { raw, access: 'ok' }
  } catch {
    return { raw: null, access: 'unavailable' }
  }
}

export function resetWeightStorage(): boolean {
  try {
    localStorage.removeItem(WEIGHT_HISTORY_KEY)
    return localStorage.getItem(WEIGHT_HISTORY_KEY) === null
  } catch {
    return false
  }
}

export function saveWeightHistory(state: WeightHistoryState): boolean {
  if (readWeightHistory().access !== 'ok') return false
  try {
    localStorage.setItem(WEIGHT_HISTORY_KEY, serializeWeightHistory(state))
    return true
  } catch {
    return false
  }
}
