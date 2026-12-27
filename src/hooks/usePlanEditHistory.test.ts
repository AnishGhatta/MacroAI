import { describe, expect, it } from 'vitest'
import { homeHash, parseHomeHash } from '../utils/homeRoute.ts'

describe('plan-edit return hashes', () => {
  it('preserves a historical dashboard date for cancel and refresh', () => {
    const hash = homeHash({ screen: 'dashboard', dateKey: '2026-12-24' })
    expect(parseHomeHash(hash)).toEqual({
      screen: 'dashboard',
      dateKey: '2026-12-24',
    })
  })

  it('preserves Progress as the screen to restore after plan editing', () => {
    expect(parseHomeHash('#/progress')).toEqual({
      screen: 'progress',
      dateKey: null,
    })
  })
})
