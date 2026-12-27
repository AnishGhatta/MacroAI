import { describe, expect, it } from 'vitest'
import { parseMealModelOutput, parseMealRequestBody } from './mealParseSchema.ts'

const boiledEggs = {
  name: 'boiled eggs',
  quantity: 3,
  unit: 'egg',
  quantitySpecified: true,
  preparation: 'boiled',
  brand: null,
  needsClarification: false,
  clarification: null,
}

const banana = {
  name: 'banana',
  quantity: 1,
  unit: 'banana',
  quantitySpecified: true,
  preparation: null,
  brand: null,
  needsClarification: false,
  clarification: null,
}

describe('parseMealRequestBody', () => {
  it('accepts a trimmed meal description', () => {
    expect(parseMealRequestBody({ description: '  I ate 3 boiled eggs and a banana.  ' })).toBe(
      'I ate 3 boiled eggs and a banana.',
    )
  })

  it('rejects empty, oversized, and unexpected fields', () => {
    expect(parseMealRequestBody({ description: ' ' })).toBeNull()
    expect(parseMealRequestBody({ description: 'a'.repeat(501) })).toBeNull()
    expect(parseMealRequestBody({ description: 'toast', calories: 200 })).toBeNull()
  })
})

describe('parseMealModelOutput', () => {
  it('accepts multiple foods with explicit quantities', () => {
    const parsed = parseMealModelOutput({
      notFood: false,
      needsClarification: false,
      clarification: null,
      foods: [boiledEggs, banana],
    })
    expect(parsed?.foods).toHaveLength(2)
    expect(parsed?.foods[0]?.quantity).toBe(3)
    expect(parsed?.foods[1]?.name).toBe('banana')
  })

  it('keeps unspecified portions explicit', () => {
    const parsed = parseMealModelOutput({
      notFood: false,
      needsClarification: true,
      clarification: 'How large was the bowl of pasta?',
      foods: [
        {
          name: 'pasta',
          quantity: null,
          unit: 'bowl',
          quantitySpecified: false,
          preparation: null,
          brand: null,
          needsClarification: true,
          clarification: 'How large was the bowl of pasta?',
        },
      ],
    })
    expect(parsed?.foods[0]?.quantity).toBeNull()
    expect(parsed?.foods[0]?.quantitySpecified).toBe(false)
    expect(parsed?.needsClarification).toBe(true)
  })

  it('accepts a not-food result with no items', () => {
    expect(
      parseMealModelOutput({
        notFood: true,
        needsClarification: false,
        clarification: null,
        foods: [],
      }),
    ).toMatchObject({ notFood: true, foods: [] })
  })

  it('rejects invented quantities, nutrition fields, and malformed items', () => {
    expect(
      parseMealModelOutput({
        notFood: false,
        needsClarification: false,
        clarification: null,
        foods: [{ ...boiledEggs, quantitySpecified: false }],
      }),
    ).toBeNull()

    expect(
      parseMealModelOutput({
        notFood: false,
        needsClarification: false,
        clarification: null,
        foods: [{ ...banana, calories: 105 }],
      }),
    ).toBeNull()

    expect(
      parseMealModelOutput({
        notFood: false,
        needsClarification: false,
        clarification: null,
        foods: [{ name: 'toast' }],
      }),
    ).toBeNull()
  })
})
