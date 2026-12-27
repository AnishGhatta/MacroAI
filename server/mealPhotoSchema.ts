export const MAX_PHOTO_FOODS = 12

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
  'confidence',
])

export interface PhotoFoodItem {
  name: string
  quantity: number | null
  unit: string | null
  quantitySpecified: false
  quantityEstimated: boolean
  preparation: string | null
  brand: string | null
  needsClarification: boolean
  clarification: string | null
}

export interface PhotoMeal {
  foods: PhotoFoodItem[]
  needsClarification: boolean
  clarification: string | null
}

export interface PhotoMealModelOutput extends PhotoMeal {
  notFood: boolean
}

export const MEAL_PHOTO_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['foods', 'needsClarification', 'clarification', 'notFood'],
  properties: {
    notFood: { type: 'boolean' },
    needsClarification: { type: 'boolean' },
    clarification: { type: ['string', 'null'] },
    foods: {
      type: 'array',
      maxItems: MAX_PHOTO_FOODS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'name',
          'quantity',
          'unit',
          'quantitySpecified',
          'quantityEstimated',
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
          quantityEstimated: { type: 'boolean' },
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

function hasForbiddenKey(value: Record<string, unknown>): boolean {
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

function parsePhotoFoodItem(value: unknown): PhotoFoodItem | null {
  if (!isRecord(value) || hasForbiddenKey(value)) return null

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
    value.quantitySpecified !== false ||
    typeof value.quantityEstimated !== 'boolean' ||
    typeof value.needsClarification !== 'boolean'
  ) {
    return null
  }

  if (value.quantityEstimated) {
    if (quantity === null || unit === null) return null
  } else if (quantity !== null || unit !== null) {
    return null
  }

  if (!value.quantityEstimated && !value.needsClarification) return null
  if (value.needsClarification && !clarification) return null
  if (!value.needsClarification && clarification) return null

  return {
    name,
    quantity,
    unit,
    quantitySpecified: false,
    quantityEstimated: value.quantityEstimated,
    preparation,
    brand,
    needsClarification: value.needsClarification,
    clarification,
  }
}

export function parsePhotoMealModelOutput(value: unknown): PhotoMealModelOutput | null {
  if (!isRecord(value) || hasForbiddenKey(value)) return null
  if (typeof value.notFood !== 'boolean' || typeof value.needsClarification !== 'boolean') {
    return null
  }
  if (!Array.isArray(value.foods) || value.foods.length > MAX_PHOTO_FOODS) return null

  const clarification = optionalText(value.clarification, MAX_DETAIL_LENGTH)
  if (clarification === undefined) return null
  if (value.needsClarification && !clarification) return null
  if (!value.needsClarification && clarification) return null

  const foods: PhotoFoodItem[] = []
  for (const item of value.foods) {
    const food = parsePhotoFoodItem(item)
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
    value.needsClarification ||
    foods.some((food) => food.needsClarification || food.quantityEstimated)
  const mealClarification =
    clarification ??
    foods.find((food) => food.clarification)?.clarification ??
    (foods.some((food) => food.quantityEstimated)
      ? 'Photo portions are estimates and need review before logging.'
      : null)

  if (needsClarification && !mealClarification) return null

  return {
    notFood: false,
    foods,
    needsClarification,
    clarification: needsClarification ? mealClarification : null,
  }
}

export function parsePhotoMealRequestBody(value: unknown): string | null {
  if (!isRecord(value)) return null
  const keys = Object.keys(value)
  if (keys.length !== 1 || keys[0] !== 'image') return null
  if (typeof value.image !== 'string') return null
  const image = value.image.trim()
  return image ? image : null
}
