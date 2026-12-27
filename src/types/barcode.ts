import type { FoodNutrition } from './foodSearch.ts'

export type BarcodeFormat = 'UPC-A' | 'UPC-E' | 'EAN-8' | 'EAN-13' | 'GTIN-14'

export type BarcodeNutritionBasis = '100g' | '100ml' | 'serving'

export type BarcodeAmountUnit = 'g' | 'ml' | 'serving'

export type BarcodeIncompleteReason =
  | 'missing_name'
  | 'missing_nutrition'
  | 'missing_serving'
  | 'ambiguous_serving'
  | 'incompatible_units'

export interface BarcodeServing {
  id: string
  label: string
  amount: number
  unit: BarcodeAmountUnit
}

export interface BarcodeProduct {
  barcode: string
  format: BarcodeFormat
  name: string
  brand?: string
  source: 'openfoodfacts'
  sourceLabel: string
  attribution: string
  status: 'complete' | 'incomplete'
  incompleteReasons: BarcodeIncompleteReason[]
  labeledBasis: BarcodeNutritionBasis | null
  nutrition: {
    per100g: FoodNutrition | null
    per100ml: FoodNutrition | null
    perServing: FoodNutrition | null
  }
  servingDescription: string | null
  servingQuantity: number | null
  servingUnit: 'g' | 'ml' | null
  packageQuantity: number | null
  packageUnit: 'g' | 'ml' | null
  servings: BarcodeServing[]
  defaultServingId: string | null
}

export interface BarcodeLookupSuccess {
  status: 'complete' | 'incomplete'
  product: BarcodeProduct
}

export type BarcodeLookupErrorCode =
  | 'invalid'
  | 'unsupported'
  | 'not_found'
  | 'mismatch'
  | 'rate_limited'
  | 'timeout'
  | 'network'
  | 'http'
  | 'aborted'
