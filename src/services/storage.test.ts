import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '../types/food.ts'
import {
  isReadableDailyDiary,
  loadDailyDiary,
  parseDailyDiary,
  parseFoodDiary,
  parseStoredState,
  readDailyDiary,
  readStoredState,
  resetDiaryStorage,
  resetPlanStorage,
  saveDailyDiary,
  saveStoredState,
  serializeDailyDiary,
  serializeFoodDiary,
} from './storage.ts'

const profile = {
  firstName: 'Sam', age: 40, sex: 'female', heightFeet: 5, heightInches: 6,
  weightLbs: 160, goal: 'maintain', goalWeightLbs: null,
  activityLevel: 'moderate', pace: null, eatingStyle: 'vegan', dietaryNotes: '',
}

describe('parseStoredState', () => {
  it('returns empty state for missing, corrupt, or wrong-version data', () => {
    const empty = { progress: null, completed: null }
    expect(parseStoredState(null)).toEqual(empty)
    expect(parseStoredState('{not json')).toEqual(empty)
    expect(parseStoredState('"string"')).toEqual(empty)
    expect(parseStoredState(JSON.stringify({ version: 99, completed: {} }))).toEqual(empty)
  })

  it('restores a valid completed profile and recomputes the plan', () => {
    const state = parseStoredState(JSON.stringify({ version: 1, progress: null, completed: { profile, completedAt: 'x' } }))
    expect(state.completed?.profile.firstName).toBe('Sam')
    expect(state.completed?.plan.calorieTarget).toBe(state.completed?.plan.tdee)
  })

  it('discards a completed profile that fails validation', () => {
    const bad = { ...profile, age: -4 }
    expect(parseStoredState(JSON.stringify({ version: 1, completed: { profile: bad } })).completed).toBeNull()
  })

  it('sanitizes progress drafts and unknown steps', () => {
    const state = parseStoredState(JSON.stringify({
      version: 1,
      progress: { draft: { firstName: { x: 1 }, goal: 'bogus', sex: 'male', age: '33' }, stepId: 'pace' },
    }))
    expect(state.progress?.draft).toMatchObject({ firstName: '', goal: null, sex: 'male', age: '33' })
    expect(state.progress?.stepId).toBe('pace')
    const maintaining = parseStoredState(JSON.stringify({
      version: 1, progress: { draft: { goal: 'maintain' }, stepId: 'pace' },
    }))
    expect(maintaining.progress?.stepId).toBe('name')
  })
})

const chicken: FoodEntry = {
  id: 'food-1',
  date: '2026-10-04',
  mealType: 'lunch',
  name: 'Chicken and rice',
  serving: '6 oz chicken + 1 cup rice',
  calories: 600,
  proteinGrams: 50,
  carbGrams: 60,
  fatGrams: 10,
  createdAt: '2026-10-04T16:00:00.000Z',
}

describe('parseFoodDiary', () => {
  it('round-trips valid entries', () => {
    expect(parseFoodDiary(serializeFoodDiary([chicken]))).toEqual([chicken])
  })

  it('returns an empty diary for missing, corrupt, or wrong-version data', () => {
    expect(parseFoodDiary(null)).toEqual([])
    expect(parseFoodDiary('{not json')).toEqual([])
    expect(parseFoodDiary('"string"')).toEqual([])
    expect(parseFoodDiary(JSON.stringify({ version: 99, entries: [chicken] }))).toEqual([])
    expect(parseFoodDiary(JSON.stringify({ version: 1, entries: 'nope' }))).toEqual([])
  })

  it('keeps valid foods and drops malformed rows', () => {
    const parsed = parseFoodDiary(JSON.stringify({
      version: 1,
      entries: [
        chicken,
        { ...chicken, id: 'bad-cal', calories: 12.5 },
        { ...chicken, id: '', name: 'Missing id' },
        { ...chicken, id: 'utc-shift', date: '2026-10-04T00:00:00.000Z' },
        { ...chicken, id: 'impossible-date', date: '2026-02-30' },
        { ...chicken, id: 'bad-meal', mealType: 'brunch' },
        { id: 'almost', date: '2026-10-03' },
      ],
    }))
    expect(parsed).toEqual([chicken])
  })

  it('does not parse onboarding payloads as a food diary', () => {
    const onboarding = JSON.stringify({ version: 1, progress: null, completed: { profile } })
    expect(parseFoodDiary(onboarding)).toEqual([])
    expect(parseStoredState(onboarding).completed?.profile.firstName).toBe('Sam')
  })
})

describe('parseDailyDiary', () => {
  it('round-trips water by date without dropping food entries', () => {
    const state = {
      entries: [chicken],
      days: {
        '2026-10-04': { waterMl: 1500 },
        '2026-10-03': { waterMl: 500 },
      },
    }
    expect(parseDailyDiary(serializeDailyDiary(state))).toEqual(state)
  })

  it('loads Phase 3B diaries that have no days map', () => {
    expect(parseDailyDiary(JSON.stringify({ version: 1, entries: [chicken] }))).toEqual({
      entries: [chicken],
      days: {},
    })
    expect(parseFoodDiary(serializeFoodDiary([chicken]))).toEqual([chicken])
  })

  it('treats missing or malformed water as zero and keeps foods', () => {
    const parsed = parseDailyDiary(
      JSON.stringify({
        version: 1,
        entries: [chicken],
        days: {
          '2026-10-04': { waterMl: 'nope' },
          '2026-10-03': { waterMl: -250 },
          '2026-10-02': { waterMl: 750.5 },
          '2026-10-01': 'oops',
          'not-a-date': { waterMl: 250 },
          '2026-02-30': { waterMl: 400 },
          '2026-09-30': { waterMl: 750 },
        },
      }),
    )
    expect(parsed.entries).toEqual([chicken])
    expect(parsed.days).toEqual({ '2026-09-30': { waterMl: 750 } })
  })

  it('keeps the first stored food when duplicate ids are present', () => {
    const parsed = parseDailyDiary(
      JSON.stringify({
        version: 1,
        entries: [chicken, { ...chicken, name: 'Duplicate chicken', calories: 100 }],
        days: {},
      }),
    )
    expect(parsed.entries).toEqual([chicken])
  })
})

describe('diary persistence', () => {
  const memory = new Map<string, string>()

  const installStorage = (overrides: Partial<Storage> = {}) => {
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value)
      },
      removeItem: (key: string) => {
        memory.delete(key)
      },
      clear: () => memory.clear(),
      key: (index: number) => [...memory.keys()][index] ?? null,
      get length() {
        return memory.size
      },
      ...overrides,
    }
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: storage,
    })
  }

  it('does not rewrite storage merely because the diary was loaded', () => {
    memory.clear()
    const raw = '{not json'
    memory.set('macroai:food-diary:v1', raw)
    installStorage()
    expect(readDailyDiary()).toEqual({
      state: { entries: [], days: {} },
      unreadable: true,
      access: 'malformed',
    })
    expect(memory.get('macroai:food-diary:v1')).toBe(raw)
    expect(isReadableDailyDiary(raw)).toBe(false)
  })

  it('returns false when a diary write fails and leaves the previous blob unchanged', () => {
    memory.clear()
    const previous = serializeDailyDiary({ entries: [chicken], days: {} })
    memory.set('macroai:food-diary:v1', previous)
    installStorage({
      setItem: () => {
        throw new Error('quota')
      },
    })
    expect(saveDailyDiary({ entries: [], days: {} })).toBe(false)
    expect(memory.get('macroai:food-diary:v1')).toBe(previous)
    expect(loadDailyDiary().entries).toEqual([chicken])
  })

  it('does not overwrite an unreadable diary blob on a later save', () => {
    memory.clear()
    const raw = '{not json'
    memory.set('macroai:food-diary:v1', raw)
    installStorage()
    expect(saveDailyDiary({ entries: [chicken], days: {} })).toBe(false)
    expect(memory.get('macroai:food-diary:v1')).toBe(raw)
  })

  it('distinguishes unavailable diary storage from malformed content', () => {
    memory.clear()
    installStorage({
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(readDailyDiary()).toEqual({
      state: { entries: [], days: {} },
      unreadable: true,
      access: 'unavailable',
    })
  })

  it('resets only the diary key and leaves unrelated storage unchanged', () => {
    memory.clear()
    memory.set('macroai:food-diary:v1', '{not json')
    memory.set('macroai:onboarding:v1', '{"version":1}')
    memory.set('macroai:weight-history:v1', '{"version":1}')
    installStorage()
    expect(resetDiaryStorage()).toBe(true)
    expect(memory.has('macroai:food-diary:v1')).toBe(false)
    expect(memory.get('macroai:onboarding:v1')).toBe('{"version":1}')
    expect(memory.get('macroai:weight-history:v1')).toBe('{"version":1}')
  })

  it('does not report a successful diary reset when removal fails', () => {
    memory.clear()
    const raw = '{not json'
    memory.set('macroai:food-diary:v1', raw)
    installStorage({
      removeItem: () => {
        throw new Error('blocked')
      },
    })
    expect(resetDiaryStorage()).toBe(false)
    expect(memory.get('macroai:food-diary:v1')).toBe(raw)
  })
})

describe('plan persistence', () => {
  const memory = new Map<string, string>()

  const installStorage = (overrides: Partial<Storage> = {}) => {
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value)
      },
      removeItem: (key: string) => {
        memory.delete(key)
      },
      clear: () => memory.clear(),
      key: (index: number) => [...memory.keys()][index] ?? null,
      get length() {
        return memory.size
      },
      ...overrides,
    }
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: storage,
    })
  }

  it('refuses to replace malformed plan data unless replacement is explicit', () => {
    memory.clear()
    const raw = '{not json'
    memory.set('macroai:onboarding:v1', raw)
    installStorage()
    expect(readStoredState().access).toBe('malformed')
    expect(saveStoredState({ progress: null, completed: null })).toBe(false)
    expect(memory.get('macroai:onboarding:v1')).toBe(raw)
    expect(
      saveStoredState({ progress: null, completed: null }, { replaceUnreadable: true }),
    ).toBe(true)
    expect(memory.get('macroai:onboarding:v1')).not.toBe(raw)
  })

  it('resets only the plan key', () => {
    memory.clear()
    memory.set('macroai:onboarding:v1', '{not json')
    memory.set('macroai:food-diary:v1', '{"version":1,"entries":[],"days":{}}')
    installStorage()
    expect(resetPlanStorage()).toBe(true)
    expect(memory.has('macroai:onboarding:v1')).toBe(false)
    expect(memory.get('macroai:food-diary:v1')).toBe('{"version":1,"entries":[],"days":{}}')
  })
})
