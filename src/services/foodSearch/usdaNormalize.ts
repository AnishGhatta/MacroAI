import type { FoodNutrition, FoodSearchResult, FoodServing } from '../../types/foodSearch.ts'

const GRAMS_BASIS: FoodServing = { id: 'g:100', label: '100 g', gramWeight: 100 }

const ENERGY_KCAL_IDS = new Set([1008, 2048, 2047])
const ENERGY_KJ_IDS = new Set([1062])
const PROTEIN_IDS = new Set([1003, 203])
const FAT_IDS = new Set([1004, 204])
const CARB_IDS = new Set([1005, 205])

const SKIP_PORTION = /^(quantity not specified|undetermined)$/i

const SOURCE_LABELS: Record<string, string> = {
  Foundation: 'USDA Foundation',
  'SR Legacy': 'USDA SR Legacy',
  'Survey (FNDDS)': 'USDA Survey',
  Branded: 'Branded',
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function nutrientId(raw: Record<string, unknown>): number | null {
  const nested = isRecord(raw.nutrient) ? finiteNumber(raw.nutrient.id) : null
  return nested ?? finiteNumber(raw.nutrientId)
}

function nutrientName(raw: Record<string, unknown>): string {
  const nested = isRecord(raw.nutrient) ? text(raw.nutrient.name) : ''
  return nested || text(raw.nutrientName)
}

function nutrientUnit(raw: Record<string, unknown>): string {
  const nested = isRecord(raw.nutrient) ? text(raw.nutrient.unitName) : ''
  return (nested || text(raw.unitName)).toUpperCase()
}

function nutrientAmount(raw: Record<string, unknown>): number | null {
  return finiteNumber(raw.amount) ?? finiteNumber(raw.value)
}

function pickNutrient(
  nutrients: readonly Record<string, unknown>[],
  ids: ReadonlySet<number>,
  namePattern?: RegExp,
  unit?: string,
): number | null {
  for (const nutrient of nutrients) {
    const id = nutrientId(nutrient)
    const amount = nutrientAmount(nutrient)
    if (amount === null || amount < 0) continue
    const matchId = id !== null && ids.has(id)
    const matchName = namePattern ? namePattern.test(nutrientName(nutrient)) : false
    if (!matchId && !matchName) continue
    if (unit && nutrientUnit(nutrient) !== unit) continue
    if (id !== null && ENERGY_KJ_IDS.has(id)) continue
    if (nutrientUnit(nutrient) === 'KJ') continue
    return amount
  }
  return null
}

function parseNutrition(raw: Record<string, unknown>): FoodNutrition | null {
  const list = Array.isArray(raw.foodNutrients)
    ? raw.foodNutrients.filter(isRecord)
    : []

  const calories = pickNutrient(list, ENERGY_KCAL_IDS, /^energy$/i, 'KCAL')
  const proteinGrams = pickNutrient(list, PROTEIN_IDS, /^protein$/i)
  const fatGrams = pickNutrient(list, FAT_IDS, /^total lipid \(fat\)$/i)
  const carbGrams = pickNutrient(list, CARB_IDS, /^carbohydrate, by difference$/i)

  if (
    calories === null ||
    proteinGrams === null ||
    fatGrams === null ||
    carbGrams === null
  ) {
    return null
  }

  return { calories, proteinGrams, carbGrams, fatGrams }
}

function portionLabel(raw: Record<string, unknown>): string | null {
  const described =
    text(raw.portionDescription) ||
    text(raw.disseminationText) ||
    text(raw.householdServingFullText)
  if (described && !SKIP_PORTION.test(described)) return described

  const amount = finiteNumber(raw.amount)
  const measureUnit =
    text(isRecord(raw.measureUnit) ? raw.measureUnit.name : undefined) || text(raw.measureUnitName)
  const modifier = text(raw.modifier)
  const usableModifier = modifier && !/^\d+$/.test(modifier) ? modifier : ''
  const unit =
    measureUnit && !SKIP_PORTION.test(measureUnit) ? measureUnit : usableModifier
  if (!unit || SKIP_PORTION.test(unit)) return described && !SKIP_PORTION.test(described) ? described : null
  if (amount !== null) return `${trimNumber(amount)} ${unit}`
  return unit
}

function trimNumber(value: number): string {
  if (Number.isInteger(value)) return String(value)
  const rounded = Math.round(value * 100) / 100
  return String(rounded)
}

function portionGrams(raw: Record<string, unknown>): number | null {
  const grams = finiteNumber(raw.gramWeight)
  return grams !== null && grams > 0 ? grams : null
}

function addServing(list: FoodServing[], serving: FoodServing): void {
  if (!(serving.gramWeight > 0) || serving.label === '') return
  const duplicate = list.some(
    (item) =>
      item.label.toLowerCase() === serving.label.toLowerCase() &&
      Math.abs(item.gramWeight - serving.gramWeight) < 0.05,
  )
  if (!duplicate) list.push(serving)
}

function householdServings(raw: Record<string, unknown>): FoodServing[] {
  const rows = [
    ...(Array.isArray(raw.foodPortions) ? raw.foodPortions : []),
    ...(Array.isArray(raw.foodMeasures) ? raw.foodMeasures : []),
  ]
  const ranked = rows
    .filter(isRecord)
    .map((row, index) => ({
      row,
      rank: finiteNumber(row.rank) ?? 1_000 + index,
    }))
    .sort((a, b) => a.rank - b.rank)

  const servings: FoodServing[] = []
  for (const { row } of ranked) {
    const label = portionLabel(row)
    const gramWeight = portionGrams(row)
    if (!label || gramWeight === null) continue
    const idValue = finiteNumber(row.id)
    addServing(servings, {
      id: idValue !== null ? `p:${idValue}` : `p:${label}:${gramWeight}`,
      label,
      gramWeight,
    })
  }
  return servings
}

function brandedServing(raw: Record<string, unknown>): FoodServing | null {
  const size = finiteNumber(raw.servingSize)
  const unit = text(raw.servingSizeUnit).toLowerCase()
  if (size === null || size <= 0) return null
  const isGrams = unit === 'g' || unit === 'grm' || unit === 'gram' || unit === 'grams'
  if (!isGrams) return null
  const household = text(raw.householdServingFullText)
  return {
    id: 'label',
    label: household || `${trimNumber(size)} g`,
    gramWeight: size,
  }
}

function sourceLabel(raw: Record<string, unknown>, brand: string): string {
  const dataType = text(raw.dataType)
  if (dataType === 'Branded') return brand || 'Branded'
  return SOURCE_LABELS[dataType] ?? (dataType || 'USDA')
}

function truncateName(name: string): string {
  return name.length <= 120 ? name : name.slice(0, 120)
}

/** Maps one USDA search/detail food. Returns null when nutrition is incomplete. */
export function normalizeUsdaFood(raw: unknown): FoodSearchResult | null {
  if (!isRecord(raw)) return null
  const idValue = finiteNumber(raw.fdcId)
  const name = text(raw.description)
  if (idValue === null || !Number.isInteger(idValue) || idValue <= 0 || name === '') {
    return null
  }

  const nutrition = parseNutrition(raw)
  if (!nutrition) return null

  const brand = text(raw.brandOwner) || text(raw.brandName)
  const servings: FoodServing[] = []
  const labeled = brandedServing(raw)
  if (labeled) addServing(servings, labeled)
  for (const serving of householdServings(raw)) addServing(servings, serving)
  addServing(servings, GRAMS_BASIS)

  if (servings.length === 0) return null

  const defaultServingId =
    labeled?.id ??
    servings.find((serving) => serving.id !== GRAMS_BASIS.id)?.id ??
    GRAMS_BASIS.id

  return {
    id: String(idValue),
    name: truncateName(name),
    ...(brand ? { brand } : {}),
    sourceLabel: sourceLabel(raw, brand),
    nutrition,
    basis: GRAMS_BASIS,
    servings,
    defaultServingId,
  }
}

/** True when a USDA search payload has the expected foods array, including an empty one. */
export function isUsdaSearchResponse(raw: unknown): raw is { foods: unknown[] } {
  return isRecord(raw) && Array.isArray(raw.foods)
}

/**
 * Normalizes a USDA search payload. Returns null when the payload itself is
 * unreadable. Individual malformed rows are still dropped.
 */
export function normalizeUsdaSearchResponse(raw: unknown): FoodSearchResult[] | null {
  if (!isUsdaSearchResponse(raw)) return null
  const seen = new Set<string>()
  const results: FoodSearchResult[] = []
  for (const food of raw.foods) {
    const normalized = normalizeUsdaFood(food)
    if (!normalized || seen.has(normalized.id)) continue
    seen.add(normalized.id)
    results.push(normalized)
  }
  return results
}
