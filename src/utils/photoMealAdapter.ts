import type { ParsedMealFood } from '../types/mealMatch.ts'
import type { PhotoMeal, PhotoMealFood } from '../types/mealPhoto.ts'

/** Maps photo analysis foods into the shared USDA matching representation. */
export function photoFoodToParsed(food: PhotoMealFood): ParsedMealFood {
  return {
    name: food.name,
    quantity: food.quantity,
    unit: food.unit,
    quantitySpecified: false,
    quantityEstimated: food.quantityEstimated,
    preparation: food.preparation,
    brand: food.brand,
    needsClarification: food.needsClarification,
    clarification: food.clarification,
  }
}

export function photoMealToParsedFoods(meal: PhotoMeal): ParsedMealFood[] {
  return meal.foods.map(photoFoodToParsed)
}
