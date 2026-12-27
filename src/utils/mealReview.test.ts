import { describe, expect, it } from 'vitest'
import type { FoodSearchResult } from '../types/foodSearch.ts'
import type { MealFoodMatch } from '../types/mealMatch.ts'
import {
  applyMatchedFood,
  canLogReviewedMeal,
  confirmAllEstimatedPortions,
  confirmEstimatedPortion,
  logBlockedReason,
  needsPortionConfirmation,
  removeReviewFood,
  reviewFoodFromMatch,
  reviewedMealToEntries,
  reviewNutrition,
  reviewTotals,
  updateReviewFood,
  updateReviewQuantity,
  updateReviewServing,
} from './mealReview.ts'
import { nutritionForServing } from './foodServing.ts'

const egg: FoodSearchResult = {
  id: '2',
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

const banana: FoodSearchResult = {
  id: '4',
  name: 'Banana, raw',
  sourceLabel: 'USDA Survey',
  nutrition: { calories: 97, proteinGrams: 0.74, carbGrams: 22.71, fatGrams: 0.28 },
  basis: { id: 'g:100', label: '100 g', gramWeight: 100 },
  servings: [
    { id: 'p:banana', label: '1 banana', gramWeight: 126 },
    { id: 'g:100', label: '100 g', gramWeight: 100 },
  ],
  defaultServingId: 'p:banana',
}

function match(partial: Partial<MealFoodMatch> & Pick<MealFoodMatch, 'parsed'>): MealFoodMatch {
  return {
    matchStatus: 'strong',
    suggestedFood: egg,
    alternatives: [banana],
    servingStatus: 'resolved',
    resolvedQuantity: 3,
    resolvedServing: egg.servings[0]!,
    nutrition: nutritionForServing(egg, egg.servings[0]!, 3),
    clarification: null,
    error: null,
    ...partial,
  }
}

const boiledEggs = match({
  parsed: {
    name: 'eggs',
    quantity: 3,
    unit: null,
    quantitySpecified: true,
    preparation: 'boiled',
    brand: null,
    needsClarification: false,
    clarification: null,
  },
})

describe('meal review', () => {
  it('starts strong resolved foods as confirmed and scales quantity changes', () => {
    const item = reviewFoodFromMatch(boiledEggs, 'egg-1')
    expect(item.confirmed).toBe(true)
    expect(reviewNutrition(item)?.calories).toBe(233)

    const updated = updateReviewFood([item], 'egg-1', { quantityText: '2' })[0]!
    expect(reviewNutrition(updated)).toEqual(nutritionForServing(egg, egg.servings[0]!, 2))
  })

  it('requires confirmation for uncertain matches and blocks incomplete logging', () => {
    const uncertain = reviewFoodFromMatch(
      match({
        matchStatus: 'uncertain',
        parsed: boiledEggs.parsed,
      }),
      'egg-1',
    )
    expect(uncertain.confirmed).toBe(false)
    expect(canLogReviewedMeal([uncertain])).toBe(false)

    const confirmed = updateReviewFood([uncertain], 'egg-1', { confirmed: true })
    expect(canLogReviewedMeal(confirmed)).toBe(true)
    expect(logBlockedReason([uncertain])).toMatch(/Confirm suggested foods/)
    expect(logBlockedReason([])).toMatch(/at least one food/)
  })

  it('keeps unresolved portions out of complete totals and diary entries', () => {
    const pasta = reviewFoodFromMatch(
      match({
        parsed: {
          name: 'pasta',
          quantity: null,
          unit: 'bowl',
          quantitySpecified: false,
          preparation: null,
          brand: null,
          needsClarification: true,
          clarification: 'How large was the bowl of pasta?',
        },
        suggestedFood: banana,
        servingStatus: 'unresolved',
        resolvedQuantity: null,
        resolvedServing: null,
        nutrition: null,
        clarification: 'How large was the bowl of pasta?',
      }),
      'pasta-1',
    )
    const eggs = reviewFoodFromMatch(boiledEggs, 'egg-1')
    const totals = reviewTotals([eggs, pasta])
    expect(totals.complete).toBe(false)
    expect(totals.nutrition?.calories).toBe(reviewNutrition(eggs)?.calories)
    expect(canLogReviewedMeal([eggs, pasta])).toBe(false)
    expect(reviewedMealToEntries([eggs, pasta], 'lunch', '2026-10-03').ok).toBe(false)
  })

  it('revalidates servings when the USDA match changes', () => {
    const item = reviewFoodFromMatch(boiledEggs, 'egg-1')
    const switched = applyMatchedFood(item, banana, true)
    expect(switched.food?.id).toBe('4')
    expect(switched.servingId).not.toBe('p:egg')
    expect(switched.servingId).toBeNull()
    expect(reviewNutrition(switched)).toBeNull()
  })

  it('updates totals after removal and writes multiple diary entries for the selected date', () => {
    const eggs = reviewFoodFromMatch(boiledEggs, 'egg-1')
    const fruit = reviewFoodFromMatch(
      match({
        parsed: {
          name: 'banana',
          quantity: 1,
          unit: null,
          quantitySpecified: true,
          preparation: null,
          brand: null,
          needsClarification: false,
          clarification: null,
        },
        suggestedFood: banana,
        resolvedQuantity: 1,
        resolvedServing: banana.servings[0]!,
        nutrition: nutritionForServing(banana, banana.servings[0]!, 1),
        alternatives: [],
      }),
      'banana-1',
    )

    const remaining = removeReviewFood([eggs, fruit], 'egg-1')
    expect(reviewTotals(remaining).nutrition).toEqual(reviewNutrition(fruit))

    const logged = reviewedMealToEntries([eggs, fruit], 'snack', '2026-10-02')
    expect(logged.ok).toBe(true)
    if (!logged.ok) return
    expect(logged.entries).toHaveLength(2)
    expect(logged.entries.every((entry) => entry.date === '2026-10-02' && entry.mealType === 'snack')).toBe(
      true,
    )
    expect(logged.entries[0]?.calories).toBe(233)
    expect(logged.entries[1]?.calories).toBe(122)
  })

  it('requires explicit confirmation of photo-estimated portions before logging', () => {
    const photoBanana = reviewFoodFromMatch(
      match({
        parsed: {
          name: 'banana',
          quantity: 1,
          unit: null,
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: null,
          brand: null,
          needsClarification: false,
          clarification: null,
        },
        suggestedFood: banana,
        resolvedQuantity: 1,
        resolvedServing: banana.servings[0]!,
        nutrition: nutritionForServing(banana, banana.servings[0]!, 1),
        alternatives: [],
      }),
      'banana-1',
    )

    expect(photoBanana.parsed.quantitySpecified).toBe(false)
    expect(photoBanana.portionEstimated).toBe(true)
    expect(photoBanana.portionConfirmed).toBe(false)
    expect(needsPortionConfirmation(photoBanana)).toBe(true)
    expect(canLogReviewedMeal([photoBanana])).toBe(false)
    expect(logBlockedReason([photoBanana])).toMatch(/estimated portions/)

    const confirmed = confirmEstimatedPortion(photoBanana)
    expect(canLogReviewedMeal([confirmed])).toBe(true)

    const edited = updateReviewQuantity(photoBanana, '2')
    expect(edited.portionConfirmed).toBe(true)
    expect(reviewNutrition(edited)).toEqual(nutritionForServing(banana, banana.servings[0]!, 2))

    const invalidEdit = updateReviewQuantity(photoBanana, '')
    expect(invalidEdit.portionConfirmed).toBe(false)
    expect(canLogReviewedMeal([invalidEdit])).toBe(false)

    const confirmedThenCleared = updateReviewQuantity(confirmEstimatedPortion(photoBanana), '0')
    expect(confirmedThenCleared.portionConfirmed).toBe(false)

    const servingChanged = updateReviewServing(confirmEstimatedPortion(photoBanana), 'g:100')
    expect(servingChanged.portionConfirmed).toBe(false)
    expect(canLogReviewedMeal([servingChanged])).toBe(false)

    const rematched = applyMatchedFood(confirmEstimatedPortion(photoBanana), egg, true)
    expect(rematched.portionConfirmed).toBe(false)

    expect(canLogReviewedMeal(confirmAllEstimatedPortions([photoBanana]))).toBe(true)
    expect(reviewedMealToEntries([confirmed], 'breakfast', '2026-10-04').ok).toBe(true)

    const unresolvedPhoto = reviewFoodFromMatch(
      match({
        parsed: {
          name: 'chicken',
          quantity: 1,
          unit: 'piece',
          quantitySpecified: false,
          quantityEstimated: true,
          preparation: 'roasted',
          brand: null,
          needsClarification: false,
          clarification: null,
        },
        suggestedFood: banana,
        resolvedQuantity: null,
        resolvedServing: null,
        nutrition: null,
        alternatives: [],
        clarification: 'No reliable piece serving is available for this food.',
      }),
      'chicken-1',
    )
    expect(needsPortionConfirmation(unresolvedPhoto)).toBe(false)
    expect(confirmEstimatedPortion(unresolvedPhoto).portionConfirmed).toBe(false)
    expect(canLogReviewedMeal([unresolvedPhoto])).toBe(false)
  })

  it('keeps text-specified portions confirmed without photo estimate checks', () => {
    const item = reviewFoodFromMatch(boiledEggs, 'egg-1')
    expect(item.portionEstimated).toBe(false)
    expect(item.portionConfirmed).toBe(true)
    expect(canLogReviewedMeal([item])).toBe(true)
  })

  it('formats converted serving quantities without floating-point artifacts', () => {
    const chicken = reviewFoodFromMatch(
      match({
        parsed: {
          name: 'chicken',
          quantity: 4,
          unit: 'oz',
          quantitySpecified: true,
          preparation: 'grilled',
          brand: null,
          needsClarification: false,
          clarification: null,
        },
        suggestedFood: banana,
        resolvedQuantity: 1.1339809250000001,
        resolvedServing: banana.servings[1]!,
        nutrition: nutritionForServing(banana, banana.servings[1]!, 1.13),
        alternatives: [],
      }),
      'chicken-1',
    )
    expect(chicken.quantityText).toBe('1.13')
    expect(chicken.quantityText).not.toMatch(/000000/)
  })
})
