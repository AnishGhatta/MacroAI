import { describe, expect, it } from 'vitest'
import {
  isAllowedHostHeader,
  originMatchesHost,
  parseHostHeader,
} from './localApiGuard.ts'

describe('local API host and origin checks', () => {
  it('accepts loopback Host headers with optional ports', () => {
    expect(isAllowedHostHeader('localhost:5173')).toBe(true)
    expect(isAllowedHostHeader('127.0.0.1:4173')).toBe(true)
    expect(isAllowedHostHeader('[::1]:5173')).toBe(true)
    expect(parseHostHeader('localhost:5173')).toEqual({ hostname: 'localhost', port: '5173' })
  })

  it('rejects DNS-rebinding and unexpected Host headers', () => {
    expect(isAllowedHostHeader('evil.example')).toBe(false)
    expect(isAllowedHostHeader('localhost.evil.example')).toBe(false)
    expect(isAllowedHostHeader('192.168.1.10:5173')).toBe(false)
    expect(isAllowedHostHeader('')).toBe(false)
  })

  it('requires Origin to match the request Host', () => {
    expect(originMatchesHost('http://localhost:5173', 'localhost:5173')).toBe(true)
    expect(originMatchesHost('http://127.0.0.1:4173', '127.0.0.1:4173')).toBe(true)
    expect(originMatchesHost('http://localhost:3000', 'localhost:5173')).toBe(false)
    expect(originMatchesHost('https://evil.example', 'localhost:5173')).toBe(false)
  })
})
