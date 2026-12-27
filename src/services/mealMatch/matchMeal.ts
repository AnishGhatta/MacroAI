import type { FoodNutrition, FoodSearchResult } from '../../types/foodSearch.ts'
import type { MealFoodMatch, MealMatchResult, ParsedMealFood } from '../../types/mealMatch.ts'
import { nutritionForServing, roundCalories, roundMacroGrams } from '../../utils/foodServing.ts'
import { getFoodDetails, searchFoods } from '../foodSearch/client.ts'
import { FoodSearchError, searchErrorMessage } from '../foodSearch/errors.ts'
import { classifyMatch, rankCandidates, searchQueriesFor } from './scoreMatch.ts'
import { resolveServing } from './resolveServing.ts'

const LOOKUP_CONCURRENCY = 3
const MAX_ALTERNATIVES = 3

export interface MealMatchOptions {
  signal?: AbortSignal
}

export interface MealMatchDeps {
  searchFoods: typeof searchFoods
  getFoodDetails: typeof getFoodDetails
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error && error.name === 'AbortError'
}

function abortedError(): FoodSearchError {
  return new FoodSearchError('aborted', 'Search cancelled.')
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortedError()
}

interface LookupCache {
  search: Map<string, Promise<FoodSearchResult[]>>
  details: Map<string, Promise<FoodSearchResult>>
}

const defaultDeps: MealMatchDeps = { searchFoods, getFoodDetails }

function emptyMatch(
  parsed: ParsedMealFood,
  matchStatus: MealFoodMatch['matchStatus'],
  extras: Partial<MealFoodMatch> = {},
): MealFoodMatch {
  return {
    parsed,
    matchStatus,
    suggestedFood: null,
    alternatives: [],
    servingStatus: 'unavailable',
    resolvedQuantity: null,
    resolvedServing: null,
    nutrition: null,
    clarification: parsed.clarification,
    error: null,
    ...extras,
  }
}

async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0

  async function worker(): Promise<void> {
    while (next < items.length) {
      throwIfAborted(signal)
      const index = next
      next += 1
      const item = items[index]
      if (item === undefined) continue
      results[index] = await mapper(item)
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker())
  await Promise.all(workers)
  return results
}

function cachedSearch(
  cache: LookupCache,
  deps: MealMatchDeps,
  query: string,
  generic = false,
  signal?: AbortSignal,
): Promise<FoodSearchResult[]> {
  throwIfAborted(signal)
  const key = generic ? `generic:${query}` : query
  const existing = cache.search.get(key)
  if (existing) return existing
  const pending = deps.searchFoods(query, generic ? { generic: true, signal } : { signal })
  cache.search.set(key, pending)
  return pending
}

function cachedDetails(
  cache: LookupCache,
  deps: MealMatchDeps,
  id: string,
  signal?: AbortSignal,
): Promise<FoodSearchResult> {
  throwIfAborted(signal)
  const existing = cache.details.get(id)
  if (existing) return existing
  const pending = deps.getFoodDetails(id, { signal })
  cache.details.set(id, pending)
  return pending
}

function mergeFoods(groups: readonly FoodSearchResult[][]): FoodSearchResult[] {
  const seen = new Set<string>()
  const merged: FoodSearchResult[] = []
  for (const group of groups) {
    for (const food of group) {
      if (seen.has(food.id)) continue
      seen.add(food.id)
      merged.push(food)
    }
  }
  return merged
}

async function matchFood(
  parsed: ParsedMealFood,
  cache: LookupCache,
  deps: MealMatchDeps,
  signal?: AbortSignal,
): Promise<MealFoodMatch> {
  try {
    throwIfAborted(signal)
    const queries = searchQueriesFor(parsed)
    const groups: FoodSearchResult[][] = []
    const searchAndRank = async (generic: boolean) => {
      for (const query of queries) {
        groups.push(await cachedSearch(cache, deps, query, generic, signal))
        const rankedSoFar = rankCandidates(parsed, mergeFoods(groups))
        if (classifyMatch(rankedSoFar, Boolean(parsed.brand)) === 'strong') return true
      }
      return false
    }

    const foundStrong = await searchAndRank(false)
    if (!foundStrong && !parsed.brand) await searchAndRank(true)

    const ranked = rankCandidates(parsed, mergeFoods(groups))
    const matchStatus = classifyMatch(ranked, Boolean(parsed.brand))
    const best = ranked[0]
    if (!best || matchStatus === 'unmatched') {
      return emptyMatch(parsed, 'unmatched', {
        clarification: parsed.clarification ?? 'No reliable USDA match was found.',
      })
    }

    let suggested = best.food
    try {
      suggested = await cachedDetails(cache, deps, best.food.id, signal)
    } catch (error) {
      if (isAbortError(error) || (error instanceof FoodSearchError && error.code === 'aborted')) {
        throw error
      }
      if (!(error instanceof FoodSearchError) || suggested.servings.length === 0) {
        throw error
      }
    }

    const alternatives = ranked
      .slice(1, 1 + MAX_ALTERNATIVES)
      .map((candidate) => candidate.food)
    const serving = resolveServing(parsed, suggested)
    const nutrition =
      serving.status === 'resolved' && serving.serving && serving.quantity !== null
        ? nutritionForServing(suggested, serving.serving, serving.quantity)
        : null

    const servingStatus =
      nutrition !== null
        ? 'resolved'
        : serving.status === 'resolved'
          ? 'unresolved'
          : serving.status
    const clarification =
      serving.clarification ??
      parsed.clarification ??
      (matchStatus === 'uncertain' ? 'This USDA match may need confirmation.' : null)

    return {
      parsed,
      matchStatus,
      suggestedFood: suggested,
      alternatives,
      servingStatus,
      resolvedQuantity: nutrition ? serving.quantity : null,
      resolvedServing: nutrition ? serving.serving : null,
      nutrition,
      clarification: nutrition && matchStatus === 'strong' ? parsed.clarification : clarification,
      error: null,
    }
  } catch (error) {
    if (isAbortError(error) || (error instanceof FoodSearchError && error.code === 'aborted')) {
      throw error instanceof FoodSearchError ? error : abortedError()
    }
    return emptyMatch(parsed, 'error', {
      error: searchErrorMessage(error),
      clarification: parsed.clarification,
    })
  }
}

function sumNutrition(foods: readonly MealFoodMatch[]): FoodNutrition | null {
  const resolved = foods.filter((food) => food.nutrition !== null)
  if (resolved.length === 0) return null

  return resolved.reduce<FoodNutrition>(
    (totals, food) => {
      const nutrition = food.nutrition
      if (!nutrition) return totals
      return {
        calories: totals.calories + nutrition.calories,
        proteinGrams: totals.proteinGrams + nutrition.proteinGrams,
        carbGrams: totals.carbGrams + nutrition.carbGrams,
        fatGrams: totals.fatGrams + nutrition.fatGrams,
      }
    },
    { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0 },
  )
}

function roundTotals(totals: FoodNutrition): FoodNutrition {
  return {
    calories: roundCalories(totals.calories),
    proteinGrams: roundMacroGrams(totals.proteinGrams),
    carbGrams: roundMacroGrams(totals.carbGrams),
    fatGrams: roundMacroGrams(totals.fatGrams),
  }
}

export async function matchParsedMeal(
  foods: readonly ParsedMealFood[],
  deps: MealMatchDeps = defaultDeps,
  options: MealMatchOptions = {},
): Promise<MealMatchResult> {
  throwIfAborted(options.signal)
  const cache: LookupCache = { search: new Map(), details: new Map() }
  const matched = await mapPool(
    foods,
    LOOKUP_CONCURRENCY,
    (food) => matchFood(food, cache, deps, options.signal),
    options.signal,
  )
  const totals = sumNutrition(matched)
  const totalsComplete = matched.length > 0 && matched.every((food) => food.nutrition !== null)

  return {
    foods: matched,
    totals: totals ? roundTotals(totals) : null,
    totalsComplete,
    needsClarification: matched.some(
      (food) =>
        food.matchStatus !== 'strong' ||
        food.servingStatus !== 'resolved' ||
        food.parsed.needsClarification,
    ),
  }
}
