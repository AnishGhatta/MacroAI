import type {
  BarcodeFormat,
  BarcodeIncompleteReason,
  BarcodeLookupSuccess,
  BarcodeNutritionBasis,
  BarcodeProduct,
  BarcodeServing,
} from '../../types/barcode.ts'
import type { FoodNutrition } from '../../types/foodSearch.ts'
import { isAmbiguousEightDigitBarcode, parseBarcode } from '../../utils/barcode.ts'
import { localApiHeaders } from '../localApi.ts'
import { BarcodeLookupError } from './errors.ts'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error && error.name === 'AbortError'
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function parseNutrition(value: unknown): FoodNutrition | null {
  if (value === null) return null
  if (!isRecord(value)) return null
  const calories = finiteNumber(value.calories)
  const proteinGrams = finiteNumber(value.proteinGrams)
  const carbGrams = finiteNumber(value.carbGrams)
  const fatGrams = finiteNumber(value.fatGrams)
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

function parseServing(value: unknown): BarcodeServing | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || typeof value.label !== 'string') return null
  const amount = finiteNumber(value.amount)
  if (amount === null || amount <= 0) return null
  if (value.unit !== 'g' && value.unit !== 'ml' && value.unit !== 'serving') return null
  return { id: value.id, label: value.label, amount, unit: value.unit }
}

function parseReasons(value: unknown): BarcodeIncompleteReason[] | null {
  if (!Array.isArray(value)) return null
  const allowed: BarcodeIncompleteReason[] = [
    'missing_name',
    'missing_nutrition',
    'missing_serving',
    'ambiguous_serving',
    'incompatible_units',
  ]
  const reasons: BarcodeIncompleteReason[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !allowed.includes(item as BarcodeIncompleteReason)) return null
    reasons.push(item as BarcodeIncompleteReason)
  }
  return reasons
}

function parseBasis(value: unknown): BarcodeNutritionBasis | null | undefined {
  if (value === null) return null
  if (value === '100g' || value === '100ml' || value === 'serving') return value
  return undefined
}

export function parseBarcodeLookupResponse(value: unknown): BarcodeLookupSuccess | null {
  if (!isRecord(value) || (value.status !== 'complete' && value.status !== 'incomplete')) {
    return null
  }
  if (!isRecord(value.product)) return null
  const product = value.product
  if (typeof product.barcode !== 'string' || typeof product.name !== 'string') return null
  if (
    product.format !== 'UPC-A' &&
    product.format !== 'UPC-E' &&
    product.format !== 'EAN-8' &&
    product.format !== 'EAN-13' &&
    product.format !== 'GTIN-14'
  ) {
    return null
  }
  if (product.source !== 'openfoodfacts' || typeof product.sourceLabel !== 'string') return null
  if (typeof product.attribution !== 'string') return null
  if (product.status !== 'complete' && product.status !== 'incomplete') return null
  if (product.status !== value.status) return null
  if (!isRecord(product.nutrition)) return null

  const per100g = parseNutrition(product.nutrition.per100g)
  const per100ml = parseNutrition(product.nutrition.per100ml)
  const perServing = parseNutrition(product.nutrition.perServing)
  if (product.nutrition.per100g !== null && !per100g) return null
  if (product.nutrition.per100ml !== null && !per100ml) return null
  if (product.nutrition.perServing !== null && !perServing) return null

  const reasons = parseReasons(product.incompleteReasons)
  const labeledBasis = parseBasis(product.labeledBasis)
  if (!reasons || labeledBasis === undefined) return null
  if (!Array.isArray(product.servings)) return null
  const servings: BarcodeServing[] = []
  for (const item of product.servings) {
    const serving = parseServing(item)
    if (!serving) return null
    servings.push(serving)
  }

  const parsed: BarcodeProduct = {
    barcode: product.barcode,
    format: product.format,
    name: product.name,
    source: 'openfoodfacts',
    sourceLabel: product.sourceLabel,
    attribution: product.attribution,
    status: product.status,
    incompleteReasons: reasons,
    labeledBasis,
    nutrition: { per100g, per100ml, perServing },
    servingDescription:
      product.servingDescription === null || typeof product.servingDescription === 'string'
        ? product.servingDescription
        : null,
    servingQuantity:
      product.servingQuantity === null ? null : finiteNumber(product.servingQuantity),
    servingUnit: product.servingUnit === 'g' || product.servingUnit === 'ml' ? product.servingUnit : null,
    packageQuantity:
      product.packageQuantity === null ? null : finiteNumber(product.packageQuantity),
    packageUnit: product.packageUnit === 'g' || product.packageUnit === 'ml' ? product.packageUnit : null,
    servings,
    defaultServingId:
      product.defaultServingId === null || typeof product.defaultServingId === 'string'
        ? product.defaultServingId
        : null,
  }

  if (typeof product.brand === 'string' && product.brand.trim()) {
    parsed.brand = product.brand
  }
  if (product.servingDescription !== null && typeof product.servingDescription !== 'string') {
    return null
  }
  if (product.servingQuantity !== null && parsed.servingQuantity === null) return null
  if (product.packageQuantity !== null && parsed.packageQuantity === null) return null
  if (product.defaultServingId !== null && typeof product.defaultServingId !== 'string') return null

  return { status: value.status, product: parsed }
}

function errorCode(body: unknown): string {
  return isRecord(body) && typeof body.error === 'string' ? body.error : ''
}

function throwForFailure(response: Response, body: unknown): never {
  const code = errorCode(body)
  if (response.status === 400 && code === 'unsupported') {
    throw new BarcodeLookupError('unsupported', 'Unsupported barcode format.', response.status)
  }
  if (response.status === 400 || code === 'invalid') {
    throw new BarcodeLookupError('invalid', 'Invalid barcode.', response.status)
  }
  if (response.status === 404 || code === 'not_found') {
    throw new BarcodeLookupError('not_found', 'Product not found.', response.status)
  }
  if (response.status === 502 && code === 'mismatch') {
    throw new BarcodeLookupError('mismatch', 'Barcode mismatch.', response.status)
  }
  if (response.status === 429 || code === 'rate_limited') {
    throw new BarcodeLookupError('rate_limited', 'Barcode lookup rate limited.', response.status)
  }
  if (response.status === 504 || code === 'timeout') {
    throw new BarcodeLookupError('timeout', 'Barcode lookup timed out.', response.status)
  }
  throw new BarcodeLookupError('http', 'Barcode lookup failed.', response.status)
}

export async function lookupBarcode(
  barcode: string,
  options?: { signal?: AbortSignal; format?: BarcodeFormat },
): Promise<BarcodeLookupSuccess> {
  if (!options?.format && isAmbiguousEightDigitBarcode(barcode)) {
    throw new BarcodeLookupError('invalid', 'Choose whether this barcode is UPC-E or EAN-8.')
  }
  const parsed = parseBarcode(barcode, options?.format)
  if (!parsed.ok) {
    throw new BarcodeLookupError(parsed.reason, 'Invalid barcode.')
  }

  const formatQuery = options?.format ? `?format=${encodeURIComponent(options.format)}` : ''
  let response: Response
  try {
    response = await fetch(
      `/api/foods/barcode/${encodeURIComponent(parsed.value.barcode)}${formatQuery}`,
      {
        method: 'GET',
        headers: localApiHeaders(),
        signal: options?.signal,
      },
    )
  } catch (error) {
    if (isAbortError(error)) throw new BarcodeLookupError('aborted', 'Barcode lookup cancelled.')
    throw new BarcodeLookupError('network', "Couldn't look up that barcode.")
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

  const parsedBody = parseBarcodeLookupResponse(body)
  if (!parsedBody) {
    throw new BarcodeLookupError('http', 'Barcode lookup returned data we cannot use.')
  }
  return parsedBody
}
