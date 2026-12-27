import { describe, expect, it } from 'vitest'
import {
  isThemePreference,
  parseThemePreference,
  readThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from './preference.ts'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    getItem(key: string) {
      return Object.hasOwn(data, key) ? data[key]! : null
    },
    setItem(key: string, value: string) {
      data[key] = value
    },
    data,
  }
}

describe('theme preference', () => {
  it('uses a dedicated storage key that does not collide with app data', () => {
    expect(THEME_STORAGE_KEY).toBe('macroai:theme:v1')
    expect(THEME_STORAGE_KEY).not.toBe('macroai:onboarding:v1')
    expect(THEME_STORAGE_KEY).not.toBe('macroai:food-diary:v1')
    expect(THEME_STORAGE_KEY).not.toBe('macroai:weight-history:v1')
  })

  it('accepts only light, dark, and system preferences', () => {
    expect(isThemePreference('light')).toBe(true)
    expect(isThemePreference('dark')).toBe(true)
    expect(isThemePreference('system')).toBe(true)
    expect(isThemePreference('auto')).toBe(false)
    expect(parseThemePreference(null)).toBe('system')
    expect(parseThemePreference('nope')).toBe('system')
    expect(parseThemePreference('dark')).toBe('dark')
  })

  it('resolves system preference from the current color scheme', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('reads and writes only the theme preference key', () => {
    const storage = memoryStorage({
      'macroai:food-diary:v1': '{"keep":true}',
    })
    expect(readThemePreference(storage)).toBe('system')
    expect(writeThemePreference('dark', storage)).toBe(true)
    expect(readThemePreference(storage)).toBe('dark')
    expect(storage.data['macroai:food-diary:v1']).toBe('{"keep":true}')
    expect(storage.data[THEME_STORAGE_KEY]).toBe('dark')
  })

  it('falls back to system when storage is unavailable', () => {
    const storage = {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
    }
    expect(readThemePreference(storage)).toBe('system')
    expect(writeThemePreference('light', storage)).toBe(false)
  })
})
