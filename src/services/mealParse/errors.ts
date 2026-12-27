export type MealParseErrorCode =
  | 'invalid'
  | 'unconfigured'
  | 'not_food'
  | 'refused'
  | 'rate_limited'
  | 'timeout'
  | 'network'
  | 'http'
  | 'aborted'

export class MealParseError extends Error {
  readonly code: MealParseErrorCode
  readonly status?: number

  constructor(code: MealParseErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'MealParseError'
    this.code = code
    this.status = status
  }
}

export function isMealParseError(error: unknown): error is MealParseError {
  return error instanceof MealParseError
}

export function mealParseErrorMessage(error: unknown): string {
  if (!isMealParseError(error)) {
    return "Couldn't analyze that meal. Check your connection and try again."
  }
  if (error.code === 'invalid') return 'Enter a meal description between 2 and 500 characters.'
  if (error.code === 'unconfigured') {
    return "Meal analysis isn't available. Enter foods manually, or add an OpenAI API key on the server."
  }
  if (error.code === 'not_food') return "That doesn't look like a meal. Describe what you ate."
  if (error.code === 'refused') return "That description couldn't be analyzed. Try rephrasing the meal."
  if (error.code === 'rate_limited') return 'Too many meal analyses. Wait a moment and try again.'
  if (error.code === 'timeout') return 'Meal analysis timed out. Try again.'
  if (error.code === 'aborted') return 'Meal analysis was cancelled.'
  return "Couldn't analyze that meal. Check your connection and try again."
}
