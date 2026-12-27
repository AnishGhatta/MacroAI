import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect } from 'vite'
import { abortWhenClientDisconnects, guardLocalApiRequest } from './localApiGuard.ts'
import { sanitizeUsdaFood, sanitizeUsdaSearchPayload } from './usdaSanitize.ts'

const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1'
const SEARCH_MAX_LENGTH = 80
const USDA_TIMEOUT_MS = 10_000
/** Higher than AI limits: one meal match can issue several searches and detail lookups. */
const DEFAULT_RATE_LIMIT = 120
const DEFAULT_RATE_WINDOW_MS = 60_000

const SEARCH_BODY = {
  pageSize: 25,
  dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)', 'Branded'],
} as const

export interface UsdaFoodMiddlewareOptions {
  apiKey: string
  fetchImpl?: typeof fetch
  now?: () => number
  timeoutMs?: number
  rateLimit?: number
  rateWindowMs?: number
}

interface RateLimitState {
  hits: Map<string, number[]>
}

export function usdaApiKeyFromEnv(env: Record<string, string>): string {
  return (env.USDA_FDC_API_KEY ?? '').trim()
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function sendInvalidSearchPayload(res: ServerResponse): void {
  sendJson(res, 502, {
    error: 'upstream',
    message: 'The nutrition database returned data we can\'t use.',
  })
}

function clientKey(req: IncomingMessage): string {
  return req.socket.remoteAddress ?? 'unknown'
}

function pruneHits(timestamps: number[], now: number, windowMs: number): number[] {
  return timestamps.filter((stamp) => now - stamp < windowMs)
}

function pruneRateLimitState(state: RateLimitState, now: number, windowMs: number): void {
  for (const [key, stamps] of state.hits) {
    const next = pruneHits(stamps, now, windowMs)
    if (next.length === 0) state.hits.delete(key)
    else state.hits.set(key, next)
  }
}

function allowRequest(
  state: RateLimitState,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
): boolean {
  pruneRateLimitState(state, now, windowMs)
  const hits = state.hits.get(key) ?? []
  if (hits.length >= limit) return false
  hits.push(now)
  state.hits.set(key, hits)
  return true
}

function parseFoodsPath(url: string):
  | { kind: 'search'; query: string; generic: boolean }
  | { kind: 'details'; id: string }
  | { kind: 'invalid' }
  | null {
  let parsed: URL
  try {
    parsed = new URL(url, 'http://macroai.local')
  } catch {
    return { kind: 'invalid' }
  }

  if (parsed.pathname === '/api/foods/search') {
    const query = parsed.searchParams.get('q')?.trim() ?? ''
    const generic = parsed.searchParams.get('generic') === '1'
    return { kind: 'search', query, generic }
  }

  if (parsed.pathname.startsWith('/api/foods/barcode')) return null

  const details = /^\/api\/foods\/(\d+)$/.exec(parsed.pathname)
  if (details?.[1]) return { kind: 'details', id: details[1] }
  if (parsed.pathname.startsWith('/api/foods')) return { kind: 'invalid' }
  return null
}

async function usdaFetch(
  fetchImpl: typeof fetch,
  apiKey: string,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = new URL(path, `${USDA_BASE}/`)
  url.searchParams.set('api_key', apiKey)
  return fetchImpl(url, {
    ...init,
    signal: init?.signal,
    headers: {
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  })
}

const GENERIC_DATA_TYPES = ['Foundation', 'SR Legacy', 'Survey (FNDDS)'] as const

async function handleSearch(
  fetchImpl: typeof fetch,
  apiKey: string,
  query: string,
  generic: boolean,
  timeoutMs: number,
  res: ServerResponse,
): Promise<void> {
  if (query.length < 2) {
    sendJson(res, 200, { foods: [] })
    return
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const unbind = abortWhenClientDisconnects(res, controller)
  try {
    const upstream = await usdaFetch(fetchImpl, apiKey, 'foods/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: query.slice(0, SEARCH_MAX_LENGTH),
        pageSize: SEARCH_BODY.pageSize,
        dataType: generic ? GENERIC_DATA_TYPES : SEARCH_BODY.dataType,
      }),
      signal: controller.signal,
    })
    const text = await upstream.text()
    if (!upstream.ok) {
      sendJson(res, upstream.status === 429 ? 429 : 502, {
        error: upstream.status === 429 ? 'rate_limited' : 'upstream',
        message:
          upstream.status === 429
            ? 'The nutrition database is rate limited. Try again shortly.'
            : 'The nutrition database is unavailable.',
      })
      return
    }
    let payload: unknown
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      sendInvalidSearchPayload(res)
      return
    }
    const sanitized = sanitizeUsdaSearchPayload(payload)
    if (!sanitized) {
      sendInvalidSearchPayload(res)
      return
    }
    sendJson(res, 200, sanitized)
  } finally {
    clearTimeout(timer)
    unbind()
  }
}

async function handleDetails(
  fetchImpl: typeof fetch,
  apiKey: string,
  id: string,
  timeoutMs: number,
  res: ServerResponse,
): Promise<void> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const unbind = abortWhenClientDisconnects(res, controller)
  try {
    const upstream = await usdaFetch(fetchImpl, apiKey, `food/${id}`, { signal: controller.signal })
    if (upstream.status === 404) {
      sendJson(res, 404, { error: 'not_found', message: 'Food not found.' })
      return
    }
    const text = await upstream.text()
    if (!upstream.ok) {
      sendJson(res, upstream.status === 429 ? 429 : 502, {
        error: upstream.status === 429 ? 'rate_limited' : 'upstream',
        message:
          upstream.status === 429
            ? 'The nutrition database is rate limited. Try again shortly.'
            : 'The nutrition database is unavailable.',
      })
      return
    }
    let payload: unknown
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      sendInvalidSearchPayload(res)
      return
    }
    const sanitized = sanitizeUsdaFood(payload)
    if (!sanitized) {
      sendInvalidSearchPayload(res)
      return
    }
    sendJson(res, 200, sanitized)
  } finally {
    clearTimeout(timer)
    unbind()
  }
}

export function createUsdaFoodMiddleware(
  apiKeyOrOptions: string | UsdaFoodMiddlewareOptions,
): Connect.NextHandleFunction {
  const options = typeof apiKeyOrOptions === 'string' ? { apiKey: apiKeyOrOptions } : apiKeyOrOptions
  const apiKey = options.apiKey
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? Date.now
  const timeoutMs = options.timeoutMs ?? USDA_TIMEOUT_MS
  const rateLimit = options.rateLimit ?? DEFAULT_RATE_LIMIT
  const rateWindowMs = options.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS
  const state: RateLimitState = { hits: new Map() }

  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const parsed = parseFoodsPath(req.url ?? '')
    if (parsed === null) {
      next()
      return
    }

    if (guardLocalApiRequest(req, res) === 'handled') return

    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'method', message: 'Use GET.' })
      return
    }

    if (!apiKey) {
      sendJson(res, 503, {
        error: 'unconfigured',
        message: 'Food search is not configured. Set USDA_FDC_API_KEY on the server.',
      })
      return
    }

    if (parsed.kind === 'invalid') {
      sendJson(res, 404, { error: 'not_found', message: 'Unknown food search path.' })
      return
    }

    const contactsUsda = parsed.kind === 'details' || parsed.query.length >= 2
    if (contactsUsda && !allowRequest(state, clientKey(req), now(), rateLimit, rateWindowMs)) {
      sendJson(res, 429, {
        error: 'rate_limited',
        message: 'Too many food searches. Wait a moment and try again.',
      })
      return
    }

    const run =
      parsed.kind === 'search'
        ? handleSearch(fetchImpl, apiKey, parsed.query, parsed.generic, timeoutMs, res)
        : handleDetails(fetchImpl, apiKey, parsed.id, timeoutMs, res)

    void run.catch((error: unknown) => {
      if (res.headersSent || res.writableEnded) return
      const aborted =
        error instanceof Error && (error.name === 'AbortError' || error.message.includes('abort'))
      if (aborted && res.destroyed) return
      sendJson(res, 502, {
        error: 'upstream',
        message: aborted ? 'The nutrition database timed out.' : 'The nutrition database is unavailable.',
      })
    })
  }
}
