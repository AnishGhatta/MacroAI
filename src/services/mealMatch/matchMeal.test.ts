import { describe, expect, it, vi } from 'vitest'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import type { ParsedMealFood } from '../../types/mealMatch.ts'
import { FoodSearchError } from '../foodSearch/errors.ts'
import { matchParsedMeal } from './matchMeal.ts'
import { nutritionForServing } from '../../utils/foodServing.ts'

function food(partial: Partial<FoodSearchResult> & Pick<FoodSearchResult, 'id' | 'name'>): FoodSearchResult {
  return {
    sourceLabel: 'USDA Survey',
    nutrition: { calories: 100, proteinGrams: 10, carbGrams: 5, fatGrams: 2 },
    basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
    servings: [{ id: 'g:100', label: '100 g', gramWeight: 100 }],
    defaultServingId: 'g:100',
    ...partial,
  }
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

const boiledEgg = food({
  id: '2',
  name: 'Egg, whole, cooked, hard-boiled',
  sourceLabel: 'USDA SR Legacy',
  nutrition: { calories: 155, proteinGrams: 12.58, carbGrams: 1.12, fatGrams: 10.61 },
  servings: [
    { id: 'p:egg', label: '1 egg', gramWeight: 50 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:egg',
})

const banana = food({
  id: '4',
  name: 'Banana, raw',
  nutrition: { calories: 97, proteinGrams: 0.74, carbGrams: 22.71, fatGrams: 0.28 },
  servings: [
    { id: 'p:banana', label: '1 banana', gramWeight: 126 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:banana',
})

const pasta = food({
  id: '8',
  name: 'Pasta, cooked',
  nutrition: { calories: 158, proteinGrams: 5.8, carbGrams: 30.9, fatGrams: 0.93 },
  servings: [
    { id: 'p:cup', label: '1 cup', gramWeight: 140 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
})

const incomplete = food({
  id: '9',
  name: 'Mystery stew',
  servings: [{ id: 'p:bowl', label: '1 bowl', gramWeight: 0 }],
})

describe('matchParsedMeal', () => {
  it('matches multiple foods, scales nutrition, and reuses duplicate lookups', async () => {
    const searchFoods = vi.fn(async (query: string) => {
      if (query.includes('egg')) return [boiledEgg]
      if (query.includes('banana')) return [banana]
      return []
    })
    const getFoodDetails = vi.fn(async (id: string) => {
      if (id === '2') return boiledEgg
      if (id === '4') return banana
      throw new FoodSearchError('not_found', 'missing')
    })

    const result = await matchParsedMeal(
      [
        parsed({ name: 'eggs', quantity: 3, preparation: 'boiled' }),
        parsed({ name: 'banana', quantity: 1 }),
        parsed({ name: 'banana', quantity: 1 }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods).toHaveLength(3)
    expect(result.foods[0]?.suggestedFood?.id).toBe('2')
    expect(result.foods[0]?.nutrition).toEqual(
      nutritionForServing(boiledEgg, boiledEgg.servings[0]!, 3),
    )
    expect(result.foods[1]?.nutrition).toEqual(
      nutritionForServing(banana, banana.servings[0]!, 1),
    )
    expect(result.totalsComplete).toBe(true)
    expect(result.totals?.calories).toBe(
      (result.foods[0]?.nutrition?.calories ?? 0) +
        (result.foods[1]?.nutrition?.calories ?? 0) +
        (result.foods[2]?.nutrition?.calories ?? 0),
    )
    expect(searchFoods.mock.calls.filter(([query]) => String(query).includes('banana'))).toHaveLength(1)
    expect(getFoodDetails.mock.calls.filter(([id]) => id === '4')).toHaveLength(1)
  })

  it('keeps unmatched, ambiguous, and failed foods explicit without zero nutrition', async () => {
    const searchFoods = vi.fn(async (query: string) => {
      if (query.includes('pasta')) return [pasta]
      if (query.includes('stew')) return [incomplete]
      if (query.includes('banana')) throw new FoodSearchError('network', 'down')
      return []
    })
    const getFoodDetails = vi.fn(async (id: string) => {
      if (id === '8') return pasta
      if (id === '9') return incomplete
      throw new FoodSearchError('not_found', 'missing')
    })

    const result = await matchParsedMeal(
      [
        parsed({
          name: 'pasta',
          quantity: null,
          unit: 'bowl',
          quantitySpecified: false,
          needsClarification: true,
          clarification: 'How large was the bowl of pasta?',
        }),
        parsed({ name: 'quinoa', quantity: 1, unit: 'cup' }),
        parsed({ name: 'banana', quantity: 1 }),
        parsed({ name: 'stew', quantity: 1, unit: 'bowl' }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods[0]).toMatchObject({
      matchStatus: 'strong',
      servingStatus: 'unresolved',
      nutrition: null,
    })
    expect(result.foods[1]).toMatchObject({ matchStatus: 'unmatched', nutrition: null })
    expect(result.foods[2]).toMatchObject({ matchStatus: 'error', nutrition: null })
    expect(result.foods[3]?.nutrition).toBeNull()
    expect(result.totals).toBeNull()
    expect(result.totalsComplete).toBe(false)
    expect(result.needsClarification).toBe(true)
  })

  it('matches photo-estimated foods through the shared pipeline', async () => {
    const searchFoods = vi.fn(async () => [banana])
    const getFoodDetails = vi.fn(async () => banana)

    const result = await matchParsedMeal(
      [
        parsed({
          name: 'banana',
          quantity: 1,
          unit: null,
          quantitySpecified: false,
          quantityEstimated: true,
        }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods[0]?.parsed.quantitySpecified).toBe(false)
    expect(result.foods[0]?.parsed.quantityEstimated).toBe(true)
    expect(result.foods[0]?.servingStatus).toBe('resolved')
    expect(result.foods[0]?.nutrition).toEqual(nutritionForServing(banana, banana.servings[0]!, 1))
  })

  it('returns partial totals when only some foods resolve', async () => {
    const searchFoods = vi.fn(async (query: string) => (query.includes('banana') ? [banana] : []))
    const getFoodDetails = vi.fn(async () => banana)

    const result = await matchParsedMeal(
      [
        parsed({ name: 'banana', quantity: 1 }),
        parsed({
          name: 'pasta',
          quantity: null,
          quantitySpecified: false,
          needsClarification: true,
        }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods[0]?.nutrition).not.toBeNull()
    expect(result.foods[1]?.nutrition).toBeNull()
    expect(result.totalsComplete).toBe(false)
    expect(result.totals).toEqual(result.foods[0]?.nutrition)
  })

  it('falls back to generic USDA search when branded results are not a strong match', async () => {
    const brandedMilk = food({
      id: '40',
      name: 'WHOLE MILK',
      brand: 'Dean Foods Company',
      sourceLabel: 'Dean Foods Company',
    })
    const genericMilk = food({
      id: '41',
      name: 'Milk, whole',
      servings: [
        { id: 'p:cup', label: '1 cup', gramWeight: 244 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
      defaultServingId: 'p:cup',
    })
    const searchFoods = vi.fn(async (_query: string, options?: { generic?: boolean }) => {
      if (options?.generic) return [genericMilk]
      return [brandedMilk]
    })
    const getFoodDetails = vi.fn(async (id: string) => (id === '41' ? genericMilk : brandedMilk))

    const result = await matchParsedMeal(
      [parsed({ name: 'whole milk', quantity: 1, unit: 'cup' })],
      { searchFoods, getFoodDetails },
    )

    expect(searchFoods.mock.calls.some(([, options]) => options?.generic)).toBe(true)
    expect(result.foods[0]?.suggestedFood?.id).toBe('41')
    expect(result.foods[0]?.matchStatus).toBe('strong')
    expect(result.foods[0]?.resolvedServing?.id).toBe('p:cup')
  })

  it('treats invalid USDA search payloads as match errors rather than unmatched foods', async () => {
    const searchFoods = vi.fn(async () => {
      throw new FoodSearchError('invalid', "The nutrition database returned data we can't use.")
    })
    const getFoodDetails = vi.fn()

    const result = await matchParsedMeal([parsed({ name: 'banana', quantity: 1 })], {
      searchFoods,
      getFoodDetails,
    })

    expect(result.foods[0]).toMatchObject({ matchStatus: 'error', nutrition: null })
    expect(result.foods[0]?.matchStatus).not.toBe('unmatched')
    expect(getFoodDetails).not.toHaveBeenCalled()
  })

  it('does not start searches when matching is already canceled', async () => {
    const searchFoods = vi.fn()
    const getFoodDetails = vi.fn()

    await expect(
      matchParsedMeal([parsed({ name: 'banana', quantity: 1 })], { searchFoods, getFoodDetails }, {
        signal: AbortSignal.abort(),
      }),
    ).rejects.toMatchObject({ code: 'aborted' })
    expect(searchFoods).not.toHaveBeenCalled()
    expect(getFoodDetails).not.toHaveBeenCalled()
  })

  it('stops in-flight searches when matching is canceled', async () => {
    const controller = new AbortController()
    const searchFoods = vi.fn((_query: string, options?: { signal?: AbortSignal }) => {
      return new Promise<FoodSearchResult[]>((_, reject) => {
        options?.signal?.addEventListener('abort', () => {
          reject(new FoodSearchError('aborted', 'Search cancelled.'))
        })
      })
    })
    const getFoodDetails = vi.fn()
    const pending = matchParsedMeal(
      [parsed({ name: 'banana', quantity: 1 })],
      { searchFoods, getFoodDetails },
      { signal: controller.signal },
    )

    await vi.waitFor(() => expect(searchFoods).toHaveBeenCalled())
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
    expect(getFoodDetails).not.toHaveBeenCalled()
  })

  it('stops detail lookups when matching is canceled', async () => {
    const controller = new AbortController()
    const searchFoods = vi.fn(async () => [banana])
    const getFoodDetails = vi.fn((_id: string, options?: { signal?: AbortSignal }) => {
      return new Promise<FoodSearchResult>((_, reject) => {
        options?.signal?.addEventListener('abort', () => {
          reject(new FoodSearchError('aborted', 'Search cancelled.'))
        })
      })
    })
    const pending = matchParsedMeal(
      [parsed({ name: 'banana', quantity: 1 })],
      { searchFoods, getFoodDetails },
      { signal: controller.signal },
    )

    await vi.waitFor(() => expect(getFoodDetails).toHaveBeenCalled())
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
  })

  it('does not start queued food matches after cancellation', async () => {
    const controller = new AbortController()
    const searchFoods = vi.fn((_query: string, options?: { signal?: AbortSignal }) => {
      return new Promise<FoodSearchResult[]>((_, reject) => {
        options?.signal?.addEventListener('abort', () => {
          reject(new FoodSearchError('aborted', 'Search cancelled.'))
        })
      })
    })
    const getFoodDetails = vi.fn()
    const pending = matchParsedMeal(
      [
        parsed({ name: 'banana', quantity: 1 }),
        parsed({ name: 'apple', quantity: 1 }),
        parsed({ name: 'pear', quantity: 1 }),
        parsed({ name: 'plum', quantity: 1 }),
      ],
      { searchFoods, getFoodDetails },
      { signal: controller.signal },
    )

    await vi.waitFor(() => expect(searchFoods).toHaveBeenCalledTimes(3))
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
    expect(searchFoods).toHaveBeenCalledTimes(3)
    expect(getFoodDetails).not.toHaveBeenCalled()
  })

  it('matches normally after a canceled session', async () => {
    const searchFoods = vi.fn(async () => [banana])
    const getFoodDetails = vi.fn(async () => banana)

    await expect(
      matchParsedMeal([parsed({ name: 'banana', quantity: 1 })], { searchFoods, getFoodDetails }, {
        signal: AbortSignal.abort(),
      }),
    ).rejects.toMatchObject({ code: 'aborted' })

    const result = await matchParsedMeal([parsed({ name: 'banana', quantity: 1 })], {
      searchFoods,
      getFoodDetails,
    })
    expect(result.foods[0]?.suggestedFood?.id).toBe('4')
    expect(result.foods[0]?.nutrition).not.toBeNull()
  })

  it('matches eggs and bread without treating branded staples as reliable', async () => {
    const marsEggs = food({
      id: '70',
      name: 'EGGS',
      brand: 'Mars Chocolate North America LLC',
      sourceLabel: 'Branded',
    })
    const wholeEgg = food({
      id: '71',
      name: 'Egg, whole, raw',
      servings: [
        { id: 'p:egg', label: '1 egg', gramWeight: 50 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    })
    const brandedBread = food({
      id: '72',
      name: 'BREAD',
      brand: 'Target Stores',
      sourceLabel: 'Branded',
    })
    const whiteBread = food({
      id: '73',
      name: 'Bread, white',
      servings: [
        { id: 'p:small', label: '1 small slice', gramWeight: 24 },
        { id: 'p:medium', label: '1 medium slice', gramWeight: 28 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    })
    const wheatBread = food({ id: '74', name: 'Bread, wheat' })
    const searchFoods = vi.fn(async (query: string, options?: { generic?: boolean }) => {
      if (query.includes('egg')) return options?.generic ? [wholeEgg] : [marsEggs]
      if (query.includes('bread')) return options?.generic ? [whiteBread, wheatBread] : [brandedBread]
      return []
    })
    const getFoodDetails = vi.fn(async (id: string) => {
      if (id === '71') return wholeEgg
      if (id === '73') return whiteBread
      if (id === '74') return wheatBread
      return marsEggs
    })

    const result = await matchParsedMeal(
      [
        parsed({ name: 'eggs', quantity: 3, unit: 'eggs' }),
        parsed({ name: 'bread', quantity: 4, unit: 'pieces' }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods[0]?.suggestedFood?.id).toBe('71')
    expect(result.foods[0]?.servingStatus).toBe('resolved')
    expect(result.foods[1]?.matchStatus).not.toBe('unmatched')
    expect(result.foods[1]?.suggestedFood?.name).toMatch(/Bread/)
    expect(result.foods[1]?.servingStatus).toBe('unresolved')
    expect(result.foods[1]?.alternatives.length).toBeGreaterThan(0)
  })

  it('matches fried eggs and toast from photo-style parsed foods', async () => {
    const friedEgg = food({
      id: '80',
      name: 'Egg, whole, cooked, fried',
      servings: [
        { id: 'p:large', label: '1 large', gramWeight: 46 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    })
    const whiteToast = food({
      id: '81',
      name: 'Bread, white, toasted',
      servings: [
        { id: 'p:slice', label: '1 medium or regular slice', gramWeight: 25 },
        { id: 'g:100', label: '100 g', gramWeight: 100 },
      ],
    })
    const wheatToast = food({ id: '82', name: 'Bread, wheat, toasted' })
    const searchFoods = vi.fn(async (query: string) => {
      if (query.includes('egg') || query.includes('fried')) return [friedEgg]
      if (query.includes('toast') || query.includes('bread')) return [whiteToast, wheatToast]
      return []
    })
    const getFoodDetails = vi.fn(async (id: string) => (id === '80' ? friedEgg : whiteToast))

    const result = await matchParsedMeal(
      [
        parsed({
          name: 'Fried eggs',
          quantity: 2,
          unit: 'eggs',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'fried',
        }),
        parsed({
          name: 'Toast',
          quantity: 2,
          unit: 'slices',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'toasted',
        }),
      ],
      { searchFoods, getFoodDetails },
    )

    expect(result.foods[0]?.suggestedFood?.id).toBe('80')
    expect(result.foods[0]?.servingStatus).toBe('resolved')
    expect(result.foods[0]?.parsed.quantityEstimated).toBe(true)
    expect(result.foods[1]?.matchStatus).not.toBe('unmatched')
    expect(result.foods[1]?.suggestedFood?.name).toMatch(/toasted/)
  })
})
