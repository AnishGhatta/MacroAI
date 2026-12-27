import type { FoodNutrition, FoodSearchResult, FoodServing } from './foodSearch.ts'

/** Parsed food item from Phase 5A. Kept local so the client does not import server modules. */
export interface ParsedMeal {
  foods: ParsedMealFood[]
  needsClarification: boolean
  clarification: string | null
}

export interface ParsedMealFood {
  name: string
  quantity: number | null
  unit: string | null
  quantitySpecified: boolean
  /** Present for photo-derived foods. Visual estimates are never user-specified. */
  quantityEstimated?: boolean
  preparation: string | null
  brand: string | null
  needsClarification: boolean
  clarification: string | null
}

export type MatchStatus = 'strong' | 'uncertain' | 'unmatched' | 'error'

export type ServingStatus = 'resolved' | 'unresolved' | 'unavailable'

export interface MealFoodMatch {
  parsed: ParsedMealFood
  matchStatus: MatchStatus
  suggestedFood: FoodSearchResult | null
  alternatives: FoodSearchResult[]
  servingStatus: ServingStatus
  resolvedQuantity: number | null
  resolvedServing: FoodServing | null
  nutrition: FoodNutrition | null
  clarification: string | null
  error: string | null
}

export interface MealMatchResult {
  foods: MealFoodMatch[]
  totals: FoodNutrition | null
  totalsComplete: boolean
  needsClarification: boolean
}
