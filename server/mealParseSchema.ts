export const MIN_MEAL_DESCRIPTION_LENGTH = 2
export const MAX_MEAL_DESCRIPTION_LENGTH = 500
export const MAX_PARSED_FOODS = 12
export const MAX_REQUEST_BODY_BYTES = 2_048

const MAX_FOOD_NAME_LENGTH = 80
const MAX_UNIT_LENGTH = 40
const MAX_DETAIL_LENGTH = 120
const MAX_QUANTITY = 10_000

const NUTRITION_KEYS = new Set([
  'calories',
  'calorie',
  'kcal',
  'protein',
  'carbohydrate',
  'carbohydrates',
  'carbs',
  'fat',
  'fats',
  'macros',
  'nutrition',
])

export interface ParsedFoodItem {
  name: string
  quantity: number | null
  unit: string | null
  quantitySpecified: boolean
  preparation: string | null
  brand: string | null
  needsClarification: boolean
  clarification: string | null
}

export interface ParsedMeal {
  foods: ParsedFoodItem[]
  needsClarification: boolean
  clarification: string | null
}

export interface MealParseModelOutput extends ParsedMeal {
  notFood: boolean
}

export const MEAL_PARSE_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['foods', 'needsClarification', 'clarification', 'notFood'],
  properties: {
    notFood: { type: 'boolean' },
    needsClarification: { type: 'boolean' },
    clarification: { type: ['string', 'null'] },
    foods: {
      type: 'array',
      maxItems: MAX_PARSED_FOODS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name',
          'quantity',
          'unit',
          'quantitySpecified',
          'preparation',
          'brand',
          'needsClarification',
          'clarification',
        ],
        properties: {
          name: { type: 'string' },
          quantity: { type: ['number', 'null'] },
          unit: { type: ['string', 'null'] },
          quantitySpecified: { type: 'boolean' },
          preparation: { type: ['string', 'null'] },
          brand: { type: ['string', 'null'] },
          needsClarification: { type: 'boolean' },
          clarification: { type: ['string', 'null'] },
        },
      },
    },
  },
} as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function hasNutritionKey(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) => NUTRITION_KEYS.has(key.toLowerCase()))
}

function requiredText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || text.length > maxLength) return null
  return text
}

function optionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === null) return null
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (!text) return null
  if (text.length > maxLength) return undefined
  return text
}

function parseQuantity(value: unknown): number | null | undefined {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  if (value <= 0 || value > MAX_QUANTITY) return undefined
  return value
}

function parseFoodItem(value: unknown): ParsedFoodItem | null {
  if (!isRecord(value) || hasNutritionKey(value)) return null

  const name = requiredText(value.name, MAX_FOOD_NAME_LENGTH)
  const quantity = parseQuantity(value.quantity)
  const unit = optionalText(value.unit, MAX_UNIT_LENGTH)
  const preparation = optionalText(value.preparation, MAX_DETAIL_LENGTH)
  const brand = optionalText(value.brand, MAX_DETAIL_LENGTH)
  const clarification = optionalText(value.clarification, MAX_DETAIL_LENGTH)

  if (
    !name ||
    quantity === undefined ||
    unit === undefined ||
    preparation === undefined ||
    brand === undefined ||
    clarification === undefined ||
    typeof value.quantitySpecified !== 'boolean' ||
    typeof value.needsClarification !== 'boolean'
  ) {
    return null
  }

  if (value.quantitySpecified && quantity === null) return null
  if (!value.quantitySpecified && quantity !== null) return null
  if (value.needsClarification && !clarification) return null
  if (!value.needsClarification && clarification) return null

  return {
    name,
    quantity,
    unit,
    quantitySpecified: value.quantitySpecified,
    preparation,
    brand,
    needsClarification: value.needsClarification,
    clarification,
  }
}

export function parseMealModelOutput(value: unknown): MealParseModelOutput | null {
  if (!isRecord(value) || hasNutritionKey(value)) return null
  if (typeof value.notFood !== 'boolean' || typeof value.needsClarification !== 'boolean') {
    return null
  }
  if (!Array.isArray(value.foods) || value.foods.length > MAX_PARSED_FOODS) return null

  const clarification = optionalText(value.clarification, MAX_DETAIL_LENGTH)
  if (clarification === undefined) return null
  if (value.needsClarification && !clarification) return null
  if (!value.needsClarification && clarification) return null

  const foods: ParsedFoodItem[] = []
  for (const item of value.foods) {
    const food = parseFoodItem(item)
    if (!food) return null
    foods.push(food)
  }

  if (value.notFood) {
    if (foods.length > 0) return null
    return {
      notFood: true,
      foods: [],
      needsClarification: value.needsClarification,
      clarification,
    }
  }

  if (foods.length === 0) return null

  const needsClarification =
    value.needsClarification || foods.some((food) => food.needsClarification)
  const mealClarification =
    clarification ?? foods.find((food) => food.clarification)?.clarification ?? null

  if (needsClarification && !mealClarification) return null

  return {
    notFood: false,
    foods,
    needsClarification,
    clarification: needsClarification ? mealClarification : null,
  }
}

export function parseMealRequestBody(value: unknown): string | null {
  if (!isRecord(value)) return null
  if (Object.keys(value).some((key) => key !== 'description')) return null
  if (typeof value.description !== 'string') return null
  const description = value.description.trim()
  if (
    description.length < MIN_MEAL_DESCRIPTION_LENGTH ||
    description.length > MAX_MEAL_DESCRIPTION_LENGTH
  ) {
    return null
  }
  return description
}
