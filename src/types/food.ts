/** Stable meal identifiers — display labels live in foodDiary helpers. */
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export const MEAL_TYPES: readonly MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
]

/** One logged food. `date` is a local YYYY-MM-DD calendar key. */
export interface FoodEntry {
  id: string
  date: string
  mealType: MealType
  name: string
  serving?: string
  calories: number
  proteinGrams: number
  carbGrams: number
  fatGrams: number
  createdAt: string
}

/** User-supplied fields before an id and timestamp are assigned. */
export interface FoodEntryInput {
  date: string
  mealType: MealType
  name: string
  serving?: string
  calories: number
  proteinGrams: number
  carbGrams: number
  fatGrams: number
}

export interface DailyConsumed {
  calories: number
  proteinGrams: number
  carbGrams: number
  fatGrams: number
}
