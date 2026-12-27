import { describe, expect, it } from 'vitest'
import { parseBarcode } from '../src/utils/barcode.ts'
import { normalizeOffProduct } from './barcodeNormalize.ts'

function requested(code: string) {
  const parsed = parseBarcode(code)
  if (!parsed.ok) throw new Error(`Expected valid barcode ${code}`)
  return parsed.value
}

const chips = {
  status: 'success',
  result: { id: 'product_found' },
  code: '0028400090858',
  product: {
    code: '0028400090858',
    product_name: 'Classic Potato Chips',
    brands: "Lay's",
    serving_size: '1 portion (28.3 g)',
    serving_quantity: 28.3,
    serving_quantity_unit: 'g',
    nutrition_data_per: '100g',
    product_quantity: 28.3,
    product_quantity_unit: 'g',
    nutriments: {
      'energy-kcal_100g': 565.37,
      'energy-kj_100g': 2356.89,
      proteins_100g: 7.07,
      carbohydrates_100g: 53,
      fat_100g: 35.34,
      'energy-kcal_serving': 160,
      proteins_serving: 2,
      carbohydrates_serving: 15,
      fat_serving: 10,
    },
  },
}

describe('normalizeOffProduct', () => {
  it('normalizes per-100-gram and per-serving nutrition for a packaged snack', () => {
    const result = normalizeOffProduct(chips, requested('028400090858'))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product).toMatchObject({
      barcode: '028400090858',
      name: 'Classic Potato Chips',
      brand: "Lay's",
      status: 'complete',
      labeledBasis: '100g',
    })
    expect(result.product.nutrition.perServing?.calories).toBe(160)
    expect(result.product.nutrition.per100g?.fatGrams).toBe(35.34)
    expect(result.product.servings.map((serving) => serving.id)).toContain('serving')
  })

  it('keeps beverage nutrition on a per-100-milliliter basis', () => {
    const result = normalizeOffProduct(
      {
        status: 'success',
        result: { id: 'product_found' },
        product: {
          code: '0049000006346',
          product_name: 'Coca-Cola',
          brands: 'Coca-Cola',
          serving_size: '1 can (355 ml)',
          serving_quantity: '355',
          serving_quantity_unit: 'ml',
          nutrition_data_per: '100ml',
          nutriments: {
            'energy-kcal_100g': 42,
            proteins_100g: 0,
            carbohydrates_100g: 10.6,
            fat_100g: 0,
            'energy-kcal_serving': 140,
            proteins_serving: 0,
            carbohydrates_serving: 39,
            fat_serving: 0,
          },
        },
      },
      requested('049000006346'),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product.labeledBasis).toBe('100ml')
    expect(result.product.nutrition.per100ml?.calories).toBe(42)
    expect(result.product.nutrition.per100g).toBeNull()
    expect(result.product.servingUnit).toBe('ml')
  })

  it('converts kilojoules to kilocalories and never treats kJ as kcal', () => {
    const result = normalizeOffProduct(
      {
        status: 'success',
        result: { id: 'product_found' },
        product: {
          code: '3017620422003',
          product_name: 'Nutella',
          nutrition_data_per: '100g',
          nutriments: {
            energy_100g: 2252,
            'energy-kj_100g': 2252,
            proteins_100g: 6.3,
            carbohydrates_100g: 57.5,
            fat_100g: 30.9,
          },
        },
      },
      requested('3017620422003'),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product.nutrition.per100g?.calories).toBeCloseTo(2252 / 4.184, 5)
    expect(result.product.nutrition.per100g?.calories).not.toBe(2252)
  })

  it('returns an incomplete product when nutrients or serving data are missing', () => {
    const result = normalizeOffProduct(
      {
        status: 'success',
        result: { id: 'product_found' },
        product: {
          code: '3017620422003',
          product_name: 'Nutella',
          nutrition_data_per: '100g',
          serving_quantity_unit: 'g',
          nutriments: {
            'energy-kcal_100g': 539,
            proteins_100g: 6.3,
            fat_100g: 30.9,
          },
        },
      },
      requested('3017620422003'),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product.status).toBe('incomplete')
    expect(result.product.incompleteReasons).toEqual(
      expect.arrayContaining(['missing_nutrition', 'missing_serving']),
    )
    expect(result.product.nutrition.per100g).toBeNull()
  })

  it('rejects a mismatched returned barcode', () => {
    const result = normalizeOffProduct(chips, requested('3017620422003'))
    expect(result).toEqual({ ok: false, reason: 'mismatch' })
  })

  it('replaces garbled or noisy serving labels with structured quantities', () => {
    const result = normalizeOffProduct(
      {
        status: 'success',
        result: { id: 'product_found' },
        product: {
          code: '0016000275263',
          product_name: 'Cheerios',
          brands: 'General Mills',
          serving_size: '1.01 /2 cup (39 g)',
          serving_quantity: 39,
          serving_quantity_unit: 'g',
          nutrition_data_per: '100g',
          product_quantity: 252.3107558125,
          product_quantity_unit: 'g',
          nutriments: {
            'energy-kcal_100g': 358.97,
            proteins_100g: 12.82,
            carbohydrates_100g: 74.36,
            fat_100g: 6.41,
            'energy-kcal_serving': 140,
            proteins_serving: 5,
            carbohydrates_serving: 29,
            fat_serving: 2.5,
          },
        },
      },
      requested('016000275263'),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product.servingDescription).toBe('1 serving (39 g)')
    expect(result.product.servings.map((serving) => serving.label)).toEqual(
      expect.arrayContaining(['1 serving (39 g)', '39 g', '100 g', '1 package (252.31 g)']),
    )
    expect(result.product.incompleteReasons).toContain('ambiguous_serving')
    expect(result.product.status).toBe('complete')
  })

  it('does not treat package weight as a serving when serving data is absent', () => {
    const result = normalizeOffProduct(
      {
        status: 'success',
        result: { id: 'product_found' },
        product: {
          code: '3017620422003',
          product_name: 'Nutella',
          nutrition_data_per: '100g',
          product_quantity: 400,
          product_quantity_unit: 'g',
          nutriments: {
            'energy-kcal_100g': 539,
            proteins_100g: 6.3,
            carbohydrates_100g: 57.5,
            fat_100g: 30.9,
          },
        },
      },
      requested('3017620422003'),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.product.servings.some((serving) => serving.id === 'serving')).toBe(false)
    expect(result.product.servings.some((serving) => serving.unit === 'g' && serving.amount === 400)).toBe(
      true,
    )
    expect(result.product.incompleteReasons).toContain('missing_serving')
  })
})
