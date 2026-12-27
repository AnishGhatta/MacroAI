import { describe, expect, it } from 'vitest'
import type { FoodSearchResult } from '../types/foodSearch.ts'
import {
  formatServingLabel,
  nutritionForServing,
  parseServingQuantity,
  roundCalories,
  roundMacroGrams,
  scaleFactor,
  scaleNutrition,
} from './foodServing.ts'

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

describe('rounding', () => {
  it('rounds calories to whole numbers and macros to two decimals', () => {
    expect(roundCalories(121.4)).toBe(121)
    expect(roundCalories(121.5)).toBe(122)
    expect(roundMacroGrams(28.615)).toBe(28.62)
    expect(roundMacroGrams(28.614)).toBe(28.61)
  })
})

describe('scaleFactor / scaleNutrition', () => {
  it('scales a 126 g banana from a 100 g basis', () => {
    const factor = scaleFactor(banana.basis, banana.servings[0]!, 1)
    expect(factor).toBeCloseTo(1.26, 6)
    expect(scaleNutrition(banana.nutrition, factor!)).toEqual({
      calories: 122,
      proteinGrams: 0.93,
      carbGrams: 28.61,
      fatGrams: 0.35,
    })
  })

  it('applies decimal quantity after the serving switch', () => {
    const serving = banana.servings[0]!
    expect(nutritionForServing(banana, serving, 1.5)).toEqual({
      calories: 183,
      proteinGrams: 1.4,
      carbGrams: 42.92,
      fatGrams: 0.53,
    })
  })

  it('returns null for invalid grams or quantity', () => {
    expect(scaleFactor(banana.basis, { id: 'x', label: 'x', gramWeight: 0 }, 1)).toBeNull()
    expect(nutritionForServing(banana, banana.servings[0]!, 0)).toBeNull()
  })
})

describe('parseServingQuantity', () => {
  it('accepts decimals and rejects empty or out-of-range values', () => {
    expect(parseServingQuantity('1.5')).toEqual({ ok: true, value: 1.5 })
    expect(parseServingQuantity('0.25')).toEqual({ ok: true, value: 0.25 })
    expect(parseServingQuantity('')).toMatchObject({ ok: false })
    expect(parseServingQuantity('0')).toMatchObject({ ok: false })
    expect(parseServingQuantity('100')).toMatchObject({ ok: false })
  })
})

describe('formatServingLabel', () => {
  it('keeps quantity 1 plain and prefixes other quantities', () => {
    const bananaServing = banana.servings[0]!
    expect(formatServingLabel(bananaServing, 1)).toBe('1 banana (126 g)')
    expect(formatServingLabel(bananaServing, 1.5)).toBe('1.5 × 1 banana (189 g)')
    expect(formatServingLabel(banana.servings[1]!, 2)).toBe('2 × 100 g (200 g)')
  })
})
