import { describe, expect, it } from 'vitest'
import type { FoodSearchResult } from '../types/foodSearch.ts'
import { foodNameForDiary, searchResultToFoodEntry } from './foodSearchToEntry.ts'

const banana: FoodSearchResult = {
  id: '2709224',
  name: 'Banana, raw',
  sourceLabel: 'USDA Survey',
  nutrition: {
    calories: 97,
    proteinGrams: 0.74,
    carbGrams: 22.71,
    fatGrams: 0.28,
  },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:1', label: '1 banana', gramWeight: 126 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:1',
}

describe('searchResultToFoodEntry', () => {
  it('stores final name, serving, and scaled nutrition on the selected date', () => {
    const result = searchResultToFoodEntry({
      result: banana,
      serving: banana.servings[0]!,
      quantityText: '1.5',
      mealType: 'snack',
      dateKey: '2026-10-03',
    })
    expect(result).toEqual({
      ok: true,
      entry: {
        date: '2026-10-03',
        mealType: 'snack',
        name: 'Banana, raw',
        serving: '1.5 × 1 banana (189 g)',
        calories: 183,
        proteinGrams: 1.4,
        carbGrams: 42.92,
        fatGrams: 0.53,
      },
    })
  })

  it('appends brand when it is not already in the name, clipped to 80 characters', () => {
    const branded: FoodSearchResult = {
      ...banana,
      name: 'Plain Low-Fat Greek Yogurt',
      brand: 'Chobani',
    }
    expect(foodNameForDiary(branded)).toBe('Plain Low-Fat Greek Yogurt (Chobani)')
    expect(
      foodNameForDiary({
        ...branded,
        name: 'A'.repeat(90),
      }).length,
    ).toBe(80)
  })

  it('rejects an invalid quantity without inventing nutrition', () => {
    const result = searchResultToFoodEntry({
      result: banana,
      serving: banana.servings[0]!,
      quantityText: '',
      mealType: 'lunch',
      dateKey: '2026-10-04',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.quantity).toMatch(/quantity/i)
  })
})
