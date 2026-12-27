import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect } from 'vite'
import type { BarcodeLookupSuccess } from '../src/types/barcode.ts'
import type { BarcodeFormat } from '../src/types/barcode.ts'
import { parseBarcode } from '../src/utils/barcode.ts'
import { guardLocalApiRequest } from './localApiGuard.ts'
import { normalizeOffProduct } from './barcodeNormalize.ts'

const OFF_BASE = 'https://world.openfoodfacts.org'
const OFF_TIMEOUT_MS = 10_000
const DEFAULT_RATE_LIMIT = 10
const DEFAULT_RATE_WINDOW_MS = 60_000
const CACHE_TTL_MS = 15 * 60_000
const CACHE_MAX_ENTRIES = 40
const USER_AGENT = 'MacroAI/0.0.0 (https://github.com/AnishGhatta/MacroAI)'
const OFF_FIELDS = [
  'code',
  'product_name',
  'generic_name',
  'brands',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutrition_data_per',
  'product_quantity',
  'product_quantity_unit',
  'quantity',
  'no_nutrition_data',
  'nutriments',
].join(',')

export interface BarcodeLookupMiddlewareOptions {
  fetchImpl?: typeof fetch
  now?: () => number
  timeoutMs?: number
  rateLimit?: number
  rateWindowMs?: number
}

interface CacheEntry {
  expiresAt: number
  body: BarcodeLookupSuccess
}

interface RateLimitState {
  hits: Map<string, number[]>
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clientKey(req: IncomingMessage): string {
  return req.socket.remoteAddress ?? 'unknown'
}

function pruneHits(timestamps: number[], now: number, windowMs: number): number[] {
  return timestamps.filter((stamp) => now - stamp < windowMs)
}

function allowRequest(
  state: RateLimitState,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
): boolean {
  const hits = pruneHits(state.hits.get(key) ?? [], now, windowMs)
  if (hits.length >= limit) {
    state.hits.set(key, hits)
    return false
  }
  hits.push(now)
  state.hits.set(key, hits)
  return true
}

const BARCODE_FORMATS = new Set<BarcodeFormat>(['UPC-A', 'UPC-E', 'EAN-8', 'EAN-13', 'GTIN-14'])

function parseFormatHint(value: string | null): BarcodeFormat | undefined | 'invalid' {
  if (value === null || value === '') return undefined
  return BARCODE_FORMATS.has(value as BarcodeFormat) ? (value as BarcodeFormat) : 'invalid'
}

function parseBarcodePath(
  url: string,
): { barcode: string; format?: BarcodeFormat } | 'invalid' | null {
  let parsed: URL
  try {
    parsed = new URL(url, 'http://macroai.local')
  } catch {
    return 'invalid'
  }

  if (!parsed.pathname.startsWith('/api/foods/barcode')) return null
  const match = /^\/api\/foods\/barcode\/([^/]+)$/.exec(parsed.pathname)
  if (!match?.[1]) return 'invalid'
  const format = parseFormatHint(parsed.searchParams.get('format'))
  if (format === 'invalid') return 'invalid'
  try {
    return { barcode: decodeURIComponent(match[1]), ...(format ? { format } : {}) }
  } catch {
    return 'invalid'
  }
}

function isAllowedOffUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('openfoodfacts.org')
  } catch {
    return false
  }
}

function remember(cache: Map<string, CacheEntry>, key: string, entry: CacheEntry): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
  cache.set(key, entry)
}

async function fetchOffProduct(
  lookupCode: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ status: number; body: unknown }> {
  const url = new URL(`/api/v3/product/${encodeURIComponent(lookupCode)}`, OFF_BASE)
  url.searchParams.set('fields', OFF_FIELDS)
  url.searchParams.set('product_type', 'food')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
      redirect: 'follow',
    })
    if (response.url && !isAllowedOffUrl(response.url)) {
      return { status: 502, body: null }
    }
    const text = await response.text()
    let body: unknown = null
    if (text) {
      try {
        body = JSON.parse(text) as unknown
      } catch {
        body = null
      }
    }
    return { status: response.status, body }
  } finally {
    clearTimeout(timer)
  }
}

export function createBarcodeLookupMiddleware(
  options: BarcodeLookupMiddlewareOptions = {},
): Connect.NextHandleFunction {
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? Date.now
  const timeoutMs = options.timeoutMs ?? OFF_TIMEOUT_MS
  const rateLimit = options.rateLimit ?? DEFAULT_RATE_LIMIT
  const rateWindowMs = options.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS
  const state: RateLimitState = { hits: new Map() }
  const cache = new Map<string, CacheEntry>()

  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const parsedPath = parseBarcodePath(req.url ?? '')
    if (parsedPath === null) {
      next()
      return
    }

    if (guardLocalApiRequest(req, res) === 'handled') return

    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'method', message: 'Use GET.' })
      return
    }

    if (parsedPath === 'invalid') {
      sendJson(res, 400, { error: 'invalid', message: 'Enter a valid barcode.' })
      return
    }

    const parsedBarcode = parseBarcode(parsedPath.barcode, parsedPath.format)
    if (!parsedBarcode.ok) {
      sendJson(res, 400, {
        error: parsedBarcode.reason,
        message:
          parsedBarcode.reason === 'unsupported'
            ? 'That barcode format is not supported.'
            : 'Enter a valid barcode.',
      })
      return
    }

    const cached = cache.get(parsedBarcode.value.gtin14)
    if (cached && cached.expiresAt > now()) {
      sendJson(res, 200, {
        ...cached.body,
        product: {
          ...cached.body.product,
          barcode: parsedBarcode.value.barcode,
          format: parsedBarcode.value.format,
        },
      })
      return
    }

    if (!allowRequest(state, clientKey(req), now(), rateLimit, rateWindowMs)) {
      sendJson(res, 429, {
        error: 'rate_limited',
        message: 'Too many barcode lookups. Wait a moment and try again.',
      })
      return
    }

    void (async () => {
      try {
        const upstream = await fetchOffProduct(parsedBarcode.value.lookupCode, fetchImpl, timeoutMs)
        if (upstream.status === 429 || upstream.status === 503) {
          sendJson(res, 429, {
            error: 'rate_limited',
            message: 'The product database is rate limited. Try again shortly.',
          })
          return
        }
        const notFound =
          upstream.status === 404 ||
          (isRecord(upstream.body) &&
            ((isRecord(upstream.body.result) && upstream.body.result.id === 'product_not_found') ||
              upstream.body.status === 'failure'))
        if (notFound) {
          sendJson(res, 404, { error: 'not_found', message: 'Product not found.' })
          return
        }
        if (upstream.status !== 200 || upstream.body === null) {
          sendJson(res, 502, {
            error: 'upstream',
            message: 'The product database returned data we cannot use.',
          })
          return
        }

        const normalized = normalizeOffProduct(upstream.body, parsedBarcode.value)
        if (!normalized.ok) {
          if (normalized.reason === 'not_found') {
            sendJson(res, 404, { error: 'not_found', message: 'Product not found.' })
            return
          }
          sendJson(res, 502, {
            error: normalized.reason === 'mismatch' ? 'mismatch' : 'upstream',
            message:
              normalized.reason === 'mismatch'
                ? 'The product database returned a different barcode.'
                : 'The product database returned data we cannot use.',
          })
          return
        }

        const body: BarcodeLookupSuccess = {
          status: normalized.product.status,
          product: normalized.product,
        }
        remember(cache, parsedBarcode.value.gtin14, {
          expiresAt: now() + CACHE_TTL_MS,
          body,
        })
        sendJson(res, 200, body)
      } catch (error: unknown) {
        if (res.headersSent) return
        const aborted =
          error instanceof Error && (error.name === 'AbortError' || error.message.includes('abort'))
        sendJson(res, aborted ? 504 : 502, {
          error: aborted ? 'timeout' : 'upstream',
          message: aborted
            ? 'The product database timed out.'
            : 'The product database is unavailable.',
        })
      }
    })()
  }
}
