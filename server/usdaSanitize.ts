const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function copyText(target: Record<string, unknown>, raw: Record<string, unknown>, key: string): void {
  if (typeof raw[key] === 'string') target[key] = raw[key]
}

function copyNumber(target: Record<string, unknown>, raw: Record<string, unknown>, key: string): void {
  if (typeof raw[key] === 'number' && Number.isFinite(raw[key])) target[key] = raw[key]
}

function sanitizeNutrient(raw: unknown): Record<string, unknown> | null {
  if (!isRecord(raw)) return null
  const nutrient: Record<string, unknown> = {}
  copyNumber(nutrient, raw, 'nutrientId')
  copyText(nutrient, raw, 'nutrientName')
  copyText(nutrient, raw, 'unitName')
  copyNumber(nutrient, raw, 'value')
  copyNumber(nutrient, raw, 'amount')
  if (isRecord(raw.nutrient)) {
    const nested: Record<string, unknown> = {}
    copyNumber(nested, raw.nutrient, 'id')
    copyText(nested, raw.nutrient, 'name')
    copyText(nested, raw.nutrient, 'unitName')
    if (Object.keys(nested).length > 0) nutrient.nutrient = nested
  }
  return Object.keys(nutrient).length > 0 ? nutrient : null
}

function sanitizePortion(raw: unknown): Record<string, unknown> | null {
  if (!isRecord(raw)) return null
  const portion: Record<string, unknown> = {}
  copyNumber(portion, raw, 'id')
  copyNumber(portion, raw, 'amount')
  copyNumber(portion, raw, 'gramWeight')
  copyNumber(portion, raw, 'rank')
  copyText(portion, raw, 'portionDescription')
  copyText(portion, raw, 'disseminationText')
  copyText(portion, raw, 'householdServingFullText')
  copyText(portion, raw, 'modifier')
  copyText(portion, raw, 'measureUnitName')
  if (typeof raw.measureUnit === 'string') {
    portion.measureUnit = raw.measureUnit
  } else if (isRecord(raw.measureUnit) && typeof raw.measureUnit.name === 'string') {
    portion.measureUnit = { name: raw.measureUnit.name }
  }
  return Object.keys(portion).length > 0 ? portion : null
}

/** Keeps only USDA fields used by MacroAI search, matching, and serving resolution. */
export function sanitizeUsdaFood(raw: unknown): Record<string, unknown> | null {
  if (!isRecord(raw)) return null
  const fdcId = raw.fdcId
  const description = typeof raw.description === 'string' ? raw.description.trim() : ''
  if (typeof fdcId !== 'number' || !Number.isInteger(fdcId) || fdcId <= 0 || description === '') {
    return null
  }

  const food: Record<string, unknown> = { fdcId, description }
  copyText(food, raw, 'dataType')
  copyText(food, raw, 'brandOwner')
  copyText(food, raw, 'brandName')
  copyText(food, raw, 'servingSizeUnit')
  copyText(food, raw, 'householdServingFullText')
  copyNumber(food, raw, 'servingSize')

  if (Array.isArray(raw.foodNutrients)) {
    food.foodNutrients = raw.foodNutrients
      .map(sanitizeNutrient)
      .filter((item): item is Record<string, unknown> => item !== null)
  }
  if (Array.isArray(raw.foodPortions)) {
    food.foodPortions = raw.foodPortions
      .map(sanitizePortion)
      .filter((item): item is Record<string, unknown> => item !== null)
  }
  if (Array.isArray(raw.foodMeasures)) {
    food.foodMeasures = raw.foodMeasures
      .map(sanitizePortion)
      .filter((item): item is Record<string, unknown> => item !== null)
  }
  return food
}

export function sanitizeUsdaSearchPayload(raw: unknown): { foods: Record<string, unknown>[] } | null {
  if (!isRecord(raw) || !Array.isArray(raw.foods)) return null
  const foods: Record<string, unknown>[] = []
  for (const item of raw.foods) {
    const food = sanitizeUsdaFood(item)
    if (food) foods.push(food)
  }
  return { foods }
}
