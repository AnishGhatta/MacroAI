import type {
  BarcodeIncompleteReason,
  BarcodeNutritionBasis,
  BarcodeProduct,
  BarcodeServing,
} from '../src/types/barcode.ts'
import type { FoodNutrition } from '../src/types/foodSearch.ts'
import {
  barcodesEquivalent,
  type ParsedBarcode,
} from '../src/utils/barcode.ts'

const KJ_PER_KCAL = 4.184
const ATTRIBUTION =
  'Contains data from Open Food Facts, available under the Open Database License.'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export type OffNormalizeFailure = 'malformed' | 'mismatch' | 'not_found'

export type OffNormalizeResult =
  | { ok: true; product: BarcodeProduct }
  | { ok: false; reason: OffNormalizeFailure }

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function nonNegative(value: unknown): number | null {
  const amount = finiteNumber(value)
  return amount !== null && amount >= 0 ? amount : null
}

function unitOf(value: unknown): 'g' | 'ml' | null {
  const unit = text(value).toLowerCase()
  if (unit === 'g' || unit === 'gram' || unit === 'grams') return 'g'
  if (unit === 'ml' || unit === 'milliliter' || unit === 'millilitre') return 'ml'
  return null
}

function firstBrand(value: unknown): string {
  const brands = text(value)
  if (!brands) return ''
  return brands.split(',')[0]?.trim() ?? ''
}

function kcalFromNutriments(
  nutriments: Record<string, unknown>,
  suffix: '100g' | 'serving',
): number | null {
  const kcal = nonNegative(nutriments[`energy-kcal_${suffix}`])
  if (kcal !== null) return kcal
  const kj = nonNegative(nutriments[`energy-kj_${suffix}`])
  if (kj === null) return null
  return kj / KJ_PER_KCAL
}

function nutritionFromNutriments(
  nutriments: Record<string, unknown>,
  suffix: '100g' | 'serving',
): FoodNutrition | null {
  const calories = kcalFromNutriments(nutriments, suffix)
  const proteinGrams = nonNegative(nutriments[`proteins_${suffix}`])
  const carbGrams = nonNegative(nutriments[`carbohydrates_${suffix}`])
  const fatGrams = nonNegative(nutriments[`fat_${suffix}`])
  if (
    calories === null ||
    proteinGrams === null ||
    carbGrams === null ||
    fatGrams === null
  ) {
    return null
  }
  return { calories, proteinGrams, carbGrams, fatGrams }
}

function labeledBasis(raw: Record<string, unknown>, volumeHint: boolean): BarcodeNutritionBasis | null {
  const per = text(raw.nutrition_data_per).toLowerCase()
  if (per === 'serving') return 'serving'
  if (per === '100g') return volumeHint ? '100ml' : '100g'
  if (per === '100ml') return '100ml'
  return null
}

function addServing(list: BarcodeServing[], serving: BarcodeServing): void {
  if (!(serving.amount > 0) || serving.label === '') return
  const duplicate = list.some(
    (item) =>
      item.unit === serving.unit &&
      item.label.toLowerCase() === serving.label.toLowerCase() &&
      Math.abs(item.amount - serving.amount) < 0.05,
  )
  if (!duplicate) list.push(serving)
}

function formatAmount(value: number): string {
  return String(Math.round(value * 100) / 100)
}

function garbledServingDescription(description: string): boolean {
  return /\d\.\d+\s*\/\s*\d/.test(description) || /\s\/\d/.test(description)
}

function compactUnitServingDescription(description: string): boolean {
  return /^\d+(?:\.\d+)?\s*(g|ml|cl|l)$/i.test(description.trim())
}

function unreliableServingDescription(description: string): boolean {
  const compact = description.trim()
  if (compact === '') return true
  return garbledServingDescription(compact) || compactUnitServingDescription(compact)
}

function displayServingDescription(
  description: string | null,
  quantity: number | null,
  unit: 'g' | 'ml' | null,
): string | null {
  if (quantity !== null && quantity > 0 && unit && (!description || unreliableServingDescription(description))) {
    return `1 serving (${formatAmount(quantity)} ${unit})`
  }
  return description
}

function truncateName(name: string): string {
  return name.length <= 120 ? name : name.slice(0, 120)
}

function productCode(raw: Record<string, unknown>, envelope: Record<string, unknown>): string {
  return text(raw.code) || text(envelope.code)
}

export function offProductNotFound(envelope: unknown): boolean {
  if (!isRecord(envelope)) return false
  const resultId = isRecord(envelope.result) ? text(envelope.result.id) : ''
  return resultId === 'product_not_found' || envelope.status === 'failure'
}

export function normalizeOffProduct(
  envelope: unknown,
  requested: ParsedBarcode,
): OffNormalizeResult {
  if (!isRecord(envelope)) return { ok: false, reason: 'malformed' }
  if (offProductNotFound(envelope)) return { ok: false, reason: 'not_found' }
  if (!isRecord(envelope.product)) return { ok: false, reason: 'malformed' }

  const raw = envelope.product
  const returnedCode = productCode(raw, envelope)
  if (
    !returnedCode ||
    (!barcodesEquivalent(returnedCode, requested.barcode) &&
      !barcodesEquivalent(returnedCode, requested.lookupCode))
  ) {
    return { ok: false, reason: 'mismatch' }
  }

  const nutriments = isRecord(raw.nutriments) ? raw.nutriments : {}
  const servingUnit = unitOf(raw.serving_quantity_unit)
  const packageUnit = unitOf(raw.product_quantity_unit)
  const volumeHint = servingUnit === 'ml' || packageUnit === 'ml' || text(raw.nutrition_data_per) === '100ml'
  const perHundred = nutritionFromNutriments(nutriments, '100g')
  const perServing = nutritionFromNutriments(nutriments, 'serving')
  const per100g = volumeHint ? null : perHundred
  const per100ml = volumeHint ? perHundred : null
  const servingQuantity = finiteNumber(raw.serving_quantity)
  const packageQuantity = finiteNumber(raw.product_quantity)
  const rawServingDescription = text(raw.serving_size) || null
  const servingDescription = displayServingDescription(
    rawServingDescription,
    servingQuantity !== null && servingQuantity > 0 ? servingQuantity : null,
    servingUnit,
  )
  const name = truncateName(text(raw.product_name) || text(raw.generic_name))
  const brand = firstBrand(raw.brands)
  const basis = labeledBasis(raw, volumeHint)

  const servings: BarcodeServing[] = []
  if (perServing && servingQuantity !== null && servingQuantity > 0 && servingUnit) {
    addServing(servings, {
      id: 'serving',
      label: servingDescription || `1 serving (${formatAmount(servingQuantity)} ${servingUnit})`,
      amount: 1,
      unit: 'serving',
    })
    addServing(servings, {
      id: `${servingUnit}:${servingQuantity}`,
      label: `${formatAmount(servingQuantity)} ${servingUnit}`,
      amount: servingQuantity,
      unit: servingUnit,
    })
  } else if (perServing) {
    addServing(servings, {
      id: 'serving',
      label: servingDescription || '1 serving',
      amount: 1,
      unit: 'serving',
    })
  }

  if (per100g) addServing(servings, { id: 'g:100', label: '100 g', amount: 100, unit: 'g' })
  if (per100ml) addServing(servings, { id: 'ml:100', label: '100 ml', amount: 100, unit: 'ml' })

  if (
    packageQuantity !== null &&
    packageQuantity > 0 &&
    packageUnit &&
    ((packageUnit === 'g' && (per100g || (perServing && servingUnit === 'g' && servingQuantity))) ||
      (packageUnit === 'ml' && (per100ml || (perServing && servingUnit === 'ml' && servingQuantity))))
  ) {
    addServing(servings, {
      id: `package:${packageQuantity}${packageUnit}`,
      label: `1 package (${formatAmount(packageQuantity)} ${packageUnit})`,
      amount: packageQuantity,
      unit: packageUnit,
    })
  }

  const incompleteReasons: BarcodeIncompleteReason[] = []
  if (!name) incompleteReasons.push('missing_name')
  if (!per100g && !per100ml && !perServing) incompleteReasons.push('missing_nutrition')
  if (!rawServingDescription && (servingQuantity === null || servingQuantity <= 0)) {
    incompleteReasons.push('missing_serving')
  } else if (
    rawServingDescription &&
    (servingQuantity === null || servingQuantity <= 0 || !servingUnit)
  ) {
    incompleteReasons.push('ambiguous_serving')
  } else if (rawServingDescription && garbledServingDescription(rawServingDescription)) {
    incompleteReasons.push('ambiguous_serving')
  }
  if (
    (per100g && servingUnit === 'ml') ||
    (per100ml && servingUnit === 'g') ||
    (packageUnit === 'g' && per100ml && !per100g) ||
    (packageUnit === 'ml' && per100g && !per100ml)
  ) {
    incompleteReasons.push('incompatible_units')
  }

  const hasUsableNutrition = Boolean(per100g || per100ml || perServing)
  const status = name && hasUsableNutrition && servings.length > 0 ? 'complete' : 'incomplete'
  const defaultServingId =
    servings.find((serving) => serving.id === 'serving')?.id ?? servings[0]?.id ?? null

  return {
    ok: true,
    product: {
      barcode: requested.barcode,
      format: requested.format,
      name,
      ...(brand ? { brand } : {}),
      source: 'openfoodfacts',
      sourceLabel: 'Open Food Facts',
      attribution: ATTRIBUTION,
      status,
      incompleteReasons,
      labeledBasis: basis,
      nutrition: { per100g, per100ml, perServing },
      servingDescription,
      servingQuantity: servingQuantity !== null && servingQuantity > 0 ? servingQuantity : null,
      servingUnit,
      packageQuantity: packageQuantity !== null && packageQuantity > 0 ? packageQuantity : null,
      packageUnit,
      servings,
      defaultServingId,
    },
  }
}
