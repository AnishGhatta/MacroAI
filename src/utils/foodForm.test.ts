import { describe, expect, it } from 'vitest'
import {
  EMPTY_FOOD_FORM,
  foodFormValuesFromEntry,
  nutritionConsistencyWarning,
  parseFoodForm,
} from './foodForm.ts'

const valid = {
  ...EMPTY_FOOD_FORM,
  mealType: 'lunch' as const,
  name: 'Chicken and rice',
  serving: '6 oz chicken + 1 cup rice',
  calories: '600',
  proteinGrams: '50',
  carbGrams: '60.5',
  fatGrams: '10',
}

describe('parseFoodForm', () => {
  it('accepts a complete manual entry', () => {
    expect(parseFoodForm(valid, '2026-10-04')).toEqual({
      ok: true,
      entry: {
        date: '2026-10-04',
        mealType: 'lunch',
        name: 'Chicken and rice',
        serving: '6 oz chicken + 1 cup rice',
        calories: 600,
        proteinGrams: 50,
        carbGrams: 60.5,
        fatGrams: 10,
      },
    })
  })

  it('requires a name and numeric nutrition', () => {
    const result = parseFoodForm(EMPTY_FOOD_FORM, '2026-10-04')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.name).toMatch(/food name/i)
    expect(result.errors.calories).toMatch(/whole number/i)
    expect(result.errors.proteinGrams).toMatch(/protein/i)
    expect(result.errors.carbGrams).toMatch(/carbs/i)
    expect(result.errors.fatGrams).toMatch(/fat/i)
  })

  it('rejects fractional calories and negative macros', () => {
    const result = parseFoodForm(
      { ...valid, calories: '600.4', proteinGrams: '-1' },
      '2026-10-04',
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.calories).toMatch(/whole number/i)
    expect(result.errors.proteinGrams).toMatch(/negative/i)
  })

  it('prefills edit values from a saved food', () => {
    expect(
      foodFormValuesFromEntry({
        id: 'food-1',
        date: '2026-10-04',
        mealType: 'lunch',
        name: 'Chicken and rice',
        serving: '6 oz chicken + 1 cup rice',
        calories: 600,
        proteinGrams: 50,
        carbGrams: 60.5,
        fatGrams: 10,
        createdAt: '2026-10-04T16:00:00.000Z',
      }),
    ).toEqual({
      mealType: 'lunch',
      name: 'Chicken and rice',
      serving: '6 oz chicken + 1 cup rice',
      calories: '600',
      proteinGrams: '50',
      carbGrams: '60.5',
      fatGrams: '10',
    })
  })

  it('allows zero calories and zero macros', () => {
    const result = parseFoodForm(
      { ...valid, calories: '0', proteinGrams: '0', carbGrams: '0', fatGrams: '0', serving: '' },
      '2026-10-03',
    )
    expect(result).toEqual({
      ok: true,
      entry: {
        date: '2026-10-03',
        mealType: 'lunch',
        name: 'Chicken and rice',
        calories: 0,
        proteinGrams: 0,
        carbGrams: 0,
        fatGrams: 0,
      },
    })
  })
})

describe('nutritionConsistencyWarning', () => {
  it('warns when macros imply far more energy than the entered calories', () => {
    expect(
      nutritionConsistencyWarning({
        calories: '1400',
        proteinGrams: '2213',
        carbGrams: '0',
        fatGrams: '0',
      }),
    ).toMatch(/inconsistent/)
  })

  it('allows ordinary rounding and does not block saving', () => {
    expect(
      nutritionConsistencyWarning({
        calories: '600',
        proteinGrams: '50',
        carbGrams: '60.5',
        fatGrams: '10',
      }),
    ).toBeNull()
    expect(
      parseFoodForm(
        { ...valid, calories: '200', proteinGrams: '400', carbGrams: '0', fatGrams: '0' },
        '2026-10-04',
      ).ok,
    ).toBe(true)
  })
})
