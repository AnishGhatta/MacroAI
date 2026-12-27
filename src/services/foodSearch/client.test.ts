import { afterEach, describe, expect, it, vi } from 'vitest'
import { getFoodDetails, searchFoods } from './client.ts'
import { FoodSearchError } from './errors.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const banana = {
  fdcId: 2709224,
  description: 'Banana, raw',
  dataType: 'Survey (FNDDS)',
  foodNutrients: [
    { nutrientId: 1008, nutrientName: 'Energy', unitName: 'KCAL', value: 97 },
    { nutrientId: 1003, nutrientName: 'Protein', unitName: 'G', value: 0.74 },
    { nutrientId: 1004, nutrientName: 'Total lipid (fat)', unitName: 'G', value: 0.28 },
    { nutrientId: 1005, nutrientName: 'Carbohydrate, by difference', unitName: 'G', value: 22.71 },
  ],
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('searchFoods', () => {
  it('normalizes a successful search payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { foods: [banana] }))
    vi.stubGlobal('fetch', fetchMock)
    const results = await searchFoods('  banana  ')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/foods/search?q=banana',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'X-MacroAI-Request': '1' }),
      }),
    )
    expect(results).toHaveLength(1)
    expect(results[0]?.name).toBe('Banana, raw')
  })

  it('can request generic USDA records for meal matching', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { foods: [banana] }))
    vi.stubGlobal('fetch', fetchMock)
    await searchFoods('whole milk', { generic: true })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/foods/search?q=whole%20milk&generic=1',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ 'X-MacroAI-Request': '1' }),
      }),
    )
  })

  it('does not call the API for a one-letter query', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(await searchFoods('a')).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps a local or upstream rate limit without inventing foods', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate_limited' })))
    await expect(searchFoods('banana')).rejects.toMatchObject({
      name: 'FoodSearchError',
      code: 'rate_limited',
    })
  })

  it('maps a missing API key to unconfigured', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(503, { error: 'unconfigured' })))
    await expect(searchFoods('banana')).rejects.toMatchObject({
      name: 'FoodSearchError',
      code: 'unconfigured',
    })
  })

  it('maps a network failure without inventing foods', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(searchFoods('banana')).rejects.toBeInstanceOf(FoodSearchError)
  })

  it('treats a valid empty foods array as no matches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { foods: [] })))
    await expect(searchFoods('banana')).resolves.toEqual([])
  })

  it('keeps valid rows when a successful payload also contains malformed foods', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          foods: [banana, { fdcId: 1, description: 'Mystery', foodNutrients: [] }, null],
        }),
      ),
    )
    const results = await searchFoods('banana')
    expect(results.map((food) => food.id)).toEqual(['2709224'])
  })

  it('rejects non-JSON HTTP 200 search responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html>nope</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    )
    await expect(searchFoods('banana')).rejects.toMatchObject({
      name: 'FoodSearchError',
      code: 'invalid',
    })
  })

  it('rejects HTTP 200 search payloads with a missing or non-array foods property', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { totalHits: 0 })))
    await expect(searchFoods('banana')).rejects.toMatchObject({ code: 'invalid' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { foods: 'nope' })))
    await expect(searchFoods('banana')).rejects.toMatchObject({ code: 'invalid' })
  })
})

describe('getFoodDetails', () => {
  it('returns a normalized food and rejects incomplete nutrition', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, banana)))
    const food = await getFoodDetails('2709224')
    expect(food.id).toBe('2709224')

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(200, { fdcId: 1, description: 'X', foodNutrients: [] })),
    )
    await expect(getFoodDetails('1')).rejects.toMatchObject({ code: 'invalid' })
  })

  it('maps an aborted details request without treating it as a provider failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
    )
    await expect(getFoodDetails('2709224', { signal: AbortSignal.abort() })).rejects.toMatchObject({
      code: 'aborted',
    })
  })
})
