import { describe, expect, it } from 'vitest'
import type { BarcodeProduct } from '../types/barcode.ts'
import { nutritionForBarcodeServing } from './barcodeServing.ts'

const chips: BarcodeProduct = {
  barcode: '028400090858',
  format: 'UPC-A',
  name: 'Classic Potato Chips',
  brand: "Lay's",
  source: 'openfoodfacts',
  sourceLabel: 'Open Food Facts',
  attribution: 'Contains data from Open Food Facts, available under the Open Database License.',
  status: 'complete',
  incompleteReasons: [],
  labeledBasis: '100g',
  nutrition: {
    per100g: { calories: 565.37, proteinGrams: 7.07, carbGrams: 53, fatGrams: 35.34 },
    per100ml: null,
    perServing: { calories: 160, proteinGrams: 2, carbGrams: 15, fatGrams: 10 },
  },
  servingDescription: '1 portion (28.3 g)',
  servingQuantity: 28.3,
  servingUnit: 'g',
  packageQuantity: 28.3,
  packageUnit: 'g',
  servings: [
    { id: 'serving', label: '1 portion (28.3 g)', amount: 1, unit: 'serving' },
    { id: 'g:100', label: '100 g', amount: 100, unit: 'g' },
  ],
  defaultServingId: 'serving',
}

const soda: BarcodeProduct = {
  ...chips,
  barcode: '049000006346',
  name: 'Coca-Cola',
  labeledBasis: '100ml',
  nutrition: {
    per100g: null,
    per100ml: { calories: 42, proteinGrams: 0, carbGrams: 10.6, fatGrams: 0 },
    perServing: { calories: 140, proteinGrams: 0, carbGrams: 39, fatGrams: 0 },
  },
  servingQuantity: 355,
  servingUnit: 'ml',
  servings: [
    { id: 'serving', label: '1 can (355 ml)', amount: 1, unit: 'serving' },
    { id: 'ml:100', label: '100 ml', amount: 100, unit: 'ml' },
  ],
}

describe('nutritionForBarcodeServing', () => {
  it('scales gram servings from per-100-gram nutrition', () => {
    const nutrition = nutritionForBarcodeServing(
      chips,
      { id: 'g:28.3', label: '28.3 g', amount: 28.3, unit: 'g' },
      1,
    )
    expect(nutrition?.calories).toBe(160)
  })

  it('scales volume servings from per-100-milliliter nutrition', () => {
    const nutrition = nutritionForBarcodeServing(
      soda,
      { id: 'ml:100', label: '100 ml', amount: 100, unit: 'ml' },
      1,
    )
    expect(nutrition).toEqual({ calories: 42, proteinGrams: 0, carbGrams: 10.6, fatGrams: 0 })
  })

  it('does not convert milliliters to grams', () => {
    expect(
      nutritionForBarcodeServing(
        soda,
        { id: 'g:100', label: '100 g', amount: 100, unit: 'g' },
        1,
      ),
    ).toBeNull()
  })
})
