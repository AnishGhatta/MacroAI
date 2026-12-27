import { describe, expect, it } from 'vitest'
import { HOME_NAV_ITEMS } from './navItems.ts'

describe('HOME_NAV_ITEMS', () => {
  it('exposes only the supported dashboard and progress destinations', () => {
    expect(HOME_NAV_ITEMS.map((item) => item.id)).toEqual(['dashboard', 'progress'])
    expect(HOME_NAV_ITEMS.map((item) => item.href)).toEqual(['#/dashboard', '#/progress'])
    expect(HOME_NAV_ITEMS.map((item) => item.label)).toEqual(['Dashboard', 'Progress'])
  })
})
