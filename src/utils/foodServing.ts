import type { FoodNutrition, FoodSearchResult, FoodServing } from '../types/foodSearch.ts'
import { parseNumber } from './validation.ts'

export const SERVING_QUANTITY = {
  min: 0.01,
  max: 99,
} as const

/** Calories stay whole numbers to match FoodEntry / the manual form. */
export function roundCalories(value: number): number {
  return Math.round(value)
}

/** Macros keep two decimals, same as parseFoodForm. */
export function roundMacroGrams(value: number): number {
  return Math.round(value * 100) / 100
}

export function servingById(
  result: FoodSearchResult,
  servingId: string,
): FoodServing | undefined {
  return result.servings.find((serving) => serving.id === servingId)
}

export function parseServingQuantity(
  text: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const value = parseNumber(text)
  if (value === null) return { ok: false, error: 'Enter a serving quantity.' }
  if (value <= 0) return { ok: false, error: 'Quantity must be greater than 0.' }
  if (value < SERVING_QUANTITY.min) {
    return { ok: false, error: `Quantity must be at least ${SERVING_QUANTITY.min}.` }
  }
  if (value > SERVING_QUANTITY.max) {
    return { ok: false, error: `Quantity must be ${SERVING_QUANTITY.max} or less.` }
  }
  return { ok: true, value: roundMacroGrams(value) }
}

export function scaleFactor(
  basis: FoodServing,
  serving: FoodServing,
  quantity: number,
): number | null {
  if (!(basis.gramWeight > 0) || !(serving.gramWeight > 0) || !(quantity > 0)) {
    return null
  }
  return (serving.gramWeight / basis.gramWeight) * quantity
}

export function scaleNutrition(
  nutrition: FoodNutrition,
  factor: number,
): FoodNutrition {
  return {
    calories: roundCalories(nutrition.calories * factor),
    proteinGrams: roundMacroGrams(nutrition.proteinGrams * factor),
    carbGrams: roundMacroGrams(nutrition.carbGrams * factor),
    fatGrams: roundMacroGrams(nutrition.fatGrams * factor),
  }
}

export function nutritionForServing(
  result: FoodSearchResult,
  serving: FoodServing,
  quantity: number,
): FoodNutrition | null {
  const factor = scaleFactor(result.basis, serving, quantity)
  if (factor === null) return null
  return scaleNutrition(result.nutrition, factor)
}

export function formatServingLabel(serving: FoodServing, quantity: number): string {
  const qty = roundMacroGrams(quantity)
  const grams = formatGramsLabel(serving.gramWeight * qty)
  const base = serving.label
  const qtyText = Number.isInteger(qty) ? String(qty) : String(qty)
  const name = qty === 1 ? base : `${qtyText} × ${base}`
  if (!grams) return name
  if (/\d+\s*g\b/i.test(base) && qty === 1) return name
  return `${name} (${grams})`
}

function formatGramsLabel(grams: number): string | null {
  if (!(grams > 0)) return null
  const rounded = Math.round(grams * 10) / 10
  return Number.isInteger(rounded) ? `${rounded} g` : `${rounded.toFixed(1)} g`
}
