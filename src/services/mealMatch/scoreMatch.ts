import type { FoodSearchResult } from '../../types/foodSearch.ts'
import type { MatchStatus, ParsedMealFood } from '../../types/mealMatch.ts'
import { normalizeText, tokenize, uniqueTokens } from './text.ts'

const GENERIC_SOURCES = new Set(['USDA Foundation', 'USDA SR Legacy', 'USDA Survey'])

const DISH_WORDS = [
  'bread',
  'muffin',
  'cake',
  'cookie',
  'noodle',
  'soup',
  'candy',
  'juice',
  'chip',
  'pizza',
  'sandwich',
  'salad',
  'cereal',
  'powder',
  'dried',
  'dehydrated',
  'pudding',
  'nectar',
  'nugget',
  'roll',
]

const STYLE_WORDS = [
  'baked',
  'fried',
  'breaded',
  'sauce',
  'glutinous',
  'instant',
  'candied',
  'syrup',
  'oil',
]

const PREP_ALIASES: Record<string, readonly string[]> = {
  boiled: ['boiled', 'hard boiled', 'hardboiled', 'cooked'],
  'hard boiled': ['boiled', 'hard boiled', 'hardboiled', 'cooked'],
  grilled: ['grilled', 'broiled'],
  fried: ['fried'],
  baked: ['baked'],
  roasted: ['roasted'],
  cooked: ['cooked', 'boiled', 'grilled', 'baked', 'roasted'],
  raw: ['raw'],
  scrambled: ['scrambled'],
  toasted: ['toasted', 'toast'],
  toast: ['toast', 'toasted'],
}

const VARIETY_TOKENS = new Set([
  'white',
  'wheat',
  'rye',
  'oat',
  'oatmeal',
  'multigrain',
  'grain',
  'sourdough',
  'italian',
  'french',
  'potato',
  'whole',
  'large',
  'grade',
  'salted',
  'unsalted',
  'stick',
  'tub',
  'light',
])

const RAW_QUERY_SKIP = new Set(['bread', 'toast', 'rice', 'pasta', 'chicken', 'butter'])

const CHICKEN_CUTS = new Set(['breast', 'thigh', 'wing', 'drumstick', 'fillet', 'tender', 'leg'])
const CHICKEN_DETAILS = new Set(['without', 'skin', 'eaten', 'not', 'meat'])

const PREP_CONFLICTS: Record<string, readonly string[]> = {
  boiled: ['raw', 'powder', 'dried', 'dehydrated', 'fried'],
  'hard boiled': ['raw', 'powder', 'dried', 'dehydrated', 'fried'],
  grilled: ['raw', 'breaded', 'fried', 'powder'],
  fried: ['raw', 'boiled'],
  cooked: ['raw', 'uncooked', 'dry'],
  raw: ['cooked', 'boiled', 'fried', 'grilled'],
}

const PASTA_SHAPES = new Set([
  'spaghetti',
  'pasta',
  'noodle',
  'macaroni',
  'penne',
  'linguine',
  'fettuccine',
  'rotini',
  'fusilli',
  'rigatoni',
])

const ALLOWED_NAME_TOKENS = new Set([
  'raw',
  'cooked',
  'nfs',
  'whole',
  'fresh',
  'plain',
  'prepared',
  'unenriched',
  'enriched',
  'salt',
  'without',
  'no',
  'added',
  'fat',
  'boiled',
  'poached',
  'hard',
  'grilled',
  'broiled',
  'baked',
  'roasted',
  'fried',
  'scrambled',
  'skinless',
  'boneless',
  'meat',
  'only',
  'broiler',
  'fryer',
  'commercially',
  'regular',
  'sauce',
])

export interface RankedCandidate {
  food: FoodSearchResult
  score: number
  nameOverlap: number
  nameTokenCount: number
  preparationConflict: boolean
  identityConflict: boolean
}

function usdaCommaQuery(name: string): string | null {
  const tokens = name.trim().split(/\s+/).filter(Boolean)
  if (tokens.length < 2) return null
  const last = tokens[tokens.length - 1]
  const rest = tokens.slice(0, -1).join(' ')
  if (!last || !rest) return null
  return `${last}, ${rest}`.slice(0, 80)
}

export function searchQueriesFor(food: ParsedMealFood): string[] {
  const primary = [food.brand, food.preparation, food.name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  const fallback = food.name.trim().slice(0, 80)
  const withParts = food.name.split(/\s+with\s+/i)
  const primaryFood = withParts.length > 1 ? withParts[0]?.trim() ?? '' : ''
  const commaQuery = /\swith\s/i.test(food.name) ? null : usdaCommaQuery(food.name)
  const oatmealQuery =
    normalizeText(food.name) === 'oatmeal' &&
    food.preparation &&
    normalizeText(food.preparation).includes('cook')
      ? 'oats cooked'
      : null
  const nameTokensForQuery = tokenize(food.name)
  const singleNoun = nameTokensForQuery.length === 1 ? nameTokensForQuery[0] : undefined
  const cookedPreparation =
    (food.preparation && normalizeText(food.preparation).includes('cook')) ||
    (!food.preparation &&
      (singleNoun === 'rice' || (singleNoun !== undefined && PASTA_SHAPES.has(singleNoun))))
  const cookedNounQuery = singleNoun && cookedPreparation ? `${singleNoun}, cooked` : null
  const rawNounQuery =
    singleNoun && !food.preparation && !RAW_QUERY_SKIP.has(singleNoun) ? `${singleNoun}, raw` : null
  const pastaQuery =
    singleNoun && PASTA_SHAPES.has(singleNoun) && cookedPreparation ? 'pasta, cooked' : null
  const primaryFoodQuery = primaryFood.length >= 2 ? primaryFood.slice(0, 80) : null
  const cookedPrimaryQuery =
    primaryFoodQuery &&
    (food.preparation && normalizeText(food.preparation).includes('cook')
      ? `${primaryFoodQuery}, cooked`.slice(0, 80)
      : null)
  const preparedCommaQuery =
    food.preparation && food.name.trim()
      ? `${food.name.trim()}, ${food.preparation.trim()}`.slice(0, 80)
      : null
  const wantsToast =
    nameTokensForQuery.includes('toast') ||
    Boolean(food.preparation && tokenize(food.preparation).includes('toast'))
  const toastQuery = wantsToast ? 'toasted bread' : null
  const toastCommaQuery = wantsToast ? 'bread, toasted' : null
  const breadQuery = singleNoun === 'bread' || wantsToast ? 'bread' : null
  return [
    ...new Set(
      [
        primary,
        fallback,
        commaQuery,
        oatmealQuery,
        cookedNounQuery,
        rawNounQuery,
        pastaQuery,
        primaryFoodQuery,
        cookedPrimaryQuery,
        preparedCommaQuery,
        toastQuery,
        toastCommaQuery,
        breadQuery,
      ].filter((query): query is string => Boolean(query && query.length >= 2)),
    ),
  ]
}

function candidateText(food: FoodSearchResult): string {
  return normalizeText([food.name, food.brand ?? '', food.sourceLabel].join(' '))
}

function isGeneric(food: FoodSearchResult): boolean {
  return GENERIC_SOURCES.has(food.sourceLabel) && !food.brand
}

function preparationNeedles(preparation: string): readonly string[] {
  const key = normalizeText(preparation)
  return PREP_ALIASES[key] ?? [key]
}

function hasPreparationConflict(preparation: string | null, text: string): boolean {
  if (!preparation) return false
  const conflicts = PREP_CONFLICTS[normalizeText(preparation)] ?? []
  return conflicts.some((conflict) => text.includes(conflict))
}

function extraDishPenalty(
  queryTokens: readonly string[],
  text: string,
  wantsToast: boolean,
): number {
  let penalty = 0
  for (const word of DISH_WORDS) {
    if (word === 'bread' && wantsToast) continue
    if (text.includes(word) && !queryTokens.includes(word)) penalty += 6
  }
  return penalty
}

function styleScore(
  food: ParsedMealFood,
  queryTokens: readonly string[],
  text: string,
): number {
  let score = 0
  for (const word of STYLE_WORDS) {
    if (word === 'sauce' && (text.includes('without sauce') || text.includes('no sauce'))) continue
    if (text.includes(word) && !queryTokens.includes(word)) score -= 4
  }
  if (!food.preparation && /\braw\b/.test(text)) score += 2
  return score
}

function eggPartScore(food: ParsedMealFood, text: string): number {
  const nameTokens = tokenize(food.name)
  if (!nameTokens.includes('egg')) return 0
  if (/\b(white|yolk|substitute)\b/.test(text) && !/\bwhole\b/.test(text)) return -6
  if (/\bwhole\b/.test(text)) return 2
  return 0
}

function riceStyleScore(food: ParsedMealFood, text: string): number {
  const query = normalizeText([food.name, food.preparation ?? ''].join(' '))
  if (!query.includes('rice')) return 0
  let score = 0
  if (text.includes('no added fat')) score += 3
  if (text.includes('as ingredient')) score -= 3
  if (text.includes('made with')) score -= 2
  return score
}

function candidateHeads(candidates: readonly FoodSearchResult[]): Set<string> {
  return new Set(
    candidates
      .map((candidate) => tokenize(candidate.name)[0])
      .filter((token): token is string => Boolean(token)),
  )
}

function compoundIdentityPenalty(
  food: ParsedMealFood,
  candidate: FoodSearchResult,
  heads: ReadonlySet<string>,
): number {
  const queryTokens = new Set(
    uniqueTokens([food.name, food.preparation ?? '', food.brand ?? ''].filter(Boolean)),
  )
  const tokens = tokenize(candidate.name)
  const head = tokens[0]
  let penalty = 0
  for (const token of tokens.slice(1)) {
    if (queryTokens.has(token) || ALLOWED_NAME_TOKENS.has(token)) continue
    if (heads.has(token) && token !== head) penalty += 8
  }
  return penalty
}

function unpunctuatedCompoundPenalty(food: ParsedMealFood, candidate: FoodSearchResult): number {
  const nameTokens = tokenize(food.name)
  if (nameTokens.length !== 1) return 0
  const query = nameTokens[0]
  if (!query) return 0

  const tokens = tokenize(candidate.name)
  if (tokens[0] !== query) return 0

  const trimmed = candidate.name.trim()
  const firstWord = trimmed.split(/[\s,]+/)[0] ?? ''
  const afterFirst = trimmed.slice(firstWord.length).trimStart()
  if (afterFirst.startsWith(',')) return 0

  const second = tokens[1]
  if (!second || ALLOWED_NAME_TOKENS.has(second) || nameTokens.includes(second)) return 0
  return 8
}

function pastaAliasOverlap(food: ParsedMealFood, candidate: FoodSearchResult): number {
  const nameTokens = tokenize(food.name)
  if (nameTokens.length === 0 || !nameTokens.every((token) => PASTA_SHAPES.has(token))) return 0
  const head = tokenize(candidate.name)[0]
  if (head === 'pasta' || head === 'noodle') return 1
  return 0
}

function wantsToast(food: ParsedMealFood): boolean {
  return (
    tokenize(food.name).includes('toast') ||
    Boolean(food.preparation && tokenize(food.preparation).includes('toast'))
  )
}

function toastAliasOverlap(food: ParsedMealFood, candidate: FoodSearchResult): number {
  if (!wantsToast(food)) return 0
  const tokens = tokenize(candidate.name)
  if (tokens.includes('toast')) return 1
  if (tokens.includes('bread') && tokens.includes('toast')) return 1
  return 0
}

function allowedNameTokens(food: ParsedMealFood): Set<string> {
  const allowed = new Set(ALLOWED_NAME_TOKENS)
  const nameTokens = tokenize(food.name)
  if (nameTokens.includes('chicken') && nameTokens.includes('breast')) {
    allowed.add('skin')
    allowed.add('not')
    allowed.add('eaten')
  }
  return allowed
}

function hasUnmatchedNameTokens(food: ParsedMealFood, candidate: FoodSearchResult): boolean {
  const queryTokens = new Set(
    uniqueTokens([food.name, food.preparation ?? '', food.brand ?? ''].filter(Boolean)),
  )
  const allowed = allowedNameTokens(food)
  return tokenize(candidate.name).some((token) => !queryTokens.has(token) && !allowed.has(token))
}

function extraNameTokenPenalty(food: ParsedMealFood, candidate: FoodSearchResult): number {
  const queryTokens = new Set(
    uniqueTokens([food.name, food.preparation ?? '', food.brand ?? ''].filter(Boolean)),
  )
  const allowed = allowedNameTokens(food)
  let penalty = 0
  const candidateTokens = tokenize(candidate.name)
  const head = candidateTokens[0]
  if (head && !queryTokens.has(head)) penalty += 4
  for (const token of candidateTokens) {
    if (queryTokens.has(token)) break
    if (!allowed.has(token)) penalty += 4
  }
  for (const token of candidateTokens) {
    if (queryTokens.has(token) || allowed.has(token)) continue
    if (queryTokens.has('chicken') && (CHICKEN_CUTS.has(token) || CHICKEN_DETAILS.has(token))) {
      penalty += CHICKEN_CUTS.has(token) ? 1 : 0
      continue
    }
    penalty += VARIETY_TOKENS.has(token) ? 1 : 3
  }
  return penalty
}

function coreFoodKey(name: string): string {
  return tokenize(name)
    .filter((token) => !ALLOWED_NAME_TOKENS.has(token))
    .sort()
    .join(' ')
}

function chickenStyleScore(food: ParsedMealFood, text: string): number {
  const query = normalizeText([food.name, food.preparation ?? ''].join(' '))
  if (!query.includes('chicken')) return 0
  let score = 0
  if (text.includes('without sauce') && !query.includes('sauce')) score += 2
  if (text.includes('skin not eaten') && !query.includes('skin')) score += 2
  if (text.includes('with sauce') && !query.includes('sauce')) score -= 3
  if (text.includes('skin eaten') && !text.includes('skin not eaten') && !query.includes('skin')) {
    score -= 3
  }
  return score
}

export function scoreCandidate(
  food: ParsedMealFood,
  candidate: FoodSearchResult,
  heads: ReadonlySet<string> = new Set(),
): RankedCandidate {
  const queryTokens = uniqueTokens(
    [food.name, food.preparation ?? '', food.brand ?? ''].filter(Boolean),
  )
  const nameTokens = tokenize(food.name)
  const text = candidateText(candidate)
  const candidateTokens = new Set(tokenize(text))

  const nameOverlap = nameTokens.filter((token) => candidateTokens.has(token)).length
  const aliasOverlap = Math.max(pastaAliasOverlap(food, candidate), toastAliasOverlap(food, candidate))
  let score = Math.max(nameOverlap, aliasOverlap) * 3
  if (nameTokens.length > nameOverlap && aliasOverlap === 0) {
    score -= (nameTokens.length - nameOverlap) * 6
  }

  if (food.preparation) {
    const needles = preparationNeedles(food.preparation)
    if (needles.some((needle) => text.includes(needle))) score += 4
  }

  const preparationConflict = hasPreparationConflict(food.preparation, text)
  if (preparationConflict) score -= 5

  if (food.brand) {
    const brand = normalizeText(food.brand)
    if (text.includes(brand)) score += 5
    else if (candidate.brand) score -= 3
  } else if (isGeneric(candidate)) {
    score += 2
  } else if (candidate.brand || candidate.sourceLabel === 'Branded') {
    score -= 2
    if (nameTokens.length === 1) score -= 3
  }

  score -= extraDishPenalty(queryTokens, text, wantsToast(food))
  score += styleScore(food, queryTokens, text)
  score += eggPartScore(food, text)
  score += chickenStyleScore(food, text)
  score += riceStyleScore(food, text)
  if (toastAliasOverlap(food, candidate) > 0 && tokenize(candidate.name).includes('bread')) {
    score += 4
    score -= extraNameTokenPenalty(food, candidate) * 0.2
  } else if (!(aliasOverlap > 0 && nameOverlap < nameTokens.length)) {
    score -= extraNameTokenPenalty(food, candidate)
  }
  const identityPenalty =
    compoundIdentityPenalty(food, candidate, heads) + unpunctuatedCompoundPenalty(food, candidate)
  score -= identityPenalty

  return {
    food: candidate,
    score,
    nameOverlap,
    nameTokenCount: nameTokens.length,
    preparationConflict,
    identityConflict:
      identityPenalty > 0 ||
      (aliasOverlap > 0 && nameOverlap < nameTokens.length) ||
      hasUnmatchedNameTokens(food, candidate),
  }
}

export function rankCandidates(
  food: ParsedMealFood,
  candidates: readonly FoodSearchResult[],
): RankedCandidate[] {
  const heads = candidateHeads(candidates)
  return candidates
    .map((candidate, index) => ({ ranked: scoreCandidate(food, candidate, heads), index }))
    .filter(
      (item) =>
        item.ranked.nameOverlap > 0 ||
        pastaAliasOverlap(food, item.ranked.food) > 0 ||
        toastAliasOverlap(food, item.ranked.food) > 0,
    )
    .sort(
      (a, b) =>
        b.ranked.score - a.ranked.score ||
        tokenize(a.ranked.food.name).length - tokenize(b.ranked.food.name).length ||
        a.index - b.index,
    )
    .map((item) => item.ranked)
}

export function classifyMatch(
  ranked: readonly RankedCandidate[],
  brandedQuery = false,
): MatchStatus {
  const best = ranked[0]
  if (!best || best.score < 3) return 'unmatched'

  const second = ranked.find(
    (candidate, index) => index > 0 && coreFoodKey(candidate.food.name) !== coreFoodKey(best.food.name),
  )
  const clearLead = !second || best.score - second.score >= 2
  const coversName = best.nameTokenCount > 0 && best.nameOverlap === best.nameTokenCount
  const brandedCandidate = Boolean(best.food.brand) || best.food.sourceLabel === 'Branded'
  if (
    coversName &&
    best.score >= 5 &&
    clearLead &&
    !best.preparationConflict &&
    !best.identityConflict &&
    (brandedQuery || !brandedCandidate)
  ) {
    return 'strong'
  }
  return 'uncertain'
}

export function rankSearchResults(
  query: string,
  candidates: readonly FoodSearchResult[],
): FoodSearchResult[] {
  const parsed: ParsedMealFood = {
    name: query,
    quantity: 1,
    unit: null,
    quantitySpecified: true,
    preparation: null,
    brand: null,
    needsClarification: false,
    clarification: null,
  }
  const ranked = rankCandidates(parsed, candidates)
  const preferred = [...ranked].sort((a, b) => {
    const aGeneric = GENERIC_SOURCES.has(a.food.sourceLabel) && !a.food.brand ? 1 : 0
    const bGeneric = GENERIC_SOURCES.has(b.food.sourceLabel) && !b.food.brand ? 1 : 0
    return bGeneric - aGeneric || b.score - a.score
  })
  const seen = new Set(preferred.map((item) => item.food.id))
  return [...preferred.map((item) => item.food), ...candidates.filter((food) => !seen.has(food.id))]
}
