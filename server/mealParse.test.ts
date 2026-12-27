import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LOCAL_API_TEST_HEADERS } from './localApiTest.ts'
import { createMealParseMiddleware, parseMealDescription } from './mealParse.ts'

const eggsAndBanana = {
  notFood: false,
  needsClarification: false,
  clarification: null,
  foods: [
    {
      name: 'boiled eggs',
      quantity: 3,
      unit: 'egg',
      quantitySpecified: true,
      preparation: 'boiled',
      brand: null,
      needsClarification: false,
      clarification: null,
    },
    {
      name: 'banana',
      quantity: 1,
      unit: 'banana',
      quantitySpecified: true,
      preparation: null,
      brand: null,
      needsClarification: false,
      clarification: null,
    },
  ],
}

const unspecifiedPasta = {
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
    usage: { input_tokens: 80, output_tokens: 40, total_tokens: 120 },
  })
}

async function withServer(
  middleware: ReturnType<typeof createMealParseMiddleware>,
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

async function postMeal(
  baseUrl: string,
  body: unknown,
  headers: Record<string, string> = { 'Content-Type': 'application/json', ...LOCAL_API_TEST_HEADERS },
): Promise<Response> {
  return fetch(`${baseUrl}/api/ai/parse-meal`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('parseMealDescription', () => {
  it('requests strict structured output and returns validated foods', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(openaiSuccess(eggsAndBanana))
    const result = await parseMealDescription('test-openai-key', 'I ate 3 boiled eggs and a banana.', {
      fetchImpl,
    })

    expect(result.meal.foods).toHaveLength(2)
    expect(result.usage).toEqual({ inputTokens: 80, outputTokens: 40, totalTokens: 120 })

    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit]
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(payload.model).toBe('gpt-6-luna')
    expect(payload.store).toBe(false)
    expect(payload.reasoning).toEqual({ effort: 'low' })
    expect(payload.max_output_tokens).toBe(800)
    expect(payload.text).toMatchObject({
      format: { type: 'json_schema', name: 'parsed_meal', strict: true },
    })
    expect(String(init.headers && (init.headers as Record<string, string>).Authorization)).toContain(
      'Bearer test-openai-key',
    )
  })

  it('keeps unspecified quantities null', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(openaiSuccess(unspecifiedPasta))
    const result = await parseMealDescription('test-openai-key', 'A bowl of pasta.', { fetchImpl })
    expect(result.meal.foods[0]?.quantity).toBeNull()
    expect(result.meal.needsClarification).toBe(true)
  })

  it('rejects malformed model output and nutrition fields', async () => {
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
          ...eggsAndBanana,
          foods: [{ ...eggsAndBanana.foods[0], calories: 210 }],
        }),
      )

    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl }),
    ).rejects.toMatchObject({ code: 'invalid_model_output' })
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl }),
    ).rejects.toMatchObject({ code: 'invalid_model_output' })
  })

  it('maps refusals, incomplete responses, timeouts, and upstream failures', async () => {
    const refusalFetch = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'no' }] }],
      }),
    )
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl: refusalFetch }),
    ).rejects.toMatchObject({ code: 'refused' })

    const incompleteFetch = vi.fn().mockResolvedValue(jsonResponse(200, { status: 'incomplete' }))
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl: incompleteFetch }),
    ).rejects.toMatchObject({ code: 'upstream' })

    const timeoutFetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl: timeoutFetch, timeoutMs: 20 }),
    ).rejects.toMatchObject({ code: 'timeout' })

    const upstreamFetch = vi.fn().mockResolvedValue(jsonResponse(500, { error: 'nope' }))
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl: upstreamFetch }),
    ).rejects.toMatchObject({ code: 'upstream' })

    const limitedFetch = vi.fn().mockResolvedValue(jsonResponse(429, { error: 'rate' }))
    await expect(
      parseMealDescription('test-openai-key', 'toast', { fetchImpl: limitedFetch }),
    ).rejects.toMatchObject({ code: 'rate_limited' })
  })
})

describe('POST /api/ai/parse-meal', () => {
  it('returns structured foods for a valid meal description', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(openaiSuccess(eggsAndBanana))
    const middleware = createMealParseMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postMeal(baseUrl, {
        description: 'I ate 3 boiled eggs and a banana.',
      })
      const body = (await response.json()) as { foods: unknown[]; usage?: unknown }
      expect(response.status).toBe(200)
      expect(body.foods).toHaveLength(2)
      expect(body.usage).toBeUndefined()
      expect(JSON.stringify(body)).not.toContain('test-openai-key')
    })
  })

  it('rejects empty, oversized, and non-JSON input', async () => {
    const fetchImpl = vi.fn()
    const middleware = createMealParseMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      expect((await postMeal(baseUrl, { description: ' ' })).status).toBe(400)
      expect((await postMeal(baseUrl, { description: 'a'.repeat(501) })).status).toBe(400)
      expect((await postMeal(baseUrl, { description: 'a'.repeat(3_000) })).status).toBe(413)
      expect((await postMeal(baseUrl, 'not-json')).status).toBe(400)
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('returns 422 for non-food model results', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      openaiSuccess({
        notFood: true,
        needsClarification: false,
        clarification: null,
        foods: [],
      }),
    )
    const middleware = createMealParseMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postMeal(baseUrl, { description: 'What is the weather today?' })
      expect(response.status).toBe(422)
      await expect(response.json()).resolves.toMatchObject({ error: 'not_food' })
    })
  })

  it('returns 503 when the API key is missing', async () => {
    const fetchImpl = vi.fn()
    const middleware = createMealParseMiddleware({ apiKey: '', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const response = await postMeal(baseUrl, { description: 'A banana.' })
      expect(response.status).toBe(503)
      await expect(response.json()).resolves.toMatchObject({ error: 'unconfigured' })
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('maps timeouts and upstream failures to safe errors', async () => {
    const timeoutFetch = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    const timeoutMiddleware = createMealParseMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: timeoutFetch,
      timeoutMs: 20,
    })

    await withServer(timeoutMiddleware, async (baseUrl) => {
      const response = await postMeal(baseUrl, { description: 'Two slices of toast with butter.' })
      expect(response.status).toBe(504)
      await expect(response.json()).resolves.toMatchObject({ error: 'timeout' })
    })

    const upstreamMiddleware = createMealParseMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: vi.fn().mockResolvedValue(jsonResponse(500, { error: 'secret-upstream' })),
    })
    await withServer(upstreamMiddleware, async (baseUrl) => {
      const response = await postMeal(baseUrl, { description: 'Two slices of toast with butter.' })
      const body = await response.json()
      expect(response.status).toBe(502)
      expect(body).toMatchObject({ error: 'upstream' })
      expect(JSON.stringify(body)).not.toContain('secret-upstream')
    })
  })

  it('rate-limits repeated and excessive requests', async () => {
    let now = 1_000
    const fetchImpl = vi.fn().mockImplementation(async () => openaiSuccess(eggsAndBanana))
    const middleware = createMealParseMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl,
      now: () => now,
      rateLimit: 2,
      rateWindowMs: 60_000,
    })

    await withServer(middleware, async (baseUrl) => {
      expect((await postMeal(baseUrl, { description: 'A banana.' })).status).toBe(200)
      expect((await postMeal(baseUrl, { description: 'A banana.' })).status).toBe(429)
      now += 4_000
      expect((await postMeal(baseUrl, { description: 'A cup of white rice.' })).status).toBe(200)
      now += 4_000
      expect((await postMeal(baseUrl, { description: 'Three boiled eggs.' })).status).toBe(429)
      expect(fetchImpl).toHaveBeenCalledTimes(2)
    })
  })

  it('rejects non-localhost clients and GET requests', async () => {
    const middleware = createMealParseMiddleware({
      apiKey: 'test-openai-key',
      fetchImpl: vi.fn(),
    })

    const forbidden = await new Promise<{ status: number; body: string }>((resolve) => {
      const req = {
        url: '/api/ai/parse-meal',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        socket: { remoteAddress: '8.8.8.8' },
      } as unknown as IncomingMessage
      const res = {
        statusCode: 200,
        headersSent: false,
        setHeader() {},
        end(body: string) {
          resolve({ status: this.statusCode, body })
        },
      } as unknown as ServerResponse
      middleware(req, res, () => {})
    })
    expect(forbidden.status).toBe(403)

    await withServer(middleware, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/ai/parse-meal`, {
        headers: LOCAL_API_TEST_HEADERS,
      })
      expect(response.status).toBe(405)
    })
  })

  it('rejects missing headers and cross-origin posts before calling OpenAI', async () => {
    const fetchImpl = vi.fn()
    const middleware = createMealParseMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const missing = await fetch(`${baseUrl}/api/ai/parse-meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'A banana.' }),
      })
      expect(missing.status).toBe(403)

      const crossOrigin = await postMeal(
        baseUrl,
        { description: 'A banana.' },
        {
          'Content-Type': 'application/json',
          ...LOCAL_API_TEST_HEADERS,
          Origin: 'https://evil.example',
        },
      )
      expect(crossOrigin.status).toBe(403)
      expect(fetchImpl).not.toHaveBeenCalled()
    })
  })

  it('aborts the OpenAI request when the client disconnects', async () => {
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
    const middleware = createMealParseMiddleware({ apiKey: 'test-openai-key', fetchImpl })

    await withServer(middleware, async (baseUrl) => {
      const controller = new AbortController()
      const pending = fetch(`${baseUrl}/api/ai/parse-meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...LOCAL_API_TEST_HEADERS },
        body: JSON.stringify({ description: 'Two slices of toast with butter.' }),
        signal: controller.signal,
      })
      await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled())
      controller.abort()
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
      await vi.waitFor(() => expect(upstreamAborted).toBe(true))
    })
  })
})
