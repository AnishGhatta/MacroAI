import type { FoodEntryInput, MealType } from '../types/food.ts'
import { MEAL_TYPES } from '../types/food.ts'
import type { FoodSearchResult, FoodServing } from '../types/foodSearch.ts'
import { FOOD_LIMITS } from './foodForm.ts'
import {
  formatServingLabel,
  nutritionForServing,
  parseServingQuantity,
} from './foodServing.ts'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export interface SearchLogInput {
  result: FoodSearchResult
  serving: FoodServing
  quantityText: string
  mealType: MealType
  dateKey: string
}

export interface SearchLogErrors {
  quantity?: string
  mealType?: string
  nutrition?: string
}

function clip(text: string, max: number): string {
  const trimmed = text.trim()
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max)
}

export function foodNameForDiary(result: FoodSearchResult): string {
  const brand = result.brand?.trim()
  const combined =
    brand && !result.name.toLowerCase().includes(brand.toLowerCase())
      ? `${result.name} (${brand})`
      : result.name
  return clip(combined, FOOD_LIMITS.nameMaxLength)
}

export function searchResultToFoodEntry(
  input: SearchLogInput,
): { ok: true; entry: FoodEntryInput } | { ok: false; errors: SearchLogErrors } {
  if (!DATE_KEY.test(input.dateKey)) {
    throw new Error(`Expected a local YYYY-MM-DD date key, received "${input.dateKey}"`)
  }

  const errors: SearchLogErrors = {}
  const quantity = parseServingQuantity(input.quantityText)
  if (!quantity.ok) errors.quantity = quantity.error

  if (!MEAL_TYPES.includes(input.mealType)) {
    errors.mealType = 'Choose a meal.'
  }

  if (Object.keys(errors).length > 0 || !quantity.ok) return { ok: false, errors }

  const nutrition = nutritionForServing(input.result, input.serving, quantity.value)
  if (!nutrition) {
    return { ok: false, errors: { nutrition: "Can't calculate nutrition for that serving." } }
  }

  if (nutrition.calories > FOOD_LIMITS.caloriesMax) {
    return {
      ok: false,
      errors: { quantity: `Calories must be ${FOOD_LIMITS.caloriesMax} or less.` },
    }
  }
  if (
    nutrition.proteinGrams > FOOD_LIMITS.macroMax ||
    nutrition.carbGrams > FOOD_LIMITS.macroMax ||
    nutrition.fatGrams > FOOD_LIMITS.macroMax
  ) {
    return {
      ok: false,
      errors: { quantity: `Macros must be ${FOOD_LIMITS.macroMax}g or less.` },
    }
  }

  const serving = clip(formatServingLabel(input.serving, quantity.value), FOOD_LIMITS.servingMaxLength)

  return {
    ok: true,
    entry: {
      date: input.dateKey,
      mealType: input.mealType,
      name: foodNameForDiary(input.result),
      ...(serving ? { serving } : {}),
      calories: nutrition.calories,
      proteinGrams: nutrition.proteinGrams,
      carbGrams: nutrition.carbGrams,
      fatGrams: nutrition.fatGrams,
    },
  }
}
