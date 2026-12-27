import type { FoodEntryInput, MealType } from '../types/food.ts'
import type { FoodNutrition, FoodSearchResult, FoodServing } from '../types/foodSearch.ts'
import type { MatchStatus, MealFoodMatch, ParsedMealFood } from '../types/mealMatch.ts'
import { FOOD_LIMITS } from './foodForm.ts'
import { searchResultToFoodEntry } from './foodSearchToEntry.ts'
import {
  formatServingLabel,
  nutritionForServing,
  parseServingQuantity,
  roundCalories,
  roundMacroGrams,
  servingById,
} from './foodServing.ts'
import { resolveServing } from '../services/mealMatch/resolveServing.ts'
import { formatQuantityText } from './quantityFormat.ts'

export interface ManualReviewFood {
  name: string
  serving?: string
  calories: number
  proteinGrams: number
  carbGrams: number
  fatGrams: number
}

export interface ReviewFood {
  id: string
  parsed: ParsedMealFood
  matchStatus: MatchStatus
  food: FoodSearchResult | null
  alternatives: FoodSearchResult[]
  servingId: string | null
  quantityText: string
  confirmed: boolean
  portionEstimated: boolean
  portionConfirmed: boolean
  clarification: string | null
  error: string | null
  manual: ManualReviewFood | null
}

export interface ReviewTotals {
  nutrition: FoodNutrition | null
  complete: boolean
}

function quantityTextFrom(value: number | null): string {
  return formatQuantityText(value)
}

export function reviewFoodFromMatch(match: MealFoodMatch, id: string): ReviewFood {
  return {
    id,
    parsed: match.parsed,
    matchStatus: match.matchStatus,
    food: match.suggestedFood,
    alternatives: match.alternatives,
    servingId: match.resolvedServing?.id ?? null,
    quantityText: quantityTextFrom(match.resolvedQuantity),
    confirmed: match.matchStatus === 'strong' && match.nutrition !== null,
    portionEstimated: match.parsed.quantityEstimated === true,
    portionConfirmed: match.parsed.quantityEstimated !== true,
    clarification: match.clarification,
    error: match.error,
    manual: null,
  }
}

export function selectedServing(item: ReviewFood): FoodServing | null {
  if (!item.food || !item.servingId) return null
  return servingById(item.food, item.servingId) ?? null
}

export function reviewNutrition(item: ReviewFood): FoodNutrition | null {
  if (item.manual) {
    return {
      calories: item.manual.calories,
      proteinGrams: item.manual.proteinGrams,
      carbGrams: item.manual.carbGrams,
      fatGrams: item.manual.fatGrams,
    }
  }
  const serving = selectedServing(item)
  const quantity = parseServingQuantity(item.quantityText)
  if (!item.food || !serving || !quantity.ok) return null
  return nutritionForServing(item.food, serving, quantity.value)
}

export function reviewGrams(item: ReviewFood): number | null {
  const serving = selectedServing(item)
  const quantity = parseServingQuantity(item.quantityText)
  if (!serving || !quantity.ok) return null
  return Math.round(serving.gramWeight * quantity.value * 10) / 10
}

export function needsMatchConfirmation(item: ReviewFood): boolean {
  return !item.manual && item.matchStatus === 'uncertain' && item.food !== null && !item.confirmed
}

export function needsPortionConfirmation(item: ReviewFood): boolean {
  return (
    !item.manual &&
    item.portionEstimated &&
    !item.portionConfirmed &&
    reviewNutrition(item) !== null
  )
}

export function isReviewFoodReady(item: ReviewFood): boolean {
  if (item.manual) return true
  if (item.matchStatus === 'unmatched' || item.matchStatus === 'error') return false
  if (!item.food || !selectedServing(item) || !reviewNutrition(item)) return false
  if (needsMatchConfirmation(item)) return false
  if (needsPortionConfirmation(item)) return false
  return true
}

export function reviewStatusMessage(item: ReviewFood): string | null {
  if (item.manual) return null
  if (item.matchStatus === 'error') {
    return item.error ?? "Couldn't look up this food. Search USDA or enter it manually."
  }
  if (item.matchStatus === 'unmatched' || !item.food) {
    return item.clarification ?? 'No USDA match was found. Search for a food or enter it manually.'
  }
  if (!reviewNutrition(item)) {
    return item.clarification ?? 'Choose a serving and quantity before logging this food.'
  }
  if (needsMatchConfirmation(item)) {
    return 'This suggested food needs confirmation.'
  }
  if (needsPortionConfirmation(item)) {
    return 'This estimated portion needs confirmation.'
  }
  return null
}

export function reviewTotals(foods: readonly ReviewFood[]): ReviewTotals {
  const resolved = foods
    .map((item) => reviewNutrition(item))
    .filter((nutrition): nutrition is FoodNutrition => nutrition !== null)

  if (resolved.length === 0) return { nutrition: null, complete: false }

  const totals = resolved.reduce<FoodNutrition>(
    (sum, nutrition) => ({
      calories: sum.calories + nutrition.calories,
      proteinGrams: sum.proteinGrams + nutrition.proteinGrams,
      carbGrams: sum.carbGrams + nutrition.carbGrams,
      fatGrams: sum.fatGrams + nutrition.fatGrams,
    }),
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 },
  )

  return {
    nutrition: {
      calories: roundCalories(totals.calories),
      proteinGrams: roundMacroGrams(totals.proteinGrams),
      carbGrams: roundMacroGrams(totals.carbGrams),
      fatGrams: roundMacroGrams(totals.fatGrams),
    },
    complete: foods.length > 0 && foods.every((item) => reviewNutrition(item) !== null),
  }
}

export function canLogReviewedMeal(foods: readonly ReviewFood[]): boolean {
  return foods.length > 0 && foods.every(isReviewFoodReady)
}

export function logBlockedReason(foods: readonly ReviewFood[]): string | null {
  if (canLogReviewedMeal(foods)) return null
  if (foods.length === 0) return 'Add at least one food before logging this meal.'
  if (foods.some((item) => item.matchStatus === 'unmatched' || item.matchStatus === 'error' || !item.food)) {
    return 'Search USDA, enter the food manually, or remove foods that could not be matched.'
  }
  if (foods.some((item) => !reviewNutrition(item))) {
    return 'Choose a serving and quantity for each food, or remove unfinished foods.'
  }
  if (foods.some(needsMatchConfirmation)) {
    return 'Confirm suggested foods, choose another match, or remove them before logging.'
  }
  if (foods.some(needsPortionConfirmation)) {
    return 'Confirm estimated portions, adjust them, or remove those foods before logging.'
  }
  return 'Resolve or remove unfinished foods before logging this meal.'
}

export function updateReviewFood(
  foods: readonly ReviewFood[],
  id: string,
  patch: Partial<ReviewFood>,
): ReviewFood[] {
  return foods.map((item) => (item.id === id ? { ...item, ...patch } : item))
}

export function removeReviewFood(foods: readonly ReviewFood[], id: string): ReviewFood[] {
  return foods.filter((item) => item.id !== id)
}

export function applyMatchedFood(
  item: ReviewFood,
  food: FoodSearchResult,
  confirmed: boolean,
): ReviewFood {
  const resolved = resolveServing(item.parsed, food)

  return {
    ...item,
    matchStatus: confirmed ? 'strong' : item.matchStatus,
    food,
    servingId: resolved.status === 'resolved' ? (resolved.serving?.id ?? null) : null,
    quantityText:
      resolved.status === 'resolved' && resolved.quantity !== null
        ? formatQuantityText(resolved.quantity)
        : item.quantityText || '1',
    confirmed,
    portionConfirmed: item.portionEstimated ? false : item.portionConfirmed,
    clarification:
      resolved.status === 'resolved'
        ? null
        : (resolved.clarification ?? 'Choose a serving and quantity before logging this food.'),
    error: null,
    manual: null,
    alternatives: item.alternatives.filter((alternative) => alternative.id !== food.id),
  }
}

export function applyManualFood(item: ReviewFood, manual: ManualReviewFood): ReviewFood {
  return {
    ...item,
    matchStatus: 'strong',
    confirmed: true,
    portionConfirmed: true,
    clarification: null,
    error: null,
    manual,
  }
}

export function confirmEstimatedPortion(item: ReviewFood): ReviewFood {
  if (reviewNutrition(item) === null) return item
  return { ...item, portionConfirmed: true }
}

export function confirmAllEstimatedPortions(foods: readonly ReviewFood[]): ReviewFood[] {
  return foods.map((item) => (needsPortionConfirmation(item) ? confirmEstimatedPortion(item) : item))
}

export function updateReviewQuantity(item: ReviewFood, quantityText: string): ReviewFood {
  const next = { ...item, quantityText }
  const validPortion = reviewNutrition(next) !== null
  return {
    ...next,
    portionConfirmed: item.portionEstimated ? validPortion : item.portionConfirmed,
  }
}

export function updateReviewServing(item: ReviewFood, servingId: string): ReviewFood {
  return {
    ...item,
    servingId: servingId || null,
    quantityText: item.quantityText || '1',
    clarification: servingId ? null : item.clarification,
    portionConfirmed: item.portionEstimated ? false : item.portionConfirmed,
  }
}

export function reviewedMealToEntries(
  foods: readonly ReviewFood[],
  mealType: MealType,
  dateKey: string,
): { ok: true; entries: FoodEntryInput[] } | { ok: false; message: string } {
  if (!canLogReviewedMeal(foods)) {
    return { ok: false, message: 'Resolve or remove unfinished foods before logging this meal.' }
  }

  const entries: FoodEntryInput[] = []
  for (const item of foods) {
    if (item.manual) {
      const serving = item.manual.serving?.trim()
      entries.push({
        date: dateKey,
        mealType,
        name: item.manual.name.trim().slice(0, FOOD_LIMITS.nameMaxLength),
        ...(serving ? { serving: serving.slice(0, FOOD_LIMITS.servingMaxLength) } : {}),
        calories: item.manual.calories,
        proteinGrams: item.manual.proteinGrams,
        carbGrams: item.manual.carbGrams,
        fatGrams: item.manual.fatGrams,
      })
      continue
    }

    const serving = selectedServing(item)
    if (!item.food || !serving) {
      return { ok: false, message: 'Resolve or remove unfinished foods before logging this meal.' }
    }
    const converted = searchResultToFoodEntry({
      result: item.food,
      serving,
      quantityText: item.quantityText,
      mealType,
      dateKey,
    })
    if (!converted.ok) {
      return { ok: false, message: converted.errors.quantity ?? converted.errors.nutrition ?? 'Check each food before logging.' }
    }
    entries.push(converted.entry)
  }

  return { ok: true, entries }
}

export function reviewServingLabel(item: ReviewFood): string | null {
  if (item.manual) return item.manual.serving ?? null
  const serving = selectedServing(item)
  const quantity = parseServingQuantity(item.quantityText)
  if (!serving || !quantity.ok) return null
  return formatServingLabel(serving, quantity.value)
}
