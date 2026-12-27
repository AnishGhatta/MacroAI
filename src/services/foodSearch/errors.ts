import type { FoodSearchErrorCode } from '../../types/foodSearch.ts'

export class FoodSearchError extends Error {
  readonly code: FoodSearchErrorCode
  readonly status?: number

  constructor(code: FoodSearchErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'FoodSearchError'
    this.code = code
    this.status = status
  }
}

export function isFoodSearchError(error: unknown): error is FoodSearchError {
  return error instanceof FoodSearchError
}

export function searchErrorMessage(error: unknown): string {
  if (isFoodSearchError(error)) {
    if (error.code === 'unconfigured') {
      return "Food search isn't available. Enter this food manually, or add a USDA API key on the server."
    }
    if (error.code === 'not_found') return 'That food is no longer available. Try another result.'
    if (error.code === 'invalid') return "The nutrition database returned data we can't use."
    if (error.code === 'rate_limited') {
      return 'Too many food searches. Wait a moment and try again.'
    }
    return "Couldn't reach the nutrition database. Check your connection and try again."
  }
  return "Couldn't reach the nutrition database. Check your connection and try again."
}
