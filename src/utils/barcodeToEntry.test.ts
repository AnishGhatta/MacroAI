import { describe, expect, it } from 'vitest'
import type { BarcodeProduct } from '../types/barcode.ts'
import {
  barcodeManualFormValues,
  barcodeProductToEntry,
  canLogBarcodeProduct,
} from './barcodeToEntry.ts'
import { createFoodEntry, entriesForDate, sumDailyTotals } from './foodDiary.ts'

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
  brand: 'Coca-Cola',
  labeledBasis: '100ml',
  nutrition: {
    per100g: null,
    per100ml: { calories: 42, proteinGrams: 0, carbGrams: 10.6, fatGrams: 0 },
    perServing: { calories: 140, proteinGrams: 0, carbGrams: 39, fatGrams: 0 },
  },
  servingDescription: '1 can (355 ml)',
  servingQuantity: 355,
  servingUnit: 'ml',
  servings: [
    { id: 'serving', label: '1 can (355 ml)', amount: 1, unit: 'serving' },
    { id: 'ml:100', label: '100 ml', amount: 100, unit: 'ml' },
  ],
}

const incomplete: BarcodeProduct = {
  ...chips,
  name: 'Mystery snack',
  status: 'incomplete',
  incompleteReasons: ['missing_nutrition'],
  nutrition: { per100g: null, per100ml: null, perServing: null },
  servings: [],
  defaultServingId: null,
}

describe('barcodeProductToEntry', () => {
  it('logs a labeled serving to the selected date and meal', () => {
    const result = barcodeProductToEntry({
      product: chips,
      serving: chips.servings[0]!,
      quantityText: '2',
      mealType: 'lunch',
      dateKey: '2026-12-20',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entry).toMatchObject({
      date: '2026-12-20',
      mealType: 'lunch',
      name: "Classic Potato Chips (Lay's)",
      calories: 320,
      proteinGrams: 4,
      carbGrams: 30,
      fatGrams: 20,
    })
  })

  it('keeps volume servings on a milliliter basis', () => {
    const result = barcodeProductToEntry({
      product: soda,
      serving: soda.servings[1]!,
      quantityText: '1',
      mealType: 'snack',
      dateKey: '2026-12-24',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.entry.calories).toBe(42)
    expect(result.entry.carbGrams).toBe(10.6)
    expect(result.entry.serving).toContain('ml')
  })

  it('refuses incomplete nutrition instead of treating missing values as zero', () => {
    expect(canLogBarcodeProduct(incomplete)).toBe(false)
    expect(
      barcodeProductToEntry({
        product: incomplete,
        serving: { id: 'serving', label: '1 serving', amount: 1, unit: 'serving' },
        quantityText: '1',
        mealType: 'breakfast',
        dateKey: '2026-12-24',
      }),
    ).toMatchObject({
      ok: false,
      errors: { nutrition: 'This product does not have complete nutrition to log.' },
    })
  })

  it('rejects invalid quantities and missing servings', () => {
    expect(
      barcodeProductToEntry({
        product: chips,
        serving: chips.servings[0]!,
        quantityText: '0',
        mealType: 'dinner',
        dateKey: '2026-12-24',
      }).ok,
    ).toBe(false)
  })
})

describe('barcodeManualFormValues', () => {
  it('prefills reliable product fields and leaves missing nutrition blank', () => {
    expect(barcodeManualFormValues(incomplete, 'dinner')).toMatchObject({
      mealType: 'dinner',
      name: "Mystery snack (Lay's)",
      calories: '',
      proteinGrams: '',
      carbGrams: '',
      fatGrams: '',
    })
  })
})

describe('barcode diary assignment', () => {
  it('updates daily totals for the chosen previous date without changing other days', () => {
    const logged = barcodeProductToEntry({
      product: chips,
      serving: chips.servings[0]!,
      quantityText: '1',
      mealType: 'breakfast',
      dateKey: '2026-12-20',
    })
    expect(logged.ok).toBe(true)
    if (!logged.ok) return
    const entries = [
      createFoodEntry({
        date: '2026-12-24',
        mealType: 'lunch',
        name: 'Existing meal',
        calories: 100,
        proteinGrams: 10,
        carbGrams: 10,
        fatGrams: 2,
      }),
      createFoodEntry(logged.entry),
    ]
    expect(sumDailyTotals(entriesForDate(entries, '2026-12-20')).calories).toBe(160)
    expect(sumDailyTotals(entriesForDate(entries, '2026-12-24')).calories).toBe(100)
  })
})
