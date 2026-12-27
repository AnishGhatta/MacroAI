import { describe, expect, it } from 'vitest'
import type { PhotoMeal } from '../types/mealPhoto.ts'
import { photoFoodToParsed, photoMealToParsedFoods } from './photoMealAdapter.ts'

const meal: PhotoMeal = {
  foods: [
    {
      name: 'banana',
      quantity: 1,
      unit: 'medium banana',
      quantitySpecified: false,
      quantityEstimated: true,
      preparation: null,
      brand: null,
      needsClarification: false,
      clarification: null,
    },
    {
      name: 'rice',
      quantity: null,
      unit: null,
      quantitySpecified: false,
      quantityEstimated: false,
      preparation: null,
      brand: null,
      needsClarification: true,
      clarification: 'The amount of rice is unclear.',
    },
  ],
  needsClarification: true,
  clarification: 'Photo portions are estimates and need review before logging.',
}

describe('photoMealAdapter', () => {
  it('preserves estimated quantity provenance without marking portions as specified', () => {
    const parsed = photoFoodToParsed(meal.foods[0]!)
    expect(parsed).toMatchObject({
      name: 'banana',
      quantity: 1,
      unit: 'medium banana',
      quantitySpecified: false,
      quantityEstimated: true,
    })
  })

  it('keeps unresolved photo portions unspecified and unestimated', () => {
    const parsed = photoMealToParsedFoods(meal)
    expect(parsed[1]).toMatchObject({
      name: 'rice',
      quantity: null,
      quantitySpecified: false,
      quantityEstimated: false,
      clarification: 'The amount of rice is unclear.',
    })
  })
})
