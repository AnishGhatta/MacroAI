import { describe, expect, it } from 'vitest'
import { parsePhotoMealModelOutput, parsePhotoMealRequestBody } from './mealPhotoSchema.ts'

const estimatedBanana = {
  name: 'banana',
  quantity: 1,
  unit: 'banana',
  quantitySpecified: false,
  quantityEstimated: true,
  preparation: null,
  brand: null,
  needsClarification: false,
  clarification: null,
}

const unresolvedRice = {
  name: 'rice',
  quantity: null,
  unit: null,
  quantitySpecified: false,
  quantityEstimated: false,
  preparation: 'cooked',
  brand: null,
  needsClarification: true,
  clarification: 'The rice portion is not clear from the photo.',
}

describe('parsePhotoMealRequestBody', () => {
  it('accepts a single image field', () => {
    expect(parsePhotoMealRequestBody({ image: '  abc  ' })).toBe('abc')
  })

  it('rejects missing images, extra fields, and multiple images', () => {
    expect(parsePhotoMealRequestBody({})).toBeNull()
    expect(parsePhotoMealRequestBody({ image: 'abc', extra: true })).toBeNull()
    expect(parsePhotoMealRequestBody({ images: ['abc'] })).toBeNull()
    expect(parsePhotoMealRequestBody({ image: ['abc'] })).toBeNull()
  })
})

describe('parsePhotoMealModelOutput', () => {
  it('accepts estimated portions without treating them as user-specified', () => {
    const parsed = parsePhotoMealModelOutput({
      notFood: false,
      needsClarification: false,
      clarification: null,
      foods: [estimatedBanana],
    })
    expect(parsed?.foods[0]?.quantitySpecified).toBe(false)
    expect(parsed?.foods[0]?.quantityEstimated).toBe(true)
    expect(parsed?.needsClarification).toBe(true)
  })

  it('keeps unresolved and ambiguous portions explicit', () => {
    const parsed = parsePhotoMealModelOutput({
      notFood: false,
      needsClarification: true,
      clarification: 'The rice portion is not clear from the photo.',
      foods: [unresolvedRice],
    })
    expect(parsed?.foods[0]?.quantity).toBeNull()
    expect(parsed?.foods[0]?.quantityEstimated).toBe(false)
    expect(parsed?.needsClarification).toBe(true)
  })

  it('rejects user-specified quantities, nutrition fields, and malformed items', () => {
    expect(
      parsePhotoMealModelOutput({
        notFood: false,
        needsClarification: false,
        clarification: null,
        foods: [{ ...estimatedBanana, quantitySpecified: true }],
      }),
    ).toBeNull()

    expect(
      parsePhotoMealModelOutput({
        notFood: false,
        needsClarification: false,
        clarification: null,
        foods: [{ ...estimatedBanana, calories: 105 }],
      }),
    ).toBeNull()

    expect(
      parsePhotoMealModelOutput({
        notFood: false,
        needsClarification: true,
        clarification: 'Need a portion.',
        foods: [{ ...unresolvedRice, quantity: 1, unit: 'cup' }],
      }),
    ).toBeNull()
  })
})
