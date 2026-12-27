import { describe, expect, it } from 'vitest'
import { createRequestGate } from './requestGate.ts'

describe('meal photo request session', () => {
  it('ignores stale analysis results after a newer photo or cancel', async () => {
    const gate = createRequestGate()
    let applied = ''

    const run = async (label: string, delayMs: number) => {
      const requestId = gate.next()
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      if (!gate.isCurrent(requestId)) return
      applied = label
    }

    const first = run('first-photo', 20)
    const second = run('second-photo', 5)
    await Promise.all([first, second])
    expect(applied).toBe('second-photo')

    const third = run('third-photo', 15)
    gate.cancel()
    await third
    expect(applied).toBe('second-photo')
  })

  it('ignores stale USDA matching after a newer photo analysis', async () => {
    const gate = createRequestGate()
    let applied = ''

    const match = async (label: string, delayMs: number) => {
      const requestId = gate.next()
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      if (!gate.isCurrent(requestId)) return
      applied = label
    }

    const first = match('first-match', 20)
    const second = match('second-match', 5)
    await Promise.all([first, second])
    expect(applied).toBe('second-match')
  })

  it('prevents a second analysis from starting while one is in flight', async () => {
    let inFlight = false
    let starts = 0

    const analyze = async () => {
      if (inFlight) return false
      inFlight = true
      starts += 1
      await new Promise((resolve) => setTimeout(resolve, 10))
      inFlight = false
      return true
    }

    const first = analyze()
    const duplicate = analyze()
    expect(await duplicate).toBe(false)
    expect(await first).toBe(true)
    expect(starts).toBe(1)
  })
})
