import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseMealDescription, parseMealResponse } from './client.ts'
import { MealParseError } from './errors.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const parsedMeal = {
  foods: [
    {
      name: 'eggs',
      quantity: 3,
      unit: null,
      quantitySpecified: true,
      preparation: 'boiled',
      brand: null,
      needsClarification: false,
      clarification: null,
    },
    {
      name: 'banana',
      quantity: 1,
      unit: null,
      quantitySpecified: true,
      preparation: null,
      brand: null,
      needsClarification: false,
      clarification: null,
    },
  ],
  needsClarification: false,
  clarification: null,
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('parseMealResponse', () => {
  it('accepts a structured meal with multiple foods', () => {
    expect(parseMealResponse(parsedMeal)?.foods).toHaveLength(2)
  })

  it('rejects empty or malformed payloads', () => {
    expect(parseMealResponse({ foods: [] })).toBeNull()
    expect(parseMealResponse({ foods: [{ name: 'eggs' }] })).toBeNull()
  })
})

describe('parseMealDescription', () => {
  it('posts the trimmed description and returns parsed foods', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, parsedMeal))
    vi.stubGlobal('fetch', fetchMock)

    const result = await parseMealDescription('  I ate 3 boiled eggs and a banana.  ')
    expect(result.foods[0]?.name).toBe('eggs')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/parse-meal',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ description: 'I ate 3 boiled eggs and a banana.' }),
      }),
    )
  })

  it('maps non-food, configuration, timeout, and rate-limit failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(422, { error: 'not_food' })))
    await expect(parseMealDescription('What is the weather?')).rejects.toMatchObject({
      code: 'not_food',
    })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(503, { error: 'unconfigured' })))
    await expect(parseMealDescription('A banana.')).rejects.toMatchObject({ code: 'unconfigured' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(504, { error: 'timeout' })))
    await expect(parseMealDescription('A banana.')).rejects.toMatchObject({ code: 'timeout' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate_limited' })))
    await expect(parseMealDescription('A banana.')).rejects.toMatchObject({ code: 'rate_limited' })
  })

  it('rejects empty descriptions without calling the API', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(parseMealDescription(' ')).rejects.toBeInstanceOf(MealParseError)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
