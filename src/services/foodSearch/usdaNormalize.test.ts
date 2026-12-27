import { describe, expect, it } from 'vitest'
import { normalizeUsdaFood, normalizeUsdaSearchResponse } from './usdaNormalize.ts'

const bananaSearch = {
  fdcId: 2709224,
  description: 'Banana, raw',
  dataType: 'Survey (FNDDS)',
  foodNutrients: [
    { nutrientId: 1003, nutrientName: 'Protein', unitName: 'G', value: 0.74 },
    { nutrientId: 1004, nutrientName: 'Total lipid (fat)', unitName: 'G', value: 0.28 },
    { nutrientId: 1005, nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 22.71 },
    { nutrientId: 1062, nutrientName: 'Energy', unitName: 'kJ', value: 406 },
    { nutrientId: 1008, nutrientName: 'Energy', unitName: 'KCAL', value: 97 },
  ],
  foodMeasures: [
    { id: 306105, disseminationText: 'Quantity not specified', gramWeight: 126, rank: 6 },
    { id: 306100, disseminationText: '1 banana', gramWeight: 126, rank: 1 },
    { id: 306102, disseminationText: '1 cup', gramWeight: 150, rank: 3 },
  ],
}

const chickenDetail = {
  fdcId: 171514,
  description: 'Chicken breast tenders, breaded, cooked, microwaved',
  dataType: 'SR Legacy',
  foodNutrients: [
    { nutrient: { id: 1008, name: 'Energy', unitName: 'kcal' }, amount: 252 },
    { nutrient: { id: 1003, name: 'Protein', unitName: 'g' }, amount: 16.35 },
    { nutrient: { id: 1004, name: 'Total lipid (fat)', unitName: 'g' }, amount: 12.89 },
    { nutrient: { id: 1005, name: 'Carbohydrate, by difference', unitName: 'g' }, amount: 17.56 },
  ],
  foodPortions: [
    { id: 1, amount: 1, modifier: 'piece', gramWeight: 15, rank: 1 },
    { id: 2, amount: 3, modifier: 'oz', gramWeight: 85, rank: 2 },
  ],
}

const cheerios = {
  fdcId: 2777025,
  description: 'Cheerios Cereal',
  dataType: 'Branded',
  brandOwner: 'General Mills, Inc.',
  brandName: 'Cheerios',
  servingSize: 28,
  servingSizeUnit: 'GRM',
  householdServingFullText: '1 bowl',
  foodNutrients: [
    { nutrientId: 1008, nutrientName: 'Energy', unitName: 'KCAL', value: 357 },
    { nutrientId: 1003, nutrientName: 'Protein', unitName: 'G', value: 14.3 },
    { nutrientId: 1004, nutrientName: 'Total lipid (fat)', unitName: 'G', value: 7.14 },
    { nutrientId: 1005, nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 75 },
  ],
}

describe('normalizeUsdaFood', () => {
  it('keeps FNDDS nutrients per 100 g and ranked household servings', () => {
    const food = normalizeUsdaFood(bananaSearch)
    expect(food).toMatchObject({
      id: '2709224',
      name: 'Banana, raw',
      sourceLabel: 'USDA Survey',
      nutrition: { calories: 97, proteinGrams: 0.74, carbGrams: 22.71, fatGrams: 0.28 },
      defaultServingId: 'p:306100',
    })
    expect(food?.servings.map((serving) => serving.label)).toEqual([
      '1 banana',
      '1 cup',
      '100 g',
    ])
    expect(food?.servings.find((serving) => serving.label === '1 banana')?.gramWeight).toBe(126)
  })

  it('reads nested detail nutrients and portion modifiers', () => {
    const food = normalizeUsdaFood(chickenDetail)
    expect(food?.nutrition.calories).toBe(252)
    expect(food?.servings.map((serving) => serving.label)).toEqual(['1 piece', '3 oz', '100 g'])
  })

  it('keeps USDA portions whose measure unit is undetermined but gram weight is known', () => {
    const food = normalizeUsdaFood({
      ...chickenDetail,
      fdcId: 173423,
      description: 'Egg, whole, cooked, fried',
      foodPortions: [
        {
          id: 92497,
          amount: 1,
          gramWeight: 46,
          modifier: 'large',
          measureUnit: { id: 9999, name: 'undetermined' },
        },
      ],
    })
    expect(food?.servings.map((serving) => serving.label)).toEqual(['1 large', '100 g'])
    expect(food?.servings[0]?.gramWeight).toBe(46)
  })

  it('uses the branded labeled serving as the default when grams are known', () => {
    const food = normalizeUsdaFood(cheerios)
    expect(food).toMatchObject({
      brand: 'General Mills, Inc.',
      sourceLabel: 'General Mills, Inc.',
      defaultServingId: 'label',
    })
    expect(food?.servings[0]).toEqual({ id: 'label', label: '1 bowl', gramWeight: 28 })
  })

  it('ignores kJ-only energy and does not invent calories', () => {
    expect(
      normalizeUsdaFood({
        ...bananaSearch,
        foodNutrients: bananaSearch.foodNutrients.filter((n) => n.nutrientId !== 1008),
      }),
    ).toBeNull()
  })

  it('drops foods missing a macro instead of filling in zero', () => {
    expect(
      normalizeUsdaFood({
        ...bananaSearch,
        foodNutrients: bananaSearch.foodNutrients.filter((n) => n.nutrientId !== 1003),
      }),
    ).toBeNull()
  })

  it('rejects malformed ids and non-objects', () => {
    expect(normalizeUsdaFood(null)).toBeNull()
    expect(normalizeUsdaFood({ description: 'Banana' })).toBeNull()
    expect(normalizeUsdaFood({ fdcId: 'nope', description: 'Banana' })).toBeNull()
  })
})

describe('normalizeUsdaSearchResponse', () => {
  it('skips incomplete or duplicate rows and keeps valid foods', () => {
    const results = normalizeUsdaSearchResponse({
      foods: [
        bananaSearch,
        bananaSearch,
        { fdcId: 1, description: 'Mystery', foodNutrients: [] },
        null,
        cheerios,
      ],
    })
    expect(results?.map((food) => food.id)).toEqual(['2709224', '2777025'])
  })

  it('keeps a valid empty foods array as an empty result', () => {
    expect(normalizeUsdaSearchResponse({ foods: [] })).toEqual([])
  })

  it('returns null for a missing or malformed foods array', () => {
    expect(normalizeUsdaSearchResponse({})).toBeNull()
    expect(normalizeUsdaSearchResponse({ foods: 'nope' })).toBeNull()
    expect(normalizeUsdaSearchResponse(null)).toBeNull()
  })
})
