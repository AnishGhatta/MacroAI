import type { ParsedMealFood } from '../types/mealMatch.ts'
import { normalizeText, singularize, tokenize } from '../services/mealMatch/text.ts'
import { formatQuantity } from './quantityFormat.ts'

const OF_UNITS = new Set([
  'piece',
  'slice',
  'triangle',
  'strip',
  'spear',
  'wedge',
  'chunk',
  'cube',
  'square',
])

const PREP_CANONICAL: Record<string, string> = {
  toasted: 'toast',
  toast: 'toast',
}

function canonicalToken(token: string): string {
  return PREP_CANONICAL[token] ?? token
}

function tokensOf(value: string | null | undefined): string[] {
  if (!value) return []
  return tokenize(value).map(canonicalToken)
}

function containsAll(haystack: readonly string[], needles: readonly string[]): boolean {
  if (needles.length === 0) return true
  const set = new Set(haystack)
  return needles.every((needle) => set.has(needle))
}

function lowerFirst(value: string): string {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value
}

function upperFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value
}

function pluralizeUnit(unit: string, quantity: number | null): string {
  const trimmed = unit.trim()
  if (!trimmed || quantity === null || quantity === 1) return trimmed
  if (/s$/i.test(trimmed) || /\s/.test(trimmed)) return trimmed
  if (/^(slice|piece|triangle|cup|ounce)$/i.test(trimmed)) return `${trimmed}s`
  return trimmed
}

function unitDuplicatesName(unit: string | null, name: string): boolean {
  if (!unit) return false
  const unitTokens = tokensOf(unit)
  const nameTokens = tokensOf(name)
  return unitTokens.length > 0 && unitTokens.every((token) => nameTokens.includes(token))
}

function preparationRedundant(preparation: string | null, name: string): boolean {
  if (!preparation) return true
  const prepTokens = tokensOf(preparation)
  const nameTokens = tokensOf(name)
  if (containsAll(nameTokens, prepTokens)) return true
  return nameTokens.includes('toast') && prepTokens.includes('toast')
}

function foodPhrase(food: ParsedMealFood): string {
  const name = food.name.trim().replace(/\s+/g, ' ')
  const preparation = food.preparation?.trim() || null
  const brand = food.brand?.trim() || null
  const prepBit =
    preparation && !preparationRedundant(preparation, name) ? lowerFirst(preparation) : null
  const brandBit = brand && !normalizeText(name).includes(normalizeText(brand)) ? brand : null
  return [brandBit, prepBit, name].filter((part): part is string => Boolean(part)).join(' ')
}

/** Readable detected-food label that keeps quantity, prep, brand, and estimate wording. */
export function formatDetectedFoodLabel(food: ParsedMealFood): string {
  const estimated = food.quantityEstimated === true && food.quantitySpecified !== true
  const phrase = foodPhrase(food)
  const unit = food.unit?.trim() || null
  const displayUnit = unitDuplicatesName(unit, food.name) ? null : unit
  if (food.quantity === null) {
    return estimated ? `Estimated ${lowerFirst(phrase)}` : upperFirst(phrase)
  }

  if (!food.quantitySpecified && !estimated) {
    return upperFirst(phrase)
  }

  const qty = formatQuantity(food.quantity)
  const unitText = displayUnit ? pluralizeUnit(displayUnit, food.quantity) : ''
  const ofUnit = Boolean(
    displayUnit && OF_UNITS.has(singularize(normalizeText(displayUnit).split(/\s+/)[0] ?? '')),
  )
  const amount = unitText ? `${qty} ${unitText}` : qty
  const prefix = estimated ? `About ${amount}` : amount
  const foodBit = food.brand ? phrase : lowerFirst(phrase)
  return `${prefix} ${ofUnit ? 'of ' : ''}${foodBit}`.replace(/\s+/g, ' ').trim()
}
