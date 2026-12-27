import { describe, expect, it } from 'vitest'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import type { ParsedMealFood } from '../../types/mealMatch.ts'
import { resolveServing } from './resolveServing.ts'

const chicken: FoodSearchResult = {
  id: '10',
  name: 'Chicken, broilers or fryers, breast, meat only, cooked, grilled',
  sourceLabel: 'USDA SR Legacy',
  nutrition: { calories: 151, proteinGrams: 30.54, carbGrams: 0, fatGrams: 3.17 },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:oz', label: '3 oz', gramWeight: 85 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:oz',
}

const egg: FoodSearchResult = {
  id: '11',
  name: 'Egg, whole, cooked, hard-boiled',
  sourceLabel: 'USDA SR Legacy',
  nutrition: { calories: 155, proteinGrams: 12.58, carbGrams: 1.12, fatGrams: 10.61 },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:egg', label: '1 egg', gramWeight: 50 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:egg',
}

const rice: FoodSearchResult = {
  id: '12',
  name: 'Rice, white, long-grain, regular, cooked',
  sourceLabel: 'USDA SR Legacy',
  nutrition: { calories: 130, proteinGrams: 2.69, carbGrams: 28.17, fatGrams: 0.28 },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:cup', label: '1 cup', gramWeight: 158 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:cup',
}

const peanutButter: FoodSearchResult = {
  id: '13',
  name: 'Peanut butter, smooth style, without salt',
  sourceLabel: 'USDA SR Legacy',
  nutrition: { calories: 598, proteinGrams: 22.21, carbGrams: 22.31, fatGrams: 51.36 },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:tbsp', label: '1 tbsp', gramWeight: 16 },
    { id: 'p:cup-a', label: '1 cup', gramWeight: 258 },
    { id: 'p:cup-b', label: '1 cup, stirred', gramWeight: 250 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:tbsp',
}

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

describe('resolveServing', () => {
  it('resolves explicit gram quantities against the 100 g basis', () => {
    const result = resolveServing(
      parsed({ name: 'chicken breast', quantity: 150, unit: 'grams' }),
      chicken,
    )
    expect(result).toMatchObject({
      status: 'resolved',
      quantity: 1.5,
      serving: { id: 'g:100' },
    })
  })

  it('resolves countable foods when the unit is missing', () => {
    const result = resolveServing(parsed({ name: 'eggs', quantity: 3, unit: null }), egg)
    expect(result).toMatchObject({
      status: 'resolved',
      quantity: 3,
      serving: { id: 'p:egg', gramWeight: 50 },
    })
  })

  it('resolves household tablespoons and fractional cups', () => {
    expect(
      resolveServing(parsed({ name: 'peanut butter', quantity: 2, unit: 'tablespoons' }), peanutButter),
    ).toMatchObject({ status: 'resolved', quantity: 2, serving: { id: 'p:tbsp' } })

    expect(
      resolveServing(parsed({ name: 'rice', quantity: 0.5, unit: 'cup' }), rice),
    ).toMatchObject({ status: 'resolved', quantity: 0.5, serving: { id: 'p:cup' } })
  })

  it('converts weight ounces without treating them as fluid ounces', () => {
    const ounces = resolveServing(parsed({ name: 'chicken breast', quantity: 2, unit: 'oz' }), chicken)
    expect(ounces.status).toBe('resolved')
    expect(ounces.serving?.id).toBe('g:100')
    expect(ounces.quantity).toBeCloseTo((2 * 28.349523125) / 100, 6)

    expect(
      resolveServing(parsed({ name: 'chicken breast', quantity: 2, unit: 'fl oz' }), chicken).status,
    ).toBe('unresolved')
  })

  it('leaves ambiguous portions and missing gram weights unresolved', () => {
    expect(
      resolveServing(
        parsed({
          name: 'pasta',
          quantity: 1,
          unit: 'bowl',
          quantitySpecified: true,
        }),
        rice,
      ).status,
    ).toBe('unresolved')

    expect(
      resolveServing(
        parsed({
          name: 'pasta',
          quantity: null,
          unit: 'bowl',
          quantitySpecified: false,
          clarification: 'How large was the bowl of pasta?',
        }),
        rice,
      ),
    ).toMatchObject({
      status: 'unresolved',
      clarification: 'How large was the bowl of pasta?',
    })

    const noCupRice: FoodSearchResult = {
      ...rice,
      servings: [{ id: 'g:100', label: '100 g', gramWeight: 100 }],
    }
    expect(resolveServing(parsed({ name: 'rice', quantity: 1, unit: 'cup' }), noCupRice).status).toBe(
      'unresolved',
    )
  })

  it('resolves visually estimated quantities without treating them as user-specified', () => {
    const estimated = resolveServing(
      parsed({
        name: 'banana',
        quantity: 1,
        unit: null,
        quantitySpecified: false,
        quantityEstimated: true,
      }),
      {
        ...egg,
        id: '4',
        name: 'Banana, raw',
        servings: [
          { id: 'p:banana', label: '1 banana', gramWeight: 126 },
          { id: 'g:100', label: '100 g', gramWeight: 100 },
        ],
        defaultServingId: 'p:banana',
      },
    )
    expect(estimated).toMatchObject({
      status: 'resolved',
      quantity: 1,
      serving: { id: 'p:banana' },
    })

    expect(
      resolveServing(
        parsed({
          name: 'pasta',
          quantity: 1,
          unit: 'bowl',
          quantitySpecified: false,
          quantityEstimated: true,
        }),
        rice,
      ).status,
    ).toBe('unresolved')
  })

  it('still leaves unspecified text quantities unresolved', () => {
    expect(
      resolveServing(
        parsed({
          name: 'rice',
          quantity: null,
          unit: null,
          quantitySpecified: false,
        }),
        rice,
      ).status,
    ).toBe('unresolved')
  })

  it('does not guess between conflicting household gram weights', () => {
    expect(
      resolveServing(parsed({ name: 'peanut butter', quantity: 1, unit: 'cup' }), peanutButter).status,
    ).toBe('unresolved')
  })

  it('resolves sized fruit counts and leaves unsized multi-size fruit unresolved', () => {
    const apple: FoodSearchResult = {
      ...rice,
      id: '35',
      name: 'Apple, raw',
      servings: [
        { id: 'p:small', label: '1 small', gramWeight: 149 },
        { id: 'p:medium', label: '1 medium', gramWeight: 182 },
        { id: 'p:large', label: '1 large', gramWeight: 223 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }
    const bananaFood: FoodSearchResult = {
      ...rice,
      id: '4',
      name: 'Banana, raw',
      servings: [
        { id: 'p:banana', label: '1 banana', gramWeight: 126 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }

    expect(
      resolveServing(parsed({ name: 'apple', quantity: 1, unit: 'medium apple' }), apple),
    ).toMatchObject({ status: 'resolved', quantity: 1, serving: { id: 'p:medium' } })
    expect(resolveServing(parsed({ name: 'apple', quantity: 1, unit: 'medium' }), apple)).toMatchObject({
      status: 'resolved',
      serving: { id: 'p:medium' },
    })
    expect(resolveServing(parsed({ name: 'apple', quantity: 1, unit: null }), apple).status).toBe(
      'unresolved',
    )
    expect(
      resolveServing(parsed({ name: 'banana', quantity: 1, unit: 'medium banana' }), bananaFood),
    ).toMatchObject({ status: 'resolved', serving: { id: 'p:banana' } })
    expect(
      resolveServing(
        parsed({
          name: 'nuts',
          quantity: 1,
          unit: 'handful',
          quantitySpecified: false,
          quantityEstimated: true,
        }),
        rice,
      ).status,
    ).toBe('unresolved')
  })

  it('uses a cooked cup serving when the preparation is cooked', () => {
    const oatmeal: FoodSearchResult = {
      ...rice,
      id: '32',
      name: 'Oatmeal, NFS',
      servings: [
        { id: 'p:cooked', label: '1 cup, cooked', gramWeight: 240 },
        { id: 'p:dry', label: '1 cup, dry, yields', gramWeight: 485 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }
    expect(
      resolveServing(
        parsed({ name: 'oatmeal', quantity: 1, unit: 'cup', preparation: 'cooked' }),
        oatmeal,
      ),
    ).toMatchObject({ status: 'resolved', quantity: 1, serving: { id: 'p:cooked' } })
  })

  it('ignores guideline cup amounts when a standard cup serving exists', () => {
    const milk: FoodSearchResult = {
      ...rice,
      id: '34',
      name: 'Milk, whole',
      servings: [
        { id: 'p:guide', label: 'Guideline amount per cup of hot cereal', gramWeight: 61 },
        { id: 'p:cup', label: '1 cup', gramWeight: 244 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }
    expect(resolveServing(parsed({ name: 'whole milk', quantity: 1, unit: 'cup' }), milk)).toMatchObject({
      status: 'resolved',
      serving: { id: 'p:cup' },
    })
  })

  it('resolves a unique fried-egg count and leaves ambiguous bread slices unresolved', () => {
    const friedEgg: FoodSearchResult = {
      ...egg,
      id: '90',
      name: 'Egg, whole, cooked, fried',
      servings: [
        { id: 'p:large', label: '1 large', gramWeight: 46 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }
    expect(
      resolveServing(
        parsed({
          name: 'Fried eggs',
          quantity: 2,
          unit: 'eggs',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'fried',
        }),
        friedEgg,
      ),
    ).toMatchObject({ status: 'resolved', quantity: 2, serving: { id: 'p:large' } })

    const bread: FoodSearchResult = {
      ...rice,
      id: '91',
      name: 'Bread, white',
      servings: [
        { id: 'p:small', label: '1 small or thin/very thin slice', gramWeight: 24 },
        { id: 'p:medium', label: '1 medium or regular slice', gramWeight: 28 },
        { id: 'p:large', label: '1 large or thick slice', gramWeight: 43 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    }
    expect(
      resolveServing(parsed({ name: 'bread', quantity: 4, unit: 'pieces' }), bread),
    ).toMatchObject({
      status: 'unresolved',
      clarification: 'This bread has more than one slice size. Choose the intended slice.',
    })
  })
})
