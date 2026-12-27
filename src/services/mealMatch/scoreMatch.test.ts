import { describe, expect, it } from 'vitest'
import type { FoodSearchResult } from '../../types/foodSearch.ts'
import type { ParsedMealFood } from '../../types/mealMatch.ts'
import {
  classifyMatch,
  rankCandidates,
  rankSearchResults,
  scoreCandidate,
  searchQueriesFor,
} from './scoreMatch.ts'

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

const rawEgg = food({ id: '1', name: 'Egg, whole, raw, fresh' })
const boiledEgg = food({ id: '2', name: 'Egg, whole, cooked, hard-boiled' })
const eggPowder = food({ id: '3', name: 'Egg, whole, dried, powder' })
const banana = food({ id: '4', name: 'Banana, raw' })
const bakedBanana = food({ id: '14', name: 'Banana, baked' })
const bananaBread = food({ id: '5', name: 'Banana bread, homemade' })
const eggWhite = food({ id: '15', name: 'Eggs, Grade A, Large, egg white' })
const chickenSauce = food({
  id: '16',
  name: 'Chicken breast, grilled with sauce, skin eaten',
})
const chickenPlain = food({
  id: '17',
  name: 'Chicken breast, grilled without sauce, skin not eaten',
})
const glutinousRice = food({ id: '18', name: 'Rice, white, cooked, glutinous' })
const ingredientRice = food({ id: '20', name: 'Rice, white, cooked, as ingredient' })
const plainRice = food({ id: '19', name: 'Rice, white, cooked, no added fat' })
const genericPb = food({ id: '6', name: 'Peanut butter, smooth style, without salt' })
const jifPb = food({
  id: '7',
  name: 'Jif Creamy Peanut Butter',
  brand: 'Jif',
  sourceLabel: 'Jif',
})

describe('searchQueriesFor', () => {
  it('includes preparation and brand when present', () => {
    expect(
      searchQueriesFor(parsed({ name: 'eggs', preparation: 'boiled' })),
    ).toEqual(['boiled eggs', 'eggs', 'eggs, boiled'])
    expect(
      searchQueriesFor(parsed({ name: 'peanut butter', brand: 'Jif' })),
    ).toEqual(['Jif peanut butter', 'peanut butter', 'butter, peanut'])
    expect(searchQueriesFor(parsed({ name: 'whole milk' }))).toEqual([
      'whole milk',
      'milk, whole',
    ])
    expect(
      searchQueriesFor(parsed({ name: 'oatmeal', preparation: 'cooked' })),
    ).toEqual(['cooked oatmeal', 'oatmeal', 'oats cooked', 'oatmeal, cooked'])
    expect(
      searchQueriesFor(parsed({ name: 'spaghetti', preparation: 'cooked' })),
    ).toEqual(['cooked spaghetti', 'spaghetti', 'spaghetti, cooked', 'pasta, cooked'])
    expect(
      searchQueriesFor(parsed({ name: 'Rice with vermicelli', preparation: 'cooked' })),
    ).toEqual([
      'cooked Rice with vermicelli',
      'Rice with vermicelli',
      'Rice',
      'Rice, cooked',
      'Rice with vermicelli, cooked',
    ])
    expect(searchQueriesFor(parsed({ name: 'toast' }))).toEqual([
      'toast',
      'toasted bread',
      'bread, toasted',
      'bread',
    ])
    expect(searchQueriesFor(parsed({ name: 'bread' }))).toEqual(['bread'])
  })
})

describe('rankCandidates', () => {
  it('does not treat the first USDA result as the match', () => {
    const ranked = rankCandidates(parsed({ name: 'banana' }), [bananaBread, banana])
    expect(ranked[0]?.food.id).toBe('4')
  })

  it('prefers hard-boiled eggs over raw or powdered eggs', () => {
    const ranked = rankCandidates(parsed({ name: 'eggs', preparation: 'boiled' }), [
      rawEgg,
      eggPowder,
      boiledEgg,
    ])
    expect(ranked[0]?.food.id).toBe('2')
    expect(classifyMatch(ranked)).toBe('strong')
  })

  it('prefers generic foods unless a brand is explicit', () => {
    const genericFirst = rankCandidates(parsed({ name: 'peanut butter' }), [jifPb, genericPb])
    expect(genericFirst[0]?.food.id).toBe('6')

    const brandedFirst = rankCandidates(parsed({ name: 'peanut butter', brand: 'Jif' }), [
      genericPb,
      jifPb,
    ])
    expect(brandedFirst[0]?.food.id).toBe('7')
    expect(classifyMatch(rankCandidates(parsed({ name: 'peanut butter' }), [jifPb]))).not.toBe('strong')
    expect(classifyMatch(brandedFirst, true)).not.toBe('unmatched')
  })

  it('marks a weak name overlap as unmatched', () => {
    const ranked = rankCandidates(parsed({ name: 'quinoa' }), [banana, rawEgg])
    expect(classifyMatch(ranked)).toBe('unmatched')
  })

  it('treats a complete generic name match as strong when the lead is clear', () => {
    const ranked = rankCandidates(parsed({ name: 'banana' }), [banana, bananaBread])
    expect(classifyMatch(ranked)).toBe('strong')
  })

  it('scores an exact generic name above a branded near-match', () => {
    expect(scoreCandidate(parsed({ name: 'banana' }), banana).score).toBeGreaterThan(
      scoreCandidate(parsed({ name: 'banana' }), bananaBread).score,
    )
  })

  it('prefers raw bananas, whole boiled eggs, plain grilled chicken, and plain rice', () => {
    expect(rankCandidates(parsed({ name: 'banana' }), [bakedBanana, banana])[0]?.food.id).toBe('4')
    expect(
      rankCandidates(parsed({ name: 'egg', preparation: 'boiled' }), [eggWhite, boiledEgg])[0]?.food
        .id,
    ).toBe('2')
    expect(
      rankCandidates(parsed({ name: 'chicken breast', preparation: 'grilled' }), [
        chickenSauce,
        chickenPlain,
      ])[0]?.food.id,
    ).toBe('17')
    expect(
      rankCandidates(parsed({ name: 'white rice', preparation: 'cooked' }), [
        glutinousRice,
        ingredientRice,
        plainRice,
      ])[0]?.food.id,
    ).toBe('19')
    expect(
      classifyMatch(
        rankCandidates(parsed({ name: 'white rice', preparation: 'cooked' }), [
          glutinousRice,
          ingredientRice,
          plainRice,
        ]),
      ),
    ).toBe('strong')
  })

  it('does not treat near-duplicate generic records as competing matches', () => {
    const bananas = food({ id: '21', name: 'Bananas, raw', sourceLabel: 'USDA SR Legacy' })
    const ranked = rankCandidates(parsed({ name: 'banana' }), [banana, bananas, bananaBread])
    expect(ranked[0]?.food.id).toBe('4')
    expect(classifyMatch(ranked)).toBe('strong')
  })

  it('penalizes lookalike foods that add unmatched name tokens', () => {
    const bananaPepper = food({ id: '22', name: 'Pepper, banana, raw' })
    const roseApple = food({ id: '23', name: 'Rose-apples, raw' })
    const apple = food({ id: '24', name: 'Apple, raw' })
    const wildRice = food({ id: '25', name: 'Rice, white and wild, cooked, no added fat' })
    const pita = food({ id: '26', name: 'Bread, pita, whole wheat' })
    const wheatBread = food({ id: '27', name: 'Bread, whole wheat' })
    const orangeChicken = food({ id: '28', name: 'Orange chicken' })
    const chicken = food({ id: '29', name: 'Chicken, NFS' })

    expect(
      rankCandidates(parsed({ name: 'banana' }), [bananaPepper, banana])[0]?.food.id,
    ).toBe('4')
    expect(rankCandidates(parsed({ name: 'apple' }), [roseApple, apple])[0]?.food.id).toBe('24')
    expect(
      rankCandidates(parsed({ name: 'white rice', preparation: 'cooked' }), [wildRice, plainRice])[0]
        ?.food.id,
    ).toBe('19')
    expect(
      rankCandidates(parsed({ name: 'whole wheat bread' }), [pita, wheatBread])[0]?.food.id,
    ).toBe('27')
    expect(classifyMatch(rankCandidates(parsed({ name: 'whole wheat bread' }), [pita, wheatBread]))).toBe(
      'strong',
    )
    expect(
      rankCandidates(parsed({ name: 'chicken' }), [orangeChicken, chicken])[0]?.food.id,
    ).toBe('29')
    const cherries = food({ id: '48', name: 'Cherries, raw' })
    const tomatoes = food({ id: '49', name: 'Tomatoes, raw' })
    const cherryTomatoes = food({
      id: '50',
      name: 'CHERRY TOMATOES',
      brand: 'Fresh Farms',
      sourceLabel: 'Branded',
    })
    expect(
      rankCandidates(parsed({ name: 'Cherry tomatoes', preparation: 'raw' }), [
        cherries,
        tomatoes,
        cherryTomatoes,
      ])[0]?.food.id,
    ).toBe('50')
    const chickenSkin = food({ id: '33', name: 'Chicken skin' })
    expect(
      rankCandidates(parsed({ name: 'chicken' }), [chickenSkin, chicken])[0]?.food.id,
    ).toBe('29')
  })

  it('prefers the named food over lookalike compounds and conflicting identities', () => {
    const spaghetti = food({ id: '40', name: 'Spaghetti, cooked, enriched, without added salt' })
    const squash = food({ id: '41', name: 'Spaghetti squash, cooked' })
    const spinachPasta = food({ id: '42', name: 'Spaghetti, spinach, cooked' })
    const pasta = food({ id: '43', name: 'Pasta, cooked' })
    const riceVermicelli = food({ id: '44', name: 'Rice vermicelli, cooked' })
    const chickenNugget = food({ id: '45', name: 'Chicken nuggets, frozen, cooked' })
    const chicken = food({ id: '29', name: 'Chicken, NFS' })

    const spaghettiRanked = rankCandidates(parsed({ name: 'spaghetti', preparation: 'cooked' }), [
      squash,
      spinachPasta,
      spaghetti,
    ])
    expect(spaghettiRanked[0]?.food.id).toBe('40')
    expect(classifyMatch(spaghettiRanked)).toBe('strong')

    const squashOnly = rankCandidates(parsed({ name: 'spaghetti', preparation: 'cooked' }), [squash])
    expect(classifyMatch(squashOnly)).not.toBe('strong')
    expect(
      classifyMatch(
        rankCandidates(parsed({ name: 'spaghetti', preparation: 'cooked' }), [spinachPasta, squash]),
      ),
    ).not.toBe('strong')

    const pastaFallback = rankCandidates(parsed({ name: 'spaghetti', preparation: 'cooked' }), [
      squash,
      pasta,
    ])
    expect(pastaFallback[0]?.food.id).toBe('43')
    expect(classifyMatch(pastaFallback)).toBe('uncertain')

    const riceRanked = rankCandidates(parsed({ name: 'rice', preparation: 'cooked' }), [
      riceVermicelli,
      plainRice,
    ])
    expect(riceRanked[0]?.food.id).toBe('19')
    expect(classifyMatch(rankCandidates(parsed({ name: 'rice', preparation: 'cooked' }), [riceVermicelli]))).not.toBe(
      'strong',
    )

    expect(
      rankCandidates(parsed({ name: 'chicken' }), [chickenNugget, chicken])[0]?.food.id,
    ).toBe('29')
    const chickenRoll = food({ id: '46', name: 'Chicken, chicken roll, roasted' })
    const roastedChicken = food({ id: '47', name: 'Chicken, roasting, meat only, cooked, roasted' })
    expect(
      rankCandidates(parsed({ name: 'chicken', preparation: 'roasted' }), [
        chickenRoll,
        roastedChicken,
      ])[0]?.food.id,
    ).toBe('47')
  })

  it('keeps unspecified rice uncertain when white and brown records both fit', () => {
    const whiteRice = food({ id: '30', name: 'Rice, white, cooked, no added fat' })
    const brownRice = food({ id: '31', name: 'Rice, brown, cooked, no added fat' })
    const ranked = rankCandidates(parsed({ name: 'rice', preparation: 'cooked' }), [
      whiteRice,
      brownRice,
    ])
    expect(classifyMatch(ranked)).toBe('uncertain')
  })

  it('ranks generic bread and toasted bread above branded lookalikes', () => {
    const brandedBread = food({
      id: '60',
      name: 'BREAD',
      brand: 'Target Stores',
      sourceLabel: 'Branded',
    })
    const whiteBread = food({ id: '61', name: 'Bread, white' })
    const wheatBread = food({ id: '62', name: 'Bread, wheat' })
    const fruitBread = food({ id: '63', name: 'Bread, fruit' })
    const rankedBread = rankCandidates(parsed({ name: 'bread' }), [
      brandedBread,
      fruitBread,
      wheatBread,
      whiteBread,
    ])
    expect(rankedBread[0]?.food.id).not.toBe('60')
    expect(classifyMatch(rankedBread)).toBe('uncertain')
    expect(rankedBread.map((item) => item.food.id)).toEqual(
      expect.arrayContaining(['61', '62']),
    )

    const melba = food({ id: '64', name: 'Melba toast' })
    const whiteToast = food({ id: '65', name: 'Bread, white, toasted' })
    const wheatToast = food({ id: '66', name: 'Bread, wheat, toasted' })
    const rankedToast = rankCandidates(parsed({ name: 'toast' }), [melba, wheatToast, whiteToast])
    expect(rankedToast[0]?.food.name).toMatch(/Bread, .*toasted/)
    expect(classifyMatch(rankedToast)).not.toBe('unmatched')
    expect(classifyMatch(rankedToast)).not.toBe('strong')
  })

  it('prefers generic eggs over branded chocolate eggs and keeps fried eggs preparation-aware', () => {
    const marsEggs = food({
      id: '70',
      name: 'EGGS',
      brand: 'Mars Chocolate North America LLC',
      sourceLabel: 'Branded',
    })
    const wholeEgg = food({ id: '71', name: 'Eggs, Grade A, Large, egg whole' })
    const rankedEggs = rankCandidates(parsed({ name: 'eggs' }), [marsEggs, wholeEgg])
    expect(rankedEggs[0]?.food.id).toBe('71')
    expect(rankSearchResults('eggs', [marsEggs, wholeEgg])[0]?.id).toBe('71')

    const friedEgg = food({ id: '72', name: 'Egg, whole, cooked, fried' })
    const rawEgg = food({ id: '1', name: 'Egg, whole, raw, fresh' })
    expect(
      rankCandidates(parsed({ name: 'eggs', preparation: 'fried' }), [rawEgg, friedEgg])[0]?.food.id,
    ).toBe('72')
  })

  it('keeps unspecified butter or spread from becoming a silent branded match', () => {
    const butter = food({ id: '80', name: 'Butter, NFS' })
    const margarine = food({ id: '81', name: 'Margarine, NFS' })
    const brandedButter = food({
      id: '82',
      name: 'BUTTER',
      brand: 'Land O Lakes',
      sourceLabel: 'Branded',
    })
    const ranked = rankCandidates(parsed({ name: 'butter' }), [brandedButter, margarine, butter])
    expect(ranked[0]?.food.id).toBe('80')
    expect(classifyMatch(rankCandidates(parsed({ name: 'spread' }), [butter, margarine]))).not.toBe(
      'strong',
    )
  })

  it('prefers generic grilled chicken over a branded grilled chicken product', () => {
    const branded = food({
      id: '90',
      name: 'GRILLED CHICKEN',
      brand: 'Ruiz Food Products Inc',
      sourceLabel: 'Ruiz Food Products Inc',
    })
    const breast = food({
      id: '91',
      name: 'Chicken breast, grilled without sauce, skin not eaten',
    })
    const ranked = rankCandidates(parsed({ name: 'chicken', preparation: 'grilled' }), [
      branded,
      breast,
    ])
    expect(ranked[0]?.food.id).toBe('91')
    expect(classifyMatch(ranked)).not.toBe('strong')
  })
})
