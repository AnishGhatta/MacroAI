import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBarcodeLookupMiddleware } from './barcodeLookup.ts'
import { localApiFetch } from './localApiTest.ts'
import { createUsdaFoodMiddleware } from './usdaProxy.ts'

function jsonResponse(status: number, body: unknown, url = 'https://world.openfoodfacts.org/api/v3/product/0028400090858'): Response {
  const response = new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
  Object.defineProperty(response, 'url', { value: url })
  return response
}

const chips = {
  status: 'success',
  result: { id: 'product_found' },
  product: {
    code: '0028400090858',
    product_name: 'Classic Potato Chips',
    brands: "Lay's",
    serving_size: '1 portion (28.3 g)',
    serving_quantity: 28.3,
    serving_quantity_unit: 'g',
    nutrition_data_per: '100g',
    nutriments: {
      'energy-kcal_100g': 565.37,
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

async function withServer(
  middleware: ReturnType<typeof createBarcodeLookupMiddleware> | ReturnType<typeof createUsdaFoodMiddleware>,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    middleware(req, res, () => {
      res.statusCode = 404
      res.end('next')
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected a TCP address')
  }

  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    server.close()
    await once(server, 'close')
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('barcode lookup middleware', () => {
  it('returns a normalized product for a valid barcode', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, chips))
    await withServer(createBarcodeLookupMiddleware({ fetchImpl }), async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
      const body = await response.json()
      expect(response.status).toBe(200)
      expect(body.product.name).toBe('Classic Potato Chips')
      expect(body.product.nutrition.perServing.calories).toBe(160)
      expect(fetchImpl).toHaveBeenCalledOnce()
      const requested = String(fetchImpl.mock.calls[0]?.[0])
      expect(requested).toContain('/api/v3/product/028400090858')
      expect(fetchImpl.mock.calls[0]?.[1]).toEqual(
        expect.objectContaining({
          headers: expect.objectContaining({
            'User-Agent': 'MacroAI/0.0.0 (https://github.com/AnishGhatta/MacroAI)',
          }),
        }),
      )
    })
  })

  it('uses an explicit format hint for an 8-digit lookup', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(404, { status: 'failure', result: { id: 'product_not_found' } }),
    )
    await withServer(createBarcodeLookupMiddleware({ fetchImpl }), async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/barcode/00000055?format=EAN-8`)
      expect(response.status).toBe(404)
      expect(String(fetchImpl.mock.calls[0]?.[0])).toContain('/api/v3/product/00000055')
    })
  })

  it('rejects invalid barcodes before calling the provider', async () => {
    const fetchImpl = vi.fn()
    await withServer(createBarcodeLookupMiddleware({ fetchImpl }), async (baseUrl) => {
      const invalid = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090859`)
      const unsupported = await localApiFetch(`${baseUrl}/api/foods/barcode/12345`)
      expect(invalid.status).toBe(400)
      expect(await invalid.json()).toMatchObject({ error: 'invalid' })
      expect(unsupported.status).toBe(400)
      expect(await unsupported.json()).toMatchObject({ error: 'unsupported' })
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('maps provider not-found, rate-limit, timeout, and malformed payloads', async () => {
    await withServer(
      createBarcodeLookupMiddleware({
        fetchImpl: vi.fn().mockResolvedValue(
          jsonResponse(404, { status: 'failure', result: { id: 'product_not_found' } }),
        ),
      }),
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/barcode/0000000000000`)
        expect(response.status).toBe(404)
      },
    )

    await withServer(
      createBarcodeLookupMiddleware({
        fetchImpl: vi.fn().mockResolvedValue(jsonResponse(429, { error: 'slow down' })),
      }),
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
        expect(response.status).toBe(429)
        expect(await response.json()).toMatchObject({ error: 'rate_limited' })
      },
    )

    await withServer(
      createBarcodeLookupMiddleware({
        timeoutMs: 5,
        fetchImpl: vi.fn().mockImplementation(
          (_url: string, init?: RequestInit) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener('abort', () => {
                const error = new Error('aborted')
                error.name = 'AbortError'
                reject(error)
              })
            }),
        ),
      }),
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
        expect(response.status).toBe(504)
        expect(await response.json()).toMatchObject({ error: 'timeout' })
      },
    )

    await withServer(
      createBarcodeLookupMiddleware({
        fetchImpl: vi.fn().mockResolvedValue(jsonResponse(200, { unexpected: true })),
      }),
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
        expect(response.status).toBe(502)
      },
    )
  })

  it('returns the requested barcode identity for a cached equivalent GTIN', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, chips))
    await withServer(createBarcodeLookupMiddleware({ fetchImpl }), async (baseUrl) => {
      const first = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
      const second = await localApiFetch(`${baseUrl}/api/foods/barcode/0028400090858`)
      expect(first.status).toBe(200)
      expect(second.status).toBe(200)
      expect(await first.json()).toMatchObject({
        product: { barcode: '028400090858', format: 'UPC-A' },
      })
      expect(await second.json()).toMatchObject({
        product: { barcode: '0028400090858', format: 'EAN-13', name: 'Classic Potato Chips' },
      })
      expect(fetchImpl).toHaveBeenCalledOnce()
    })
  })

  it('enforces the local barcode rate limit', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, chips))
    await withServer(
      createBarcodeLookupMiddleware({ fetchImpl, rateLimit: 1, rateWindowMs: 60_000 }),
      async (baseUrl) => {
        expect((await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)).status).toBe(200)
        const second = await localApiFetch(`${baseUrl}/api/foods/barcode/3017620422003`)
        expect(second.status).toBe(429)
      },
    )
  })
})

describe('USDA route compatibility', () => {
  it('leaves USDA detail routes in place and ignores barcode paths', async () => {
    const realFetch = globalThis.fetch
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
        return realFetch(input, init)
      }
      return Promise.resolve(
        new Response(JSON.stringify({ fdcId: 2709224, description: 'Banana, raw' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const usda = createUsdaFoodMiddleware('test-usda-key')
    const barcode = createBarcodeLookupMiddleware({
      fetchImpl: vi.fn().mockResolvedValue(jsonResponse(200, chips)),
    })

    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      usda(req, res, () => {
        barcode(req, res, () => {
          res.statusCode = 404
          res.end('next')
        })
      })
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') {
      server.close()
      throw new Error('Expected a TCP address')
    }

    try {
      const details = await localApiFetch(`http://127.0.0.1:${address.port}/api/foods/2709224`)
      expect(details.status).toBe(200)
      expect(await details.json()).toMatchObject({ fdcId: 2709224 })

      const lookup = await localApiFetch(`http://127.0.0.1:${address.port}/api/foods/barcode/028400090858`)
      expect(lookup.status).toBe(200)
      expect(await lookup.json()).toMatchObject({ product: { name: 'Classic Potato Chips' } })
    } finally {
      server.close()
      await once(server, 'close')
    }
  })
})
