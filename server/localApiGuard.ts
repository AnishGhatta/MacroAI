import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  LOCAL_API_REQUEST_HEADER,
  LOCAL_API_REQUEST_HEADER_VALUE,
} from '../src/services/localApi.ts'

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

const ALLOWED_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1'])

export const LOCAL_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

export type LocalApiGuardResult = 'allow' | 'handled'

function headerValue(req: IncomingMessage, name: string): string {
  const raw = req.headers[name]
  if (Array.isArray(raw)) return raw[0]?.trim() ?? ''
  return typeof raw === 'string' ? raw.trim() : ''
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  applyLocalSecurityHeaders(res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export function applyLocalSecurityHeaders(res: ServerResponse): void {
  for (const [name, value] of Object.entries(LOCAL_SECURITY_HEADERS)) {
    res.setHeader(name, value)
  }
}

export function parseHostHeader(hostHeader: string): { hostname: string; port: string } | null {
  if (!hostHeader) return null
  try {
    const parsed = new URL(`http://${hostHeader}`)
    const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase()
    if (!hostname) return null
    return { hostname, port: parsed.port }
  } catch {
    return null
  }
}

export function isAllowedLocalHostname(hostname: string): boolean {
  return ALLOWED_HOSTNAMES.has(hostname.replace(/^\[|\]$/g, '').toLowerCase())
}

export function isAllowedHostHeader(hostHeader: string): boolean {
  const parsed = parseHostHeader(hostHeader)
  return parsed !== null && isAllowedLocalHostname(parsed.hostname)
}

export function originMatchesHost(origin: string, hostHeader: string): boolean {
  try {
    const parsedOrigin = new URL(origin)
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') return false
    const originHost = parsedOrigin.hostname.replace(/^\[|\]$/g, '').toLowerCase()
    if (!isAllowedLocalHostname(originHost)) return false
    const host = parseHostHeader(hostHeader)
    if (!host) return false
    const originPort = parsedOrigin.port || (parsedOrigin.protocol === 'https:' ? '443' : '80')
    const hostPort = host.port || '80'
    return originHost === host.hostname && originPort === hostPort
  } catch {
    return false
  }
}

function applyCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = headerValue(req, 'origin')
  const host = headerValue(req, 'host')
  if (origin && originMatchesHost(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    res.setHeader(
      'Access-Control-Allow-Headers',
      `Accept, Content-Type, ${LOCAL_API_REQUEST_HEADER}`,
    )
  }
}

/**
 * Rejects non-local, cross-origin, DNS-rebinding, and header-less API requests
 * before route handlers contact USDA, OpenAI, or Open Food Facts.
 */
export function guardLocalApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
): LocalApiGuardResult {
  applyLocalSecurityHeaders(res)

  if (!isLoopbackAddress(req.socket.remoteAddress)) {
    sendJson(res, 403, {
      error: 'forbidden',
      message: 'This local API is available only from localhost.',
    })
    return 'handled'
  }

  const host = headerValue(req, 'host')
  if (!isAllowedHostHeader(host)) {
    sendJson(res, 403, {
      error: 'forbidden',
      message: 'This local API rejected the request host.',
    })
    return 'handled'
  }

  const origin = headerValue(req, 'origin')
  if (origin && !originMatchesHost(origin, host)) {
    sendJson(res, 403, {
      error: 'forbidden',
      message: 'This local API rejected the request origin.',
    })
    return 'handled'
  }

  applyCorsHeaders(req, res)

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return 'handled'
  }

  const requestHeader = headerValue(req, LOCAL_API_REQUEST_HEADER.toLowerCase())
  if (requestHeader !== LOCAL_API_REQUEST_HEADER_VALUE) {
    sendJson(res, 403, {
      error: 'forbidden',
      message: 'This local API requires a same-origin request header.',
    })
    return 'handled'
  }

  return 'allow'
}

export function abortWhenClientDisconnects(
  res: ServerResponse,
  controller: AbortController,
): () => void {
  const onClose = () => {
    if (!res.writableEnded) controller.abort()
  }
  res.on('close', onClose)
  return () => {
    res.off('close', onClose)
  }
}
