import type {
  DailyConsumed,
  FoodEntry,
  FoodEntryInput,
  MealType,
} from '../types/food.ts'
import { MEAL_TYPES } from '../types/food.ts'

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
}

export interface MealSectionData {
  mealType: MealType
  label: string
  entries: FoodEntry[]
  calories: number
}

const EMPTY_TOTALS: DailyConsumed = {
  calories: 0,
  proteinGrams: 0,
  carbGrams: 0,
  fatGrams: 0,
}

export function entriesForDate(entries: readonly FoodEntry[], dateKey: string): FoodEntry[] {
  return entries.filter((entry) => entry.date === dateKey)
}

export function sumDailyTotals(entries: readonly FoodEntry[]): DailyConsumed {
  return entries.reduce<DailyConsumed>(
    (totals, entry) => ({
      calories: totals.calories + entry.calories,
      proteinGrams: totals.proteinGrams + entry.proteinGrams,
      carbGrams: totals.carbGrams + entry.carbGrams,
      fatGrams: totals.fatGrams + entry.fatGrams,
    }),
    EMPTY_TOTALS,
  )
}

export function groupEntriesByMeal(entries: readonly FoodEntry[]): MealSectionData[] {
  return MEAL_TYPES.map((mealType) => {
    const mealEntries = entries.filter((entry) => entry.mealType === mealType)
    return {
      mealType,
      label: MEAL_LABELS[mealType],
      entries: mealEntries,
      calories: sumDailyTotals(mealEntries).calories,
    }
  }).filter((section) => section.entries.length > 0)
}

export function createFoodEntry(
  input: FoodEntryInput,
  now: Date = new Date(),
): FoodEntry {
  const serving = input.serving?.trim()
  return {
    id: crypto.randomUUID(),
    date: input.date,
    mealType: input.mealType,
    name: input.name.trim(),
    ...(serving ? { serving } : {}),
    calories: input.calories,
    proteinGrams: input.proteinGrams,
    carbGrams: input.carbGrams,
    fatGrams: input.fatGrams,
    createdAt: now.toISOString(),
  }
}

export function removeFoodEntry(entries: readonly FoodEntry[], id: string): FoodEntry[] {
  return entries.filter((entry) => entry.id !== id)
}

/** Replaces one row in place. Id and createdAt stay the same. */
export function updateFoodEntry(
  entries: readonly FoodEntry[],
  id: string,
  input: FoodEntryInput,
): FoodEntry[] {
  return entries.map((entry) => {
    if (entry.id !== id) return entry
    const serving = input.serving?.trim()
    return {
      id: entry.id,
      date: input.date,
      mealType: input.mealType,
      name: input.name.trim(),
      ...(serving ? { serving } : {}),
      calories: input.calories,
      proteinGrams: input.proteinGrams,
      carbGrams: input.carbGrams,
      fatGrams: input.fatGrams,
      createdAt: entry.createdAt,
    }
  })
}
