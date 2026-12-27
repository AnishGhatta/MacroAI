import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeMealPhoto, parsePhotoMealResponse } from './client.ts'
import { MealPhotoError } from './errors.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const photoMeal = {
  foods: [
    {
      name: 'grilled chicken',
      quantity: 1,
      unit: 'breast',
      quantitySpecified: false,
      quantityEstimated: true,
      preparation: 'grilled',
      brand: null,
      needsClarification: false,
      clarification: null,
    },
    {
      name: 'rice',
      quantity: null,
      unit: null,
      quantitySpecified: false,
      quantityEstimated: false,
      preparation: null,
      brand: null,
      needsClarification: true,
      clarification: 'The amount of rice is unclear.',
    },
  ],
  needsClarification: true,
  clarification: 'Photo portions are estimates and need review before logging.',
}

const image = 'data:image/jpeg;base64,abc123'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('parsePhotoMealResponse', () => {
  it('preserves estimated and unresolved photo portions', () => {
    const parsed = parsePhotoMealResponse(photoMeal)
    expect(parsed?.foods[0]).toMatchObject({
      name: 'grilled chicken',
      quantity: 1,
      unit: 'breast',
      quantitySpecified: false,
      quantityEstimated: true,
    })
    expect(parsed?.foods[1]).toMatchObject({
      name: 'rice',
      quantity: null,
      quantitySpecified: false,
      quantityEstimated: false,
      needsClarification: true,
    })
  })

  it('rejects user-specified quantities and malformed payloads', () => {
    expect(
      parsePhotoMealResponse({
        ...photoMeal,
        foods: [{ ...photoMeal.foods[0], quantitySpecified: true }],
      }),
    ).toBeNull()
    expect(parsePhotoMealResponse({ foods: [] })).toBeNull()
  })
})

describe('analyzeMealPhoto', () => {
  it('posts one image and returns identified foods', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, photoMeal))
    vi.stubGlobal('fetch', fetchMock)

    const result = await analyzeMealPhoto(image)
    expect(result.foods).toHaveLength(2)
    expect(result.foods[0]?.quantitySpecified).toBe(false)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/analyze-meal-photo',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ image }),
      }),
    )
  })

  it('maps photo, configuration, timeout, and rate-limit failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(422, { error: 'not_food' })))
    await expect(analyzeMealPhoto(image)).rejects.toMatchObject({ code: 'not_food' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(503, { error: 'unconfigured' })))
    await expect(analyzeMealPhoto(image)).rejects.toMatchObject({ code: 'unconfigured' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(504, { error: 'timeout' })))
    await expect(analyzeMealPhoto(image)).rejects.toMatchObject({ code: 'timeout' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate_limited' })))
    await expect(analyzeMealPhoto(image)).rejects.toMatchObject({ code: 'rate_limited' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(415, { error: 'unsupported_format' })))
    await expect(analyzeMealPhoto(image)).rejects.toMatchObject({ code: 'unsupported_format' })
  })

  it('rejects invalid images without calling the API', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(analyzeMealPhoto('not-an-image')).rejects.toBeInstanceOf(MealPhotoError)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
