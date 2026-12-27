import type { BarcodeProduct, BarcodeServing } from '../types/barcode.ts'
import type { FoodNutrition } from '../types/foodSearch.ts'
import { roundCalories, roundMacroGrams, scaleNutrition } from './foodServing.ts'

function compatibleNutrition(
  product: BarcodeProduct,
  serving: BarcodeServing,
): { nutrition: FoodNutrition; basisAmount: number } | null {
  if (serving.unit === 'serving') {
    if (!product.nutrition.perServing) return null
    return { nutrition: product.nutrition.perServing, basisAmount: 1 }
  }

  if (serving.unit === 'g') {
    if (product.nutrition.per100g) {
      return { nutrition: product.nutrition.per100g, basisAmount: 100 }
    }
    if (
      product.nutrition.perServing &&
      product.servingUnit === 'g' &&
      product.servingQuantity !== null &&
      product.servingQuantity > 0
    ) {
      return { nutrition: product.nutrition.perServing, basisAmount: product.servingQuantity }
    }
    return null
  }

  if (product.nutrition.per100ml) {
    return { nutrition: product.nutrition.per100ml, basisAmount: 100 }
  }
  if (
    product.nutrition.perServing &&
    product.servingUnit === 'ml' &&
    product.servingQuantity !== null &&
    product.servingQuantity > 0
  ) {
    return { nutrition: product.nutrition.perServing, basisAmount: product.servingQuantity }
  }
  return null
}

/** Scale barcode nutrition only when the serving unit matches an available basis. */
export function nutritionForBarcodeServing(
  product: BarcodeProduct,
  serving: BarcodeServing,
  quantity: number,
): FoodNutrition | null {
  if (!(serving.amount > 0) || !(quantity > 0)) return null
  const basis = compatibleNutrition(product, serving)
  if (!basis || !(basis.basisAmount > 0)) return null
  const factor = (serving.amount * quantity) / basis.basisAmount
  const scaled = scaleNutrition(basis.nutrition, factor)
  return {
    calories: roundCalories(scaled.calories),
    proteinGrams: roundMacroGrams(scaled.proteinGrams),
    carbGrams: roundMacroGrams(scaled.carbGrams),
    fatGrams: roundMacroGrams(scaled.fatGrams),
  }
}
