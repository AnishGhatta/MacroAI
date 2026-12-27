/** Normalized food lookup types. Raw USDA payloads never enter React. */

export interface FoodNutrition {
  calories: number
  proteinGrams: number
  carbGrams: number
  fatGrams: number
}

export interface FoodServing {
  id: string
  label: string
  gramWeight: number
}

export interface FoodSearchResult {
  id: string
  name: string
  brand?: string
  /** Short dataset / brand label so similar names can be told apart. */
  sourceLabel: string
  /** Nutrition for `basis` at quantity 1. USDA values are per 100 g. */
  nutrition: FoodNutrition
  basis: FoodServing
  servings: FoodServing[]
  defaultServingId: string
}

export type FoodSearchErrorCode =
  | 'unconfigured'
  | 'network'
  | 'http'
  | 'invalid'
  | 'not_found'
  | 'rate_limited'
  | 'aborted'
