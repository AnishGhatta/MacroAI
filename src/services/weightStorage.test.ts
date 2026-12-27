import { describe, expect, it } from 'vitest'
import {
  loadWeightHistory,
  parseWeightHistory,
  readWeightHistory,
  resetWeightStorage,
  saveWeightHistory,
  serializeWeightHistory,
} from './weightStorage.ts'

const today = new Date(2026, 11, 24)

describe('parseWeightHistory', () => {
  it('returns empty history for missing, corrupt, or wrong-version data', () => {
    expect(parseWeightHistory(null, today).entries).toEqual([])
    expect(parseWeightHistory('{not json', today).entries).toEqual([])
    expect(parseWeightHistory(JSON.stringify({ version: 99, entries: [] }), today).entries).toEqual(
      [],
    )
  })

  it('round-trips valid weigh-ins and drops malformed, future, and duplicate dates', () => {
    const parsed = parseWeightHistory(
      JSON.stringify({
        version: 1,
        displayUnit: 'kg',
        entries: [
          { date: '2026-12-20', weightLbs: 182 },
          { date: '2026-12-24', weightLbs: 180 },
          { date: '2026-12-24', weightLbs: 179.5 },
          { date: '2026-12-25', weightLbs: 179 },
          { date: 'bad', weightLbs: 180 },
          { date: '2026-12-21', weightLbs: -2 },
        ],
      }),
      today,
    )
    expect(parsed.displayUnit).toBe('kg')
    expect(parsed.entries).toEqual([
      { date: '2026-12-20', weightLbs: 182 },
      { date: '2026-12-24', weightLbs: 179.5 },
    ])
    expect(parseWeightHistory(serializeWeightHistory(parsed), today)).toEqual(parsed)
  })
})

describe('weight persistence', () => {
  it('does not rewrite unreadable weight history on load', () => {
    const memory = new Map<string, string>([['macroai:weight-history:v1', '{not json']])
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memory.set(key, value)
        },
      },
    })
    expect(readWeightHistory(today).unreadable).toBe(true)
    expect(readWeightHistory(today).access).toBe('malformed')
    expect(memory.get('macroai:weight-history:v1')).toBe('{not json')
  })

  it('reports unavailable storage separately from malformed weight history', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('blocked')
        },
      },
    })
    expect(readWeightHistory(today).access).toBe('unavailable')
  })

  it('returns false when a weight write fails', () => {
    const memory = new Map<string, string>()
    const previous = serializeWeightHistory({
      entries: [{ date: '2026-12-24', weightLbs: 180 }],
      displayUnit: 'lb',
    })
    memory.set('macroai:weight-history:v1', previous)
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: () => {
          throw new Error('quota')
        },
      },
    })
    expect(
      saveWeightHistory({
        entries: [{ date: '2026-12-24', weightLbs: 179 }],
        displayUnit: 'lb',
      }),
    ).toBe(false)
    expect(memory.get('macroai:weight-history:v1')).toBe(previous)
    expect(loadWeightHistory(today).entries).toEqual([{ date: '2026-12-24', weightLbs: 180 }])
  })

  it('does not overwrite unreadable weight history on a later save', () => {
    const memory = new Map<string, string>([['macroai:weight-history:v1', '{not json']])
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memory.set(key, value)
        },
      },
    })
    expect(
      saveWeightHistory({
        entries: [{ date: '2026-12-24', weightLbs: 180 }],
        displayUnit: 'lb',
      }),
    ).toBe(false)
    expect(memory.get('macroai:weight-history:v1')).toBe('{not json')
  })

  it('resets only weight history and reports failure when removal fails', () => {
    const memory = new Map<string, string>([
      ['macroai:weight-history:v1', '{not json'],
      ['macroai:food-diary:v1', '{"version":1}'],
    ])
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        removeItem: (key: string) => {
          memory.delete(key)
        },
      },
    })
    expect(resetWeightStorage()).toBe(true)
    expect(memory.has('macroai:weight-history:v1')).toBe(false)
    expect(memory.get('macroai:food-diary:v1')).toBe('{"version":1}')

    memory.set('macroai:weight-history:v1', '{not json')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        removeItem: () => {
          throw new Error('blocked')
        },
      },
    })
    expect(resetWeightStorage()).toBe(false)
    expect(memory.get('macroai:weight-history:v1')).toBe('{not json')
  })
})
