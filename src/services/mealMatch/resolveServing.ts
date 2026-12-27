import type { FoodSearchResult, FoodServing } from '../../types/foodSearch.ts'
import type { ParsedMealFood, ServingStatus } from '../../types/mealMatch.ts'
import { normalizeText, singularize, tokenize } from './text.ts'

const GRAMS_PER_OUNCE = 28.349523125
const AMBIGUOUS_UNITS = new Set([
  'bowl',
  'plate',
  'serving',
  'portion',
  'handful',
  'glass',
  'scoopful',
])

export interface ServingResolution {
  status: ServingStatus
  quantity: number | null
  serving: FoodServing | null
  clarification: string | null
}

function unresolved(message: string): ServingResolution {
  return { status: 'unresolved', quantity: null, serving: null, clarification: message }
}

function resolved(serving: FoodServing, quantity: number): ServingResolution {
  return { status: 'resolved', quantity, serving, clarification: null }
}

function gramsServing(food: FoodSearchResult): FoodServing | null {
  return food.servings.find((serving) => serving.id === food.basis.id) ?? food.basis
}

function unitKind(unit: string | null): {
  kind: 'gram' | 'kilogram' | 'ounce' | 'fluid_ounce' | 'household' | 'count' | 'missing' | 'ambiguous'
  household?: string
} {
  if (!unit) return { kind: 'missing' }
  const normalized = normalizeText(unit)

  if (/^(g|gram|grams)$/.test(normalized)) return { kind: 'gram' }
  if (/^(kg|kilogram|kilograms)$/.test(normalized)) return { kind: 'kilogram' }
  if (/^(fl oz|floz|fluid ounce|fluid ounces)$/.test(normalized)) return { kind: 'fluid_ounce' }
  if (/^(oz|ounce|ounces)$/.test(normalized)) return { kind: 'ounce' }

  const household = householdUnit(normalized)
  if (household) return { kind: 'household', household }
  if (AMBIGUOUS_UNITS.has(singularize(normalized))) return { kind: 'ambiguous' }
  return { kind: 'count' }
}

function householdUnit(unit: string): string | null {
  if (/^(cup|cups)$/.test(unit)) return 'cup'
  if (/^(tbsp|tbs|tablespoon|tablespoons)$/.test(unit)) return 'tablespoon'
  if (/^(tsp|teaspoon|teaspoons)$/.test(unit)) return 'teaspoon'
  if (/^(slice|slices)$/.test(unit)) return 'slice'
  if (/^(piece|pieces)$/.test(unit)) return 'piece'
  if (/^(scoop|scoops)$/.test(unit)) return 'scoop'
  if (/^(pat|pats)$/.test(unit)) return 'pat'
  return null
}

function servingHasUnit(label: string, unit: string): boolean {
  const text = normalizeText(label)
  if (unit === 'cup') return /\bcups?\b/.test(text)
  if (unit === 'tablespoon') return /\b(tbsp|tablespoons?)\b/.test(text)
  if (unit === 'teaspoon') return /\b(tsp|teaspoons?)\b/.test(text)
  if (unit === 'slice') return /\bslices?\b/.test(text)
  if (unit === 'piece') return /\bpieces?\b/.test(text)
  if (unit === 'scoop') return /\bscoops?\b/.test(text)
  if (unit === 'pat') return /\bpats?\b/.test(text)
  if (unit === 'fluid_ounce') return /\b(fl oz|fluid ounces?)\b/.test(text)
  return false
}

function matchingServings(food: FoodSearchResult, unit: string): FoodServing[] {
  return food.servings.filter(
    (serving) =>
      serving.gramWeight > 0 &&
      servingHasUnit(serving.label, unit) &&
      !/^guideline amount\b/i.test(serving.label),
  )
}

function uniqueGramWeight(servings: readonly FoodServing[]): FoodServing | null {
  const first = servings[0]
  if (!first) return null
  const same = servings.every((serving) => Math.abs(serving.gramWeight - first.gramWeight) < 0.5)
  return same ? first : null
}

const SIZE_WORDS = new Set(['small', 'medium', 'large', 'extra'])

function requestedSize(parsed: ParsedMealFood): string | null {
  const tokens = tokenize([parsed.unit ?? '', parsed.name].join(' '))
  if (tokens.includes('extra') && tokens.includes('large')) return 'extra large'
  for (const size of ['small', 'medium', 'large'] as const) {
    if (tokens.includes(size)) return size
  }
  return null
}

function countServings(food: FoodSearchResult, parsed: ParsedMealFood): FoodServing[] {
  const nouns = new Set(tokenize([parsed.unit ?? '', parsed.name].join(' ')))
  return food.servings.filter((serving) => {
    if (!(serving.gramWeight > 0) || serving.id === food.basis.id) return false
    const label = normalizeText(serving.label)
    if (/\b(cup|tbsp|tsp|tablespoon|teaspoon|oz|ounce|slice|bowl)\b/.test(label)) return false
    const labelTokens = tokenize(label).filter((token) => token !== '1' && !/^\d/.test(token))
    if (labelTokens.some((token) => nouns.has(token))) return true
    return labelTokens.length > 0 && labelTokens.every((token) => SIZE_WORDS.has(token))
  })
}

function isBreadLike(food: FoodSearchResult, parsed: ParsedMealFood): boolean {
  const tokens = new Set([...tokenize(food.name), ...tokenize(parsed.name)])
  return tokens.has('bread') || tokens.has('toast')
}

function sliceServings(food: FoodSearchResult): FoodServing[] {
  return food.servings.filter(
    (serving) =>
      serving.gramWeight > 0 &&
      /\bslices?\b/.test(normalizeText(serving.label)) &&
      !/^guideline amount\b/i.test(serving.label),
  )
}

function resolveHousehold(
  food: FoodSearchResult,
  unit: string,
  quantity: number,
  preparation: string | null,
  parsed?: ParsedMealFood,
): ServingResolution {
  const matches = matchingServings(food, unit)
  const prepared = preparation
    ? matches.filter((serving) => normalizeText(serving.label).includes(normalizeText(preparation)))
    : []
  const serving = uniqueGramWeight(prepared.length > 0 ? prepared : matches)
  if (serving) return resolved(serving, quantity)

  if (unit === 'piece' && parsed && isBreadLike(food, parsed)) {
    const slices = sliceServings(food)
    const preferred = uniqueGramWeight(slices)
    if (preferred) return resolved(preferred, quantity)
    if (slices.length > 1) {
      return unresolved('This bread has more than one slice size. Choose the intended slice.')
    }
  }

  return unresolved(
    matches.length > 1
      ? `More than one ${unit} serving is available. Choose the intended portion.`
      : `No reliable ${unit} serving is available for this food.`,
  )
}

function resolveCount(food: FoodSearchResult, parsed: ParsedMealFood, quantity: number): ServingResolution {
  const matches = countServings(food, parsed)
  if (matches.length === 0) {
    return unresolved('A countable serving with a known gram weight is needed.')
  }

  const size = requestedSize(parsed)
  if (size) {
    const sized = matches.filter((serving) => {
      const tokens = tokenize(serving.label)
      if (size === 'extra large') return tokens.includes('extra') && tokens.includes('large')
      if (size === 'large') return tokens.includes('large') && !tokens.includes('extra')
      return tokens.includes(size)
    })
    if (sized.length > 0) {
      const preferred = uniqueGramWeight(sized)
      if (!preferred) {
        return unresolved(`More than one ${size} serving is available. Choose the intended portion.`)
      }
      return resolved(preferred, quantity)
    }
  }

  const unsized = matches.filter((serving) => !/\b(small|medium|large|extra)\b/.test(normalizeText(serving.label)))
  const preferred = uniqueGramWeight(unsized.length > 0 ? unsized : matches)
  if (preferred) return resolved(preferred, quantity)

  return unresolved('This food has more than one countable serving size.')
}

function hasResolvableQuantity(parsed: ParsedMealFood): boolean {
  if (parsed.quantity === null) return false
  return parsed.quantitySpecified || parsed.quantityEstimated === true
}

export function resolveServing(parsed: ParsedMealFood, food: FoodSearchResult): ServingResolution {
  if (!hasResolvableQuantity(parsed) || parsed.quantity === null) {
    return unresolved(parsed.clarification ?? 'The portion size is unspecified.')
  }

  const quantity = parsed.quantity
  const unit = unitKind(parsed.unit)

  if (unit.kind === 'gram' || unit.kind === 'kilogram' || unit.kind === 'ounce') {
    const serving = gramsServing(food)
    if (!serving || !(serving.gramWeight > 0)) {
      return unresolved('This food is missing a gram weight for scaling.')
    }
    const grams =
      unit.kind === 'gram'
        ? quantity
        : unit.kind === 'kilogram'
          ? quantity * 1_000
          : quantity * GRAMS_PER_OUNCE
    return resolved(serving, grams / serving.gramWeight)
  }

  if (unit.kind === 'fluid_ounce') {
    return resolveHousehold(food, 'fluid_ounce', quantity, parsed.preparation, parsed)
  }

  if (unit.kind === 'household' && unit.household) {
    return resolveHousehold(food, unit.household, quantity, parsed.preparation, parsed)
  }

  if (unit.kind === 'ambiguous') {
    return unresolved(
      parsed.clarification ?? `The ${parsed.unit} portion is too ambiguous to convert without a size.`,
    )
  }

  if (unit.kind === 'count' || unit.kind === 'missing') {
    return resolveCount(food, parsed, quantity)
  }

  return unresolved('The serving could not be resolved.')
}
