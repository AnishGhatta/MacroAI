import type { BarcodeProduct, BarcodeServing } from '../types/barcode.ts'
import type { FoodEntryInput, MealType } from '../types/food.ts'
import { MEAL_TYPES } from '../types/food.ts'
import type { FoodFormValues } from './foodForm.ts'
import { FOOD_LIMITS } from './foodForm.ts'
import { nutritionForBarcodeServing } from './barcodeServing.ts'
import { parseServingQuantity, roundMacroGrams } from './foodServing.ts'

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export interface BarcodeLogInput {
  product: BarcodeProduct
  serving: BarcodeServing
  quantityText: string
  mealType: MealType
  dateKey: string
}

export interface BarcodeLogErrors {
  quantity?: string
  mealType?: string
  nutrition?: string
}

function clip(text: string, max: number): string {
  const trimmed = text.trim()
  return trimmed.length <= max ? trimmed : trimmed.slice(0, max)
}

export function barcodeProductName(product: BarcodeProduct): string {
  const brand = product.brand?.trim()
  const combined =
    brand && product.name && !product.name.toLowerCase().includes(brand.toLowerCase())
      ? `${product.name} (${brand})`
      : product.name
  return clip(combined, FOOD_LIMITS.nameMaxLength)
}

export function formatBarcodeServingLabel(serving: BarcodeServing, quantity: number): string {
  const qty = roundMacroGrams(quantity)
  const base = serving.label
  const name = qty === 1 ? base : `${qty} × ${base}`
  if (serving.unit === 'serving') return clip(name, FOOD_LIMITS.servingMaxLength)
  const amount = roundMacroGrams(serving.amount * qty)
  const unitLabel = `${amount} ${serving.unit}`
  if (base.toLowerCase().includes(unitLabel.toLowerCase()) && qty === 1) {
    return clip(name, FOOD_LIMITS.servingMaxLength)
  }
  return clip(`${name} (${unitLabel})`, FOOD_LIMITS.servingMaxLength)
}

export function canLogBarcodeProduct(product: BarcodeProduct): boolean {
  return (
    product.status === 'complete' &&
    Boolean(product.name.trim()) &&
    product.servings.length > 0 &&
    product.servings.some((serving) => nutritionForBarcodeServing(product, serving, 1) !== null)
  )
}

export function barcodeProductToEntry(
  input: BarcodeLogInput,
): { ok: true; entry: FoodEntryInput } | { ok: false; errors: BarcodeLogErrors } {
  if (!DATE_KEY.test(input.dateKey)) {
    throw new Error(`Expected a local YYYY-MM-DD date key, received "${input.dateKey}"`)
  }

  const errors: BarcodeLogErrors = {}
  if (!canLogBarcodeProduct(input.product)) {
    errors.nutrition = 'This product does not have complete nutrition to log.'
  }

  const quantity = parseServingQuantity(input.quantityText)
  if (!quantity.ok) errors.quantity = quantity.error
  if (!MEAL_TYPES.includes(input.mealType)) errors.mealType = 'Choose a meal.'
  if (Object.keys(errors).length > 0 || !quantity.ok) return { ok: false, errors }

  const nutrition = nutritionForBarcodeServing(input.product, input.serving, quantity.value)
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

  const serving = formatBarcodeServingLabel(input.serving, quantity.value)
  return {
    ok: true,
    entry: {
      date: input.dateKey,
      mealType: input.mealType,
      name: barcodeProductName(input.product) || 'Packaged food',
      ...(serving ? { serving } : {}),
      calories: nutrition.calories,
      proteinGrams: nutrition.proteinGrams,
      carbGrams: nutrition.carbGrams,
      fatGrams: nutrition.fatGrams,
    },
  }
}

export function barcodeManualFormValues(
  product: BarcodeProduct,
  mealType: MealType,
  serving?: BarcodeServing,
  quantityText = '1',
): FoodFormValues {
  const quantity = parseServingQuantity(quantityText)
  const nutrition =
    serving && quantity.ok ? nutritionForBarcodeServing(product, serving, quantity.value) : null
  return {
    mealType,
    name: barcodeProductName(product),
    serving: serving && quantity.ok ? formatBarcodeServingLabel(serving, quantity.value) : '',
    calories: nutrition ? String(nutrition.calories) : '',
    proteinGrams: nutrition ? String(nutrition.proteinGrams) : '',
    carbGrams: nutrition ? String(nutrition.carbGrams) : '',
    fatGrams: nutrition ? String(nutrition.fatGrams) : '',
  }
}
