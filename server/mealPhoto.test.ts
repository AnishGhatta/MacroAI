import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeMealPhoto, createMealPhotoMiddleware } from './mealPhoto.ts'
import { validateMealPhotoImage } from './mealPhotoImage.ts'

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function pngPhoto(): string {
  const bytes = Buffer.from(PNG_1X1.split(',')[1] ?? '', 'base64')
  bytes.writeUInt32BE(64, 16)
  bytes.writeUInt32BE(48, 20)
  return `data:image/png;base64,${bytes.toString('base64')}`
}

const PNG_PHOTO = pngPhoto()

const bananaMeal = {
  notFood: false,
  needsClarification: false,
  clarification: null,
  foods: [
    {
      name: 'banana',
      quantity: 1,
      unit: 'banana',
      quantitySpecified: false,
      quantityEstimated: true,
      preparation: null,
      brand: null,
      needsClarification: false,
      clarification: null,
    },
  ],
}

const plateMeal = {
  notFood: false,
  needsClarification: true,
  clarification: 'Photo portions are estimates and need review before logging.',
  foods: [
    {
      name: 'chicken breast',
      quantity: 1,
      unit: 'piece',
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
      preparation: 'cooked',
      brand: null,
      needsClarification: true,
      clarification: 'The rice portion is not clear from the photo.',
    },
  ],
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function openaiSuccess(parsed: unknown): Response {
  return jsonResponse(200, {
    status: 'completed',
    output: [
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: JSON.stringify(parsed) }],
      },
    ],
    usage: { input_tokens: 220, output_tokens: 60, total_tokens: 280 },
  })
}

async function withServer(
  middleware: ReturnType<typeof createMealPhotoMiddleware>,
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

async function postPhoto(
  baseUrl: string,
  body: unknown,
  headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-MacroAI-Request': '1',
  },
): Promise<Response> {
  return fetch(`${baseUrl}/api/ai/analyze-meal-photo`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('analyzeMealPhoto', () => {
  it('requests strict structured output and keeps portions estimated', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(openaiSuccess(bananaMeal))
    const photo = validateMealPhotoImage(PNG_PHOTO)
    const result = await analyzeMealPhoto('test-openai-key', photo, { fetchImpl })

    expect(result.meal.foods[0]?.quantitySpecified).toBe(false)
    expect(result.meal.foods[0]?.quantityEstimated).toBe(true)
    expect(result.usage).toEqual({ inputTokens: 220, outputTokens: 60, totalTokens: 280 })

    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit]
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(payload.model).toBe('gpt-6-luna')
    expect(payload.store).toBe(false)
    expect(payload.text).toMatchObject({
      format: { type: 'json_schema', name: 'analyzed_meal_photo', strict: true },
    })
    expect(JSON.stringify(payload)).toContain('input_image')
    expect(String(init.headers && (init.headers as Record<string, string>).Authorization)).toContain(
      'Bearer test-openai-key',
    )
  })

  it('rejects malformed model output and nutrition fields', async () => {
    const photo = validateMealPhotoImage(PNG_PHOTO)
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, {
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'output_text', text: '{not json' }] }],
        }),
      )
      .mockResolvedValueOnce(
        openaiSuccess({
          ...bananaMeal,
          foods: [{ ...bananaMeal.foods[0], calories: 105 }],
        }),
      )

    await expect(analyzeMealPhoto('test-openai-key', photo, { fetchImpl })).rejects.toMatchObject({
      code: 'invalid_model_output',
    })
    await expect(analyzeMealPhoto('test-openai-key', photo, { fetchImpl })).rejects.toMatchObject({
      code: 'invalid_model_output',
    })
  })
})

describe('POST /api/ai/analyze-meal-photo', () => {
  it('returns estimated foods for a valid meal photo', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(openaiSuccess(plateMeal))
    const middleware = createMealPhotoMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      const body = (await response.json()) as { foods: unknown[]; usage?: unknown }
      expect(response.status).toBe(200)
      expect(body.foods).toHaveLength(2)
      expect(body.usage).toBeUndefined()
      expect(JSON.stringify(body)).not.toContain('test-openai-key')
      expect(JSON.stringify(body)).not.toContain(PNG_PHOTO)
    })
  })

  it('rejects missing, invalid, unsupported, and oversized images', async () => {
    const fetchImpl = vi.fn()
    const middleware = createMealPhotoMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      expect((await postPhoto(baseUrl, {})).status).toBe(400)
      expect((await postPhoto(baseUrl, { image: 'not-an-image' })).status).toBe(400)
      expect(
        (await postPhoto(baseUrl, { image: Buffer.from('GIF89a............').toString('base64') }))
          .status,
      ).toBe(415)
      expect((await postPhoto(baseUrl, { images: [PNG_PHOTO] })).status).toBe(400)
      expect((await postPhoto(baseUrl, 'x'.repeat(6 * 1024 * 1024 + 10))).status).toBe(413)
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('returns 422 for non-food images', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      openaiSuccess({
        notFood: true,
        needsClarification: false,
        clarification: null,
        foods: [],
      }),
    )
    const middleware = createMealPhotoMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      expect(response.status).toBe(422)
      await expect(response.json()).resolves.toMatchObject({ error: 'not_food' })
    })
  })

  it('returns 503 when the API key is missing', async () => {
    const fetchImpl = vi.fn()
    const middleware = createMealPhotoMiddleware({ apiKey: '', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      expect(response.status).toBe(503)
      await expect(response.json()).resolves.toMatchObject({ error: 'unconfigured' })
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('maps timeouts, rate limits, and upstream failures to safe errors', async () => {
    const timeoutFetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    const timeoutMiddleware = createMealPhotoMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: timeoutFetch,
      timeoutMs: 20,
    })

    await withServer(timeoutMiddleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toMatchObject({ error: 'timeout' })
    })

    const limitedMiddleware = createMealPhotoMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate' })),
    })
    await withServer(limitedMiddleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      expect(response.status).toBe(429)
    })

    const upstreamMiddleware = createMealPhotoMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: vi.fn().mockResolvedValue(jsonResponse(500, { error: 'secret-upstream' })),
    })
    await withServer(upstreamMiddleware, async (baseUrl) => {
      const response = await postPhoto(baseUrl, { image: PNG_PHOTO })
      const body = await response.json()
      expect(response.status).toBe(502)
      expect(body).toMatchObject({ error: 'upstream' })
      expect(JSON.stringify(body)).not.toContain('secret-upstream')
    })
  })

  it('aborts the OpenAI photo request when the client disconnects', async () => {
    let upstreamAborted = false
    const fetchImpl = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          upstreamAborted = true
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    const middleware = createMealPhotoMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const controller = new AbortController()
      const pending = fetch(`${baseUrl}/api/ai/analyze-meal-photo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-MacroAI-Request': '1' },
        body: JSON.stringify({ image: PNG_PHOTO }),
        signal: controller.signal,
      })
      await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled())
      controller.abort()
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
      await vi.waitFor(() => expect(upstreamAborted).toBe(true))
    })
  })
})
