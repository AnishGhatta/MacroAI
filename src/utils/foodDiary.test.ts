import { describe, expect, it } from 'vitest'
import type { FoodEntry, FoodEntryInput } from '../types/food.ts'
import {
  createFoodEntry,
  entriesForDate,
  groupEntriesByMeal,
  removeFoodEntry,
  sumDailyTotals,
  updateFoodEntry,
} from './foodDiary.ts'

const baseInput: FoodEntryInput = {
  date: '2026-10-04',
  mealType: 'breakfast',
  name: 'Chicken and rice',
  serving: '6 oz chicken + 1 cup rice',
  calories: 600,
  proteinGrams: 50,
  carbGrams: 60,
  fatGrams: 10,
}

function entry(overrides: Partial<FoodEntry> & Pick<FoodEntry, 'id'>): FoodEntry {
  return {
    date: '2026-10-04',
    mealType: 'breakfast',
    name: 'Food',
    calories: 0,
    proteinGrams: 0,
    carbGrams: 0,
    fatGrams: 0,
    createdAt: '2026-10-04T12:00:00.000Z',
    ...overrides,
  }
}

describe('sumDailyTotals', () => {
  it('returns zeros for an empty day', () => {
    expect(sumDailyTotals([])).toEqual({
      calories: 0,
      proteinGrams: 0,
      carbGrams: 0,
      fatGrams: 0,
    })
  })

  it('sums calories and macros across multiple foods', () => {
    const entries = [
      entry({
        id: '1',
        mealType: 'breakfast',
        calories: 600,
        proteinGrams: 50,
        carbGrams: 60,
        fatGrams: 10,
      }),
      entry({
        id: '2',
        mealType: 'lunch',
        calories: 750,
        proteinGrams: 40,
        carbGrams: 80,
        fatGrams: 20,
      }),
      entry({
        id: '3',
        mealType: 'snack',
        calories: 180,
        proteinGrams: 8.5,
        carbGrams: 22.25,
        fatGrams: 6,
      }),
    ]
    expect(sumDailyTotals(entries)).toEqual({
      calories: 1530,
      proteinGrams: 98.5,
      carbGrams: 162.25,
      fatGrams: 36,
    })
  })
})

describe('entriesForDate', () => {
  it('keeps local calendar dates separate', () => {
    const entries = [
      entry({ id: 'today', date: '2026-10-04', calories: 600 }),
      entry({ id: 'yesterday', date: '2026-10-03', calories: 400 }),
    ]
    expect(entriesForDate(entries, '2026-10-04').map((item) => item.id)).toEqual(['today'])
    expect(entriesForDate(entries, '2026-10-03').map((item) => item.id)).toEqual(['yesterday'])
    expect(sumDailyTotals(entriesForDate(entries, '2026-10-04')).calories).toBe(600)
    expect(sumDailyTotals(entriesForDate(entries, '2026-10-03')).calories).toBe(400)
  })
})

describe('removeFoodEntry', () => {
  it('deletes one entry and leaves the rest for totals', () => {
    const entries = [
      entry({ id: 'keep', calories: 400, proteinGrams: 30 }),
      entry({ id: 'drop', calories: 250, proteinGrams: 20 }),
    ]
    const remaining = removeFoodEntry(entries, 'drop')
    expect(remaining.map((item) => item.id)).toEqual(['keep'])
    expect(sumDailyTotals(remaining)).toEqual({
      calories: 400,
      proteinGrams: 30,
      carbGrams: 0,
      fatGrams: 0,
    })
  })
})

describe('groupEntriesByMeal', () => {
  it('omits empty meals and keeps Breakfast → Snacks order', () => {
    const entries = [
      entry({ id: 's', mealType: 'snack', name: 'Yogurt' }),
      entry({ id: 'b', mealType: 'breakfast', name: 'Eggs' }),
    ]
    expect(groupEntriesByMeal(entries).map((section) => section.label)).toEqual([
      'Breakfast',
      'Snacks',
    ])
  })

  it('includes calorie subtotals for populated meals', () => {
    const entries = [
      entry({ id: 'l1', mealType: 'lunch', calories: 400 }),
      entry({ id: 'l2', mealType: 'lunch', calories: 325 }),
      entry({ id: 'd', mealType: 'dinner', calories: 800 }),
    ]
    expect(
      groupEntriesByMeal(entries).map((section) => ({
        label: section.label,
        calories: section.calories,
      })),
    ).toEqual([
      { label: 'Lunch', calories: 725 },
      { label: 'Dinner', calories: 800 },
    ])
  })
})

describe('updateFoodEntry', () => {
  it('edits one food in place and preserves its id', () => {
    const now = new Date('2026-10-04T15:30:00.000Z')
    const created = createFoodEntry(baseInput, now)
    const other = entry({ id: 'keep', mealType: 'dinner', calories: 800 })
    const updated = updateFoodEntry([created, other], created.id, {
      ...baseInput,
      name: 'Chicken bowl',
      calories: 720,
      proteinGrams: 55,
      carbGrams: 50,
      fatGrams: 18,
    })

    expect(updated).toHaveLength(2)
    expect(updated[0]?.id).toBe(created.id)
    expect(updated[0]?.createdAt).toBe(created.createdAt)
    expect(updated[0]?.name).toBe('Chicken bowl')
    expect(updated[0]?.calories).toBe(720)
    expect(updated[1]?.id).toBe('keep')
    expect(updated[1]?.calories).toBe(800)
  })

  it('recalculates daily totals from the edited row', () => {
    const entries = [
      entry({
        id: 'edit-me',
        calories: 600,
        proteinGrams: 50,
        carbGrams: 60,
        fatGrams: 10,
      }),
      entry({
        id: 'stay',
        mealType: 'snack',
        calories: 180,
        proteinGrams: 8,
        carbGrams: 22,
        fatGrams: 6,
      }),
    ]
    const updated = updateFoodEntry(entries, 'edit-me', {
      ...baseInput,
      calories: 720,
      proteinGrams: 55,
      carbGrams: 50,
      fatGrams: 18,
    })
    expect(sumDailyTotals(updated)).toEqual({
      calories: 900,
      proteinGrams: 63,
      carbGrams: 72,
      fatGrams: 24,
    })
  })
})

describe('createFoodEntry', () => {
  it('assigns an id, timestamp, and omits a blank serving', () => {
    const now = new Date('2026-10-04T15:30:00.000Z')
    const created = createFoodEntry({ ...baseInput, serving: '  ' }, now)
    expect(created.id).toEqual(expect.any(String))
    expect(created.id.length).toBeGreaterThan(0)
    expect(created.createdAt).toBe('2026-10-04T15:30:00.000Z')
    expect(created.serving).toBeUndefined()
    expect(created.name).toBe('Chicken and rice')
    expect(created.date).toBe('2026-10-04')
  })
})
