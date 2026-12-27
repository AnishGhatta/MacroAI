import { describe, expect, it } from 'vitest'
import { createRequestGate } from './requestGate.ts'

describe('createRequestGate', () => {
  it('keeps only the latest request current and invalidates cancelled work', () => {
    const gate = createRequestGate()
    const first = gate.next()
    const second = gate.next()
    expect(gate.isCurrent(first)).toBe(false)
    expect(gate.isCurrent(second)).toBe(true)
    gate.cancel()
    expect(gate.isCurrent(second)).toBe(false)
  })
})
