export type MealPhotoErrorCode =
  | 'invalid'
  | 'invalid_image'
  | 'unsupported_format'
  | 'too_large'
  | 'too_small'
  | 'unconfigured'
  | 'not_food'
  | 'refused'
  | 'rate_limited'
  | 'timeout'
  | 'network'
  | 'http'
  | 'aborted'

export class MealPhotoError extends Error {
  readonly code: MealPhotoErrorCode
  readonly status?: number

  constructor(code: MealPhotoErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'MealPhotoError'
    this.code = code
    this.status = status
  }
}

export function isMealPhotoError(error: unknown): error is MealPhotoError {
  return error instanceof MealPhotoError
}

export function mealPhotoErrorMessage(error: unknown): string {
  if (!isMealPhotoError(error)) {
    return "Couldn't analyze that photo. Check your connection and try again."
  }
  if (error.code === 'invalid') return 'Choose one meal photo to analyze.'
  if (error.code === 'invalid_image') {
    return "That photo couldn't be read. Choose a JPEG, PNG, or WebP image."
  }
  if (error.code === 'unsupported_format') {
    return 'Use a JPEG, PNG, or WebP photo. This browser could not convert that format.'
  }
  if (error.code === 'too_large') {
    return 'That photo is too large to analyze. Choose a smaller image.'
  }
  if (error.code === 'too_small') {
    return 'That photo is too small to analyze. Choose a clearer, larger image.'
  }
  if (error.code === 'unconfigured') {
    return "Photo analysis isn't available. Enter foods manually, or add an OpenAI API key on the server."
  }
  if (error.code === 'not_food') {
    return "That photo doesn't look like a meal. Choose a photo of the food you ate."
  }
  if (error.code === 'refused') {
    return "That photo couldn't be analyzed. Try a clearer photo of the meal."
  }
  if (error.code === 'rate_limited') return 'Too many photo analyses. Wait a moment and try again.'
  if (error.code === 'timeout') return 'Photo analysis timed out. Try again.'
  if (error.code === 'aborted') return 'Photo analysis was cancelled.'
  return "Couldn't analyze that photo. Check your connection and try again."
}
