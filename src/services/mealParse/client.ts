import type { ParsedMeal, ParsedMealFood } from '../../types/mealMatch.ts'
import { localApiHeaders } from '../localApi.ts'
import { MealParseError } from './errors.ts'

export const MEAL_DESCRIPTION_MIN = 2
export const MEAL_DESCRIPTION_MAX = 500

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error && error.name === 'AbortError'
}

function optionalText(value: unknown): string | null {
  if (value === null) return null
  return typeof value === 'string' ? value : null
}

function parseFood(value: unknown): ParsedMealFood | null {
  if (!isRecord(value) || typeof value.name !== 'string' || !value.name.trim()) return null
  if (typeof value.quantitySpecified !== 'boolean' || typeof value.needsClarification !== 'boolean') {
    return null
  }
  if (value.quantity !== null && (typeof value.quantity !== 'number' || !Number.isFinite(value.quantity))) {
    return null
  }
  return {
    name: value.name.trim(),
    quantity: value.quantity === null ? null : value.quantity,
    unit: optionalText(value.unit),
    quantitySpecified: value.quantitySpecified,
    preparation: optionalText(value.preparation),
    brand: optionalText(value.brand),
    needsClarification: value.needsClarification,
    clarification: optionalText(value.clarification),
  }
}

export function parseMealResponse(value: unknown): ParsedMeal | null {
  if (!isRecord(value) || !Array.isArray(value.foods) || value.foods.length === 0) return null
  if (typeof value.needsClarification !== 'boolean') return null
  const foods: ParsedMealFood[] = []
  for (const item of value.foods) {
    const food = parseFood(item)
    if (!food) return null
    foods.push(food)
  }
  return {
    foods,
    needsClarification: value.needsClarification,
    clarification: optionalText(value.clarification),
  }
}

function errorCode(body: unknown): string {
  return isRecord(body) && typeof body.error === 'string' ? body.error : ''
}

function throwForFailure(response: Response, body: unknown): never {
  const code = errorCode(body)
  if (response.status === 503 || code === 'unconfigured') {
    throw new MealParseError('unconfigured', 'Meal analysis is not configured.', response.status)
  }
  if (response.status === 400 || code === 'invalid_request') {
    throw new MealParseError('invalid', 'Invalid meal description.', response.status)
  }
  if (response.status === 422 && code === 'not_food') {
    throw new MealParseError('not_food', 'Not a meal.', response.status)
  }
  if (response.status === 422 && code === 'refused') {
    throw new MealParseError('refused', 'Meal analysis refused.', response.status)
  }
  if (response.status === 429 || code === 'rate_limited') {
    throw new MealParseError('rate_limited', 'Meal analysis rate limited.', response.status)
  }
  if (response.status === 504 || code === 'timeout') {
    throw new MealParseError('timeout', 'Meal analysis timed out.', response.status)
  }
  throw new MealParseError('http', 'Meal analysis failed.', response.status)
}

export function normalizeMealDescription(description: string): string {
  return description.trim()
}

export async function parseMealDescription(
  description: string,
  options?: { signal?: AbortSignal },
): Promise<ParsedMeal> {
  const normalized = normalizeMealDescription(description)
  if (normalized.length < MEAL_DESCRIPTION_MIN || normalized.length > MEAL_DESCRIPTION_MAX) {
    throw new MealParseError('invalid', 'Invalid meal description.')
  }

  let response: Response
  try {
    response = await fetch('/api/ai/parse-meal', {
      method: 'POST',
      headers: localApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ description: normalized }),
      signal: options?.signal,
    })
  } catch (error) {
    if (isAbortError(error)) throw new MealParseError('aborted', 'Meal analysis cancelled.')
    throw new MealParseError('network', "Couldn't analyze that meal.")
  }

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text) as unknown
    } catch {
      body = null
    }
  }
  if (!response.ok) throwForFailure(response, body)

  const parsed = parseMealResponse(body)
  if (!parsed) throw new MealParseError('http', 'Meal analysis returned data we cannot use.')
  return parsed
}
