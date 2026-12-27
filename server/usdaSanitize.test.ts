import { describe, expect, it } from 'vitest'
import { sanitizeUsdaFood, sanitizeUsdaSearchPayload } from './usdaSanitize.ts'
import { normalizeUsdaFood, normalizeUsdaSearchResponse } from '../src/services/foodSearch/usdaNormalize.ts'

const banana = {
  fdcId: 2709224,
  description: 'Banana, raw',
  dataType: 'Survey (FNDDS)',
  foodNutrients: [
    { nutrientId: 1008, nutrientName: 'Energy', unitName: 'KCAL', value: 97, extra: 'drop-me' },
    { nutrientId: 1003, nutrientName: 'Protein', unitName: 'G', value: 0.74 },
    { nutrientId: 1004, nutrientName: 'Total lipid (fat)', unitName: 'G', value: 0.28 },
    { nutrientId: 1005, nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 22.71 },
  ],
  foodMeasures: [{ id: 1, disseminationText: '1 banana', gramWeight: 126, rank: 1 }],
  ingredients: 'should not be forwarded',
  score: 999,
}

describe('sanitizeUsdaSearchPayload', () => {
  it('keeps application fields and drops unused upstream properties', () => {
    const sanitized = sanitizeUsdaSearchPayload({ foods: [banana], totalHits: 12, api_key: 'secret' })
    expect(sanitized).toEqual({
      foods: [
        {
          fdcId: 2709224,
          description: 'Banana, raw',
          dataType: 'Survey (FNDDS)',
          foodNutrients: [
            { nutrientId: 1008, nutrientName: 'Energy', unitName: 'KCAL', value: 97 },
            { nutrientId: 1003, nutrientName: 'Protein', unitName: 'G', value: 0.74 },
            { nutrientId: 1004, nutrientName: 'Total lipid (fat)', unitName: 'G', value: 0.28 },
            { nutrientId: 1005, nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 22.71 },
          ],
          foodMeasures: [{ id: 1, disseminationText: '1 banana', gramWeight: 126, rank: 1 }],
        },
      ],
    })
    expect(JSON.stringify(sanitized)).not.toContain('secret')
    expect(JSON.stringify(sanitized)).not.toContain('should not be forwarded')
    expect(normalizeUsdaSearchResponse(sanitized)?.[0]?.nutrition.calories).toBe(97)
  })

  it('drops malformed rows and rejects payloads without a foods array', () => {
    expect(sanitizeUsdaSearchPayload({ foods: [{ description: 'No id' }, banana] })?.foods).toHaveLength(1)
    expect(sanitizeUsdaSearchPayload({ totalHits: 0 })).toBeNull()
    expect(sanitizeUsdaSearchPayload('nope')).toBeNull()
  })
})

describe('sanitizeUsdaFood', () => {
  it('preserves nested detail nutrients used for nutrition accuracy', () => {
    const sanitized = sanitizeUsdaFood({
      fdcId: 171514,
      description: 'Chicken breast tenders, breaded, cooked, microwaved',
      dataType: 'SR Legacy',
      foodNutrients: [
        { nutrient: { id: 1008, name: 'Energy', unitName: 'kcal', rank: 1 }, amount: 252 },
        { nutrient: { id: 1003, name: 'Protein', unitName: 'g' }, amount: 16.35 },
        { nutrient: { id: 1004, name: 'Total lipid (fat)', unitName: 'g' }, amount: 12.89 },
        { nutrient: { id: 1005, name: 'Carbohydrate, by difference', unitName: 'g' }, amount: 17.56 },
      ],
      foodPortions: [{ id: 1, amount: 1, modifier: 'piece', gramWeight: 15, rank: 1 }],
      publicationDate: '2019-04-01',
    })
    expect(sanitized).not.toHaveProperty('publicationDate')
    expect(normalizeUsdaFood(sanitized)?.nutrition.calories).toBe(252)
    expect(normalizeUsdaFood(sanitized)?.servings.map((serving) => serving.label)).toEqual([
      '1 piece',
      '100 g',
    ])
  })
})
