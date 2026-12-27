import { describe, expect, it } from 'vitest'
import { isChunkLoadError } from './chunkLoadError.ts'

describe('isChunkLoadError', () => {
  it('recognizes lazy page load failures', () => {
    expect(
      isChunkLoadError(new Error('Failed to fetch dynamically imported module: /ProgressPage.tsx')),
    ).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
  })

  it('does not treat ordinary render errors as chunk load failures', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError('failed')).toBe(false)
  })
})
