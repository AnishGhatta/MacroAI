import type { PhotoMeal, PhotoMealFood } from '../../types/mealPhoto.ts'
import { localApiHeaders } from '../localApi.ts'
import { MealPhotoError } from './errors.ts'

const DATA_URL_PATTERN = /^data:image\/(jpeg|jpg|png|webp);base64,/i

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

function parseFood(value: unknown): PhotoMealFood | null {
  if (!isRecord(value) || typeof value.name !== 'string' || !value.name.trim()) return null
  if (value.quantitySpecified !== false || typeof value.quantityEstimated !== 'boolean') return null
  if (typeof value.needsClarification !== 'boolean') return null
  if (value.quantity !== null && (typeof value.quantity !== 'number' || !Number.isFinite(value.quantity))) {
    return null
  }

  const quantity = value.quantity === null ? null : value.quantity
  const unit = optionalText(value.unit)
  if (value.quantityEstimated) {
    if (quantity === null || unit === null) return null
  } else if (quantity !== null || unit !== null) {
    return null
  }

  return {
    name: value.name.trim(),
    quantity,
    unit,
    quantitySpecified: false,
    quantityEstimated: value.quantityEstimated,
    preparation: optionalText(value.preparation),
    brand: optionalText(value.brand),
    needsClarification: value.needsClarification,
    clarification: optionalText(value.clarification),
  }
}

export function parsePhotoMealResponse(value: unknown): PhotoMeal | null {
  if (!isRecord(value) || !Array.isArray(value.foods) || value.foods.length === 0) return null
  if (typeof value.needsClarification !== 'boolean') return null
  const foods: PhotoMealFood[] = []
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
    throw new MealPhotoError('unconfigured', 'Meal photo analysis is not configured.', response.status)
  }
  if (response.status === 400 && (code === 'invalid_image' || code === 'invalid_request')) {
    throw new MealPhotoError(
      code === 'invalid_image' ? 'invalid_image' : 'invalid',
      'Invalid meal photo.',
      response.status,
    )
  }
  if (response.status === 415 || code === 'unsupported_format') {
    throw new MealPhotoError('unsupported_format', 'Unsupported meal photo format.', response.status)
  }
  if (response.status === 413 || code === 'too_large') {
    throw new MealPhotoError('too_large', 'Meal photo is too large.', response.status)
  }
  if (response.status === 422 && code === 'not_food') {
    throw new MealPhotoError('not_food', 'Not a meal photo.', response.status)
  }
  if (response.status === 422 && code === 'refused') {
    throw new MealPhotoError('refused', 'Meal photo analysis refused.', response.status)
  }
  if (response.status === 429 || code === 'rate_limited') {
    throw new MealPhotoError('rate_limited', 'Meal photo analysis rate limited.', response.status)
  }
  if (response.status === 504 || code === 'timeout') {
    throw new MealPhotoError('timeout', 'Meal photo analysis timed out.', response.status)
  }
  throw new MealPhotoError('http', 'Meal photo analysis failed.', response.status)
}

export function isMealPhotoDataUrl(image: string): boolean {
  return DATA_URL_PATTERN.test(image.trim())
}

export async function analyzeMealPhoto(
  image: string,
  options?: { signal?: AbortSignal },
): Promise<PhotoMeal> {
  const normalized = image.trim()
  if (!isMealPhotoDataUrl(normalized)) {
    throw new MealPhotoError('invalid_image', 'Invalid meal photo.')
  }

  let response: Response
  try {
    response = await fetch('/api/ai/analyze-meal-photo', {
      method: 'POST',
      headers: localApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ image: normalized }),
      signal: options?.signal,
    })
  } catch (error) {
    if (isAbortError(error)) throw new MealPhotoError('aborted', 'Meal photo analysis cancelled.')
    throw new MealPhotoError('network', "Couldn't analyze that photo.")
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

  const parsed = parsePhotoMealResponse(body)
  if (!parsed) throw new MealPhotoError('http', 'Meal photo analysis returned data we cannot use.')
  return parsed
}
