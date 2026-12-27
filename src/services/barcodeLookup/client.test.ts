import { afterEach, describe, expect, it, vi } from 'vitest'
import { lookupBarcode, parseBarcodeLookupResponse } from './client.ts'
import { BarcodeLookupError } from './errors.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

const success = {
  status: 'complete',
  product: {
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
    servings: [{ id: 'serving', label: '1 portion (28.3 g)', amount: 1, unit: 'serving' }],
    defaultServingId: 'serving',
  },
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('parseBarcodeLookupResponse', () => {
  it('accepts a complete normalized product and rejects incomplete nutrition objects', () => {
    expect(parseBarcodeLookupResponse(success)?.product.name).toBe('Classic Potato Chips')
    expect(
      parseBarcodeLookupResponse({
        ...success,
        product: {
          ...success.product,
          nutrition: { ...success.product.nutrition, perServing: { calories: 160 } },
        },
      }),
    ).toBeNull()
  })
})

describe('lookupBarcode', () => {
  it('requests the local barcode endpoint and returns a validated product', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, success))
    vi.stubGlobal('fetch', fetchMock)
    const result = await lookupBarcode('028400090858')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/foods/barcode/028400090858',
      expect.objectContaining({ method: 'GET' }),
    )
    expect(result.product.brand).toBe("Lay's")
  })

  it('sends an explicit format hint and refuses an ambiguous 8-digit code', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, success))
    vi.stubGlobal('fetch', fetchMock)
    await lookupBarcode('96385074', { format: 'EAN-8' })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/foods/barcode/96385074?format=EAN-8',
      expect.objectContaining({ method: 'GET' }),
    )

    fetchMock.mockClear()
    await expect(lookupBarcode('00000055')).rejects.toMatchObject({ code: 'invalid' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not call the API for an invalid barcode', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(lookupBarcode('028400090859')).rejects.toMatchObject({
      name: 'BarcodeLookupError',
      code: 'invalid',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps not found, rate limit, timeout, and network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { error: 'not_found' })))
    await expect(lookupBarcode('0000000000000')).rejects.toMatchObject({ code: 'not_found' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate_limited' })))
    await expect(lookupBarcode('028400090858')).rejects.toMatchObject({ code: 'rate_limited' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(504, { error: 'timeout' })))
    await expect(lookupBarcode('028400090858')).rejects.toMatchObject({ code: 'timeout' })

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(lookupBarcode('028400090858')).rejects.toBeInstanceOf(BarcodeLookupError)
  })

  it('treats an aborted lookup as cancelled', async () => {
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('aborted')
            error.name = 'AbortError'
            reject(error)
          })
        })
      }),
    )
    const pending = lookupBarcode('028400090858', { signal: controller.signal })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ code: 'aborted' })
  })
})
