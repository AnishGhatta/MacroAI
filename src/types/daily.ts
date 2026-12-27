import type { FoodEntry } from './food.ts'

/** Per-day logged metrics. Food entries stay in `entries`; this holds the rest. */
export interface DailyMetrics {
  waterMl: number
}

/** Persisted daily log: source food rows plus optional per-date metrics. */
export interface DailyDiaryState {
  entries: FoodEntry[]
  days: Record<string, DailyMetrics>
}
