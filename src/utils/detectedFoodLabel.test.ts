import { describe, expect, it } from 'vitest'
import type { ParsedMealFood } from '../types/mealMatch.ts'
import { formatDetectedFoodLabel } from './detectedFoodLabel.ts'
import { formatQuantity } from './quantityFormat.ts'

function parsed(partial: Partial<ParsedMealFood> & Pick<ParsedMealFood, 'name'>): ParsedMealFood {
  return {
    quantity: 1,
    unit: null,
    quantitySpecified: true,
    preparation: null,
    brand: null,
    needsClarification: false,
    clarification: null,
    ...partial,
  }
}

describe('formatDetectedFoodLabel', () => {
  it('removes duplicated units, names, and preparation words', () => {
    expect(formatDetectedFoodLabel(parsed({ name: 'eggs', quantity: 3, unit: 'eggs' }))).toBe('3 eggs')
    expect(
      formatDetectedFoodLabel(
        parsed({
          name: 'Fried eggs',
          quantity: 2,
          unit: 'eggs',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'fried',
        }),
      ),
    ).toBe('About 2 fried eggs')
    expect(
      formatDetectedFoodLabel(
        parsed({
          name: 'Toast',
          quantity: 2,
          unit: 'triangles',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'toasted',
        }),
      ),
    ).toBe('About 2 triangles of toast')
    expect(
      formatDetectedFoodLabel(
        parsed({
          name: 'grilled chicken',
          quantity: 4,
          unit: 'oz',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'grilled',
        }),
      ),
    ).toBe('About 4 oz grilled chicken')
    expect(formatDetectedFoodLabel(parsed({ name: 'bread', quantity: 4, unit: 'pieces' }))).toBe(
      '4 pieces of bread',
    )
  })

  it('keeps brands and estimated-portion wording', () => {
    expect(
      formatDetectedFoodLabel(
        parsed({ name: 'Greek yogurt', quantity: 1, unit: 'cup', brand: 'Chobani' }),
      ),
    ).toBe('1 cup Chobani Greek yogurt')
    expect(
      formatDetectedFoodLabel(
        parsed({
          name: 'rice',
          quantity: 1,
          unit: 'cup',
          quantitySpecified: false,
          quantityEstimated: true,
        }),
      ),
    ).toBe('About 1 cup rice')
  })
})

describe('formatQuantity', () => {
  it('strips floating-point artifacts without changing whole numbers', () => {
    expect(formatQuantity(1.1339809250000001)).toBe('1.13')
    expect(formatQuantity(3)).toBe('3')
    expect(formatQuantity(1.5)).toBe('1.5')
  })
})
