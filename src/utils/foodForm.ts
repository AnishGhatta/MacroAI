import type { FoodEntry, FoodEntryInput, MealType } from '../types/food.ts'
import { MEAL_TYPES } from '../types/food.ts'
import { parseNumber } from './validation.ts'

export const FOOD_LIMITS = {
  nameMaxLength: 80,
  servingMaxLength: 80,
  caloriesMax: 10_000,
  macroMax: 1_000,
} as const

export interface FoodFormValues {
  mealType: MealType
  name: string
  serving: string
  calories: string
  proteinGrams: string
  carbGrams: string
  fatGrams: string
}

export interface FoodFormErrors {
  mealType?: string
  name?: string
  serving?: string
  calories?: string
  proteinGrams?: string
  carbGrams?: string
  fatGrams?: string
}

export function foodFormValuesFromEntry(entry: FoodEntry): FoodFormValues {
  return {
    mealType: entry.mealType,
    name: entry.name,
    serving: entry.serving ?? '',
    calories: String(entry.calories),
    proteinGrams: String(entry.proteinGrams),
    carbGrams: String(entry.carbGrams),
    fatGrams: String(entry.fatGrams),
  }
}

export const EMPTY_FOOD_FORM: FoodFormValues = {
  mealType: 'breakfast',
  name: '',
  serving: '',
  calories: '',
  proteinGrams: '',
  carbGrams: '',
  fatGrams: '',
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

function parseCalories(text: string): { value: number } | { error: string } {
  const value = parseNumber(text)
  if (value === null) return { error: 'Enter calories as a whole number.' }
  if (!Number.isInteger(value)) return { error: 'Calories must be a whole number.' }
  if (value < 0) return { error: "Calories can't be negative." }
  if (value > FOOD_LIMITS.caloriesMax) {
    return { error: `Calories must be ${FOOD_LIMITS.caloriesMax} or less.` }
  }
  return { value }
}

function parseMacro(
  text: string,
  label: string,
): { value: number } | { error: string } {
  const value = parseNumber(text)
  if (value === null) return { error: `Enter ${label} in grams.` }
  if (value < 0) return { error: `${label} can't be negative.` }
  if (value > FOOD_LIMITS.macroMax) {
    return { error: `${label} must be ${FOOD_LIMITS.macroMax}g or less.` }
  }
  return { value: Math.round(value * 100) / 100 }
}

export function nutritionConsistencyWarning(values: {
  calories: string
  proteinGrams: string
  carbGrams: string
  fatGrams: string
}): string | null {
  const calories = parseNumber(values.calories)
  const protein = parseNumber(values.proteinGrams)
  const carbs = parseNumber(values.carbGrams)
  const fat = parseNumber(values.fatGrams)
  if (calories === null || protein === null || carbs === null || fat === null) return null
  if (calories < 0 || protein < 0 || carbs < 0 || fat < 0) return null

  const expected = protein * 4 + carbs * 4 + fat * 9
  const difference = Math.abs(calories - expected)
  if (difference < 80) return null

  const macrosFarAboveCalories = expected > calories * 1.45 && expected - calories > 80
  const caloriesFarAboveMacros =
    expected < 15 ? calories > 250 : calories > expected * 1.8 && calories - expected > 120
  if (!macrosFarAboveCalories && !caloriesFarAboveMacros) return null

  return 'Calories and macros look inconsistent with the usual 4/4/9 estimate. You can still save this food if the values are correct.'
}

export function parseFoodForm(
  values: FoodFormValues,
  dateKey: string,
): { ok: true; entry: FoodEntryInput } | { ok: false; errors: FoodFormErrors } {
  const errors: FoodFormErrors = {}

  if (!DATE_KEY.test(dateKey)) {
    throw new Error(`Expected a local YYYY-MM-DD date key, received "${dateKey}"`)
  }

  if (!MEAL_TYPES.includes(values.mealType)) {
    errors.mealType = 'Choose a meal.'
  }

  const name = values.name.trim()
  if (name === '') errors.name = 'Enter a food name.'
  else if (name.length > FOOD_LIMITS.nameMaxLength) {
    errors.name = `Food name can be at most ${FOOD_LIMITS.nameMaxLength} characters.`
  }

  const serving = values.serving.trim()
  if (serving.length > FOOD_LIMITS.servingMaxLength) {
    errors.serving = `Serving can be at most ${FOOD_LIMITS.servingMaxLength} characters.`
  }

  const calories = parseCalories(values.calories)
  if ('error' in calories) errors.calories = calories.error

  const protein = parseMacro(values.proteinGrams, 'Protein')
  if ('error' in protein) errors.proteinGrams = protein.error

  const carbs = parseMacro(values.carbGrams, 'Carbs')
  if ('error' in carbs) errors.carbGrams = carbs.error

  const fat = parseMacro(values.fatGrams, 'Fat')
  if ('error' in fat) errors.fatGrams = fat.error

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  if (!('value' in calories) || !('value' in protein) || !('value' in carbs) || !('value' in fat)) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    entry: {
      date: dateKey,
      mealType: values.mealType,
      name,
      ...(serving ? { serving } : {}),
      calories: calories.value,
      proteinGrams: protein.value,
      carbGrams: carbs.value,
      fatGrams: fat.value,
    },
  }
}
