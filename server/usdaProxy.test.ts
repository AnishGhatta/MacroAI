import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localApiFetch } from './localApiTest.ts'
import { createUsdaFoodMiddleware, type UsdaFoodMiddlewareOptions } from './usdaProxy.ts'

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

async function withUsdaServer(
  run: (baseUrl: string) => Promise<void>,
  options: UsdaFoodMiddlewareOptions | string = 'test-usda-key',
  host = '127.0.0.1',
): Promise<void> {
  const middleware = createUsdaFoodMiddleware(options)
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    middleware(req, res, () => {
      res.statusCode = 404
      res.end('next')
    })
  })
  server.listen(0, host)
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected a TCP address')
  }

  const hostname = host === '::1' ? '[::1]' : host
  try {
    await run(`http://${hostname}:${address.port}`)
  } finally {
    server.close()
    await once(server, 'close')
  }
}

function stubUsdaFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): void {
  const realFetch = globalThis.fetch
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('http://[::1]')) {
        return realFetch(input, init)
      }
      return Promise.resolve(handler(url, init))
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('USDA food middleware', () => {
  it('allows IPv4 loopback clients to search', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ foods: [banana] }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ foods: [{ fdcId: 2709224 }] })
    })
  })

  it('allows IPv6 loopback clients to search', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ foods: [banana] }), { status: 200 }))

    await withUsdaServer(
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
        expect(response.status).toBe(200)
      },
      'test-usda-key',
      '::1',
    )
  })

  it('rejects non-loopback clients before contacting USDA', async () => {
    const fetchImpl = vi.fn()
    const middleware = createUsdaFoodMiddleware({ apiKey: 'test-usda-key', fetchImpl })

    const forbidden = await new Promise<{ status: number; body: string }>((resolve) => {
      const req = {
        url: '/api/foods/search?q=banana',
        method: 'GET',
        headers: {},
        socket: { remoteAddress: '8.8.8.8' },
      } as unknown as IncomingMessage
      const res = {
        statusCode: 200,
        headersSent: false,
        writableEnded: false,
        destroyed: false,
        setHeader() {},
        on() {
          return this
        },
        off() {
          return this
        },
        end(body: string) {
          resolve({ status: this.statusCode, body })
        },
      } as unknown as ServerResponse
      middleware(req, res, () => {})
    })

    expect(forbidden.status).toBe(403)
    expect(JSON.parse(forbidden.body)).toMatchObject({ error: 'forbidden' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('forwards a valid search payload, including an empty foods array', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ foods: [] }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/search?q=zzzz`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ foods: [] })
    })
  })

  it('forwards valid search rows without rewriting the payload', async () => {
    stubUsdaFetch(
      () => new Response(JSON.stringify({ foods: [banana], totalHits: 1 }), { status: 200 }),
    )

    await withUsdaServer(async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({ foods: [{ fdcId: 2709224 }] })
    })
  })

  it('rejects non-JSON HTTP 200 search responses without exposing the upstream body', async () => {
    stubUsdaFetch(() => new Response('<html>secret-upstream</html>', { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
      const body = await response.json()
      expect(response.status).toBe(502)
      expect(body).toEqual({
        error: 'upstream',
        message: "The nutrition database returned data we can't use.",
      })
      expect(JSON.stringify(body)).not.toContain('secret-upstream')
    })
  })

  it('rejects HTTP 200 search payloads with a missing or non-array foods property', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ totalHits: 0 }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const missing = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
      expect(missing.status).toBe(502)
    })

    stubUsdaFetch(() => new Response(JSON.stringify({ foods: 'nope' }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const malformed = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
      expect(malformed.status).toBe(502)
    })
  })

  it('returns 503 when the API key is missing', async () => {
    const fetchImpl = vi.fn()
    await withUsdaServer(
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
        expect(response.status).toBe(503)
        await expect(response.json()).resolves.toMatchObject({ error: 'unconfigured' })
        expect(fetchImpl).not.toHaveBeenCalled()
      },
      { apiKey: '', fetchImpl },
    )
  })

  it('maps USDA timeouts to a sanitized unavailable response', async () => {
    const fetchImpl = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })

    await withUsdaServer(
      async (baseUrl) => {
        const response = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)
        expect(response.status).toBe(502)
        await expect(response.json()).resolves.toMatchObject({
          error: 'upstream',
          message: 'The nutrition database timed out.',
        })
      },
      { apiKey: 'test-usda-key', fetchImpl, timeoutMs: 20 },
    )
  })

  it('rate-limits excess requests and recovers after the window', async () => {
    let now = 1_000
    const fetchImpl = vi.fn().mockImplementation(
      async () => new Response(JSON.stringify({ foods: [banana] }), { status: 200 }),
    )

    await withUsdaServer(
      async (baseUrl) => {
        expect((await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)).status).toBe(200)
        expect((await localApiFetch(`${baseUrl}/api/foods/search?q=apple`)).status).toBe(200)
        const limited = await localApiFetch(`${baseUrl}/api/foods/search?q=oats`)
        expect(limited.status).toBe(429)
        await expect(limited.json()).resolves.toEqual({
          error: 'rate_limited',
          message: 'Too many food searches. Wait a moment and try again.',
        })
        expect(fetchImpl).toHaveBeenCalledTimes(2)

        now += 60_000
        expect((await localApiFetch(`${baseUrl}/api/foods/search?q=rice`)).status).toBe(200)
        expect(fetchImpl).toHaveBeenCalledTimes(3)
      },
      {
        apiKey: 'test-usda-key',
        fetchImpl,
        now: () => now,
        rateLimit: 2,
        rateWindowMs: 60_000,
      },
    )
  })

  it('still returns food details and leaves barcode paths for the next handler', async () => {
    stubUsdaFetch(
      () =>
        new Response(JSON.stringify({ fdcId: 2709224, description: 'Banana, raw' }), {
          status: 200,
        }),
    )

    await withUsdaServer(async (baseUrl) => {
      const details = await localApiFetch(`${baseUrl}/api/foods/2709224`)
      expect(details.status).toBe(200)
      expect(await details.json()).toMatchObject({ fdcId: 2709224 })

      const barcode = await localApiFetch(`${baseUrl}/api/foods/barcode/028400090858`)
      expect(barcode.status).toBe(404)
      expect(await barcode.text()).toBe('next')
    })
  })

  it('strips unused USDA search fields from successful responses', async () => {
    stubUsdaFetch(
      () =>
        new Response(JSON.stringify({ foods: [{ ...banana, ingredients: 'drop-me' }], totalHits: 9 }), {
          status: 200,
        }),
    )

    await withUsdaServer(async (baseUrl) => {
      const body = await (await localApiFetch(`${baseUrl}/api/foods/search?q=banana`)).json()
      expect(body).toEqual({
        foods: [
          {
            fdcId: 2709224,
            description: 'Banana, raw',
            dataType: 'Survey (FNDDS)',
            foodNutrients: banana.foodNutrients,
          },
        ],
      })
    })
  })

  it('rejects malformed USDA detail payloads', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ description: 'Missing id' }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const response = await localApiFetch(`${baseUrl}/api/foods/2709224`)
      expect(response.status).toBe(502)
      await expect(response.json()).resolves.toMatchObject({ error: 'upstream' })
    })
  })

  it('rejects missing request headers, invalid hosts, and cross-origin browsers', async () => {
    const fetchImpl = vi.fn()
    await withUsdaServer(
      async (baseUrl) => {
        const missingHeader = await fetch(`${baseUrl}/api/foods/search?q=banana`)
        expect(missingHeader.status).toBe(403)
        expect(fetchImpl).not.toHaveBeenCalled()

        const badHost = await new Promise<{ status: number }>((resolve) => {
          const req = {
            url: '/api/foods/search?q=banana',
            method: 'GET',
            headers: { host: 'evil.example', 'x-macroai-request': '1' },
            socket: { remoteAddress: '127.0.0.1' },
          } as unknown as IncomingMessage
          const res = {
            statusCode: 200,
            headersSent: false,
            writableEnded: false,
            destroyed: false,
            setHeader() {},
            on() {
              return this
            },
            off() {
              return this
            },
            end() {
              resolve({ status: this.statusCode })
            },
          } as unknown as ServerResponse
          createUsdaFoodMiddleware({ apiKey: 'test-usda-key', fetchImpl })(req, res, () => {})
        })
        expect(badHost.status).toBe(403)

        const badOrigin = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`, {
          headers: { Origin: 'https://evil.example' },
        })
        expect(badOrigin.status).toBe(403)

        const otherLocalOrigin = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`, {
          headers: { Origin: 'http://localhost:3000' },
        })
        expect(otherLocalOrigin.status).toBe(403)
        expect(fetchImpl).not.toHaveBeenCalled()
      },
      { apiKey: 'test-usda-key', fetchImpl },
    )
  })

  it('allows a matching same-origin request and rejects cross-origin preflight', async () => {
    stubUsdaFetch(() => new Response(JSON.stringify({ foods: [banana] }), { status: 200 }))

    await withUsdaServer(async (baseUrl) => {
      const origin = new URL(baseUrl).origin
      const allowed = await localApiFetch(`${baseUrl}/api/foods/search?q=banana`, {
        headers: { Origin: origin },
      })
      expect(allowed.status).toBe(200)
      expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(origin)
      expect(allowed.headers.get('X-Content-Type-Options')).toBe('nosniff')

      const preflight = await fetch(`${baseUrl}/api/foods/search?q=banana`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'x-macroai-request',
        },
      })
      expect(preflight.status).toBe(403)
      expect(preflight.headers.get('Access-Control-Allow-Origin')).toBeNull()

      const allowedPreflight = await fetch(`${baseUrl}/api/foods/search?q=banana`, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'x-macroai-request',
        },
      })
      expect(allowedPreflight.status).toBe(204)
      expect(allowedPreflight.headers.get('Access-Control-Allow-Origin')).toBe(origin)
    })
  })
})
