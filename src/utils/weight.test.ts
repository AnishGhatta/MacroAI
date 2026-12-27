import { describe, expect, it } from 'vitest'
import { kgToLbs, lbsToKg } from './units.ts'
import {
  convertDisplayedWeight,
  dedupeWeighIns,
  parseWeightForm,
  removeWeighIn,
  replaceWeighInDate,
  upsertWeighIn,
  validateWeightForm,
  weightToLbs,
} from './weight.ts'

const today = new Date(2026, 11, 24)

describe('weight conversion and validation', () => {
  it('converts pounds and kilograms without changing physical weight', () => {
    expect(lbsToKg(220.46226218)).toBeCloseTo(100, 5)
    expect(kgToLbs(100)).toBeCloseTo(220.46226218, 5)
    expect(convertDisplayedWeight(200, 'lb', 'kg')).toBeCloseTo(lbsToKg(200), 8)
    expect(convertDisplayedWeight(90, 'kg', 'lb')).toBeCloseTo(kgToLbs(90), 8)
    expect(weightToLbs(90, 'kg')).toBeCloseTo(kgToLbs(90), 8)
    const canonical = 188.4
    const asKg = convertDisplayedWeight(canonical, 'lb', 'kg')
    expect(convertDisplayedWeight(asKg, 'kg', 'lb')).toBeCloseTo(canonical, 8)
  })

  it('rejects missing, non-numeric, non-positive, and out-of-range weights', () => {
    expect(validateWeightForm({ date: '2026-12-24', weight: '', unit: 'lb' }, today, [], null)).toMatch(
      /Enter a weight/,
    )
    expect(
      validateWeightForm({ date: '2026-12-24', weight: 'abc', unit: 'lb' }, today, [], null),
    ).toMatch(/numeric/)
    expect(
      validateWeightForm({ date: '2026-12-24', weight: '0', unit: 'lb' }, today, [], null),
    ).toMatch(/greater than zero/)
    expect(
      validateWeightForm({ date: '2026-12-24', weight: '-4', unit: 'lb' }, today, [], null),
    ).toMatch(/greater than zero/)
    expect(
      validateWeightForm({ date: '2026-12-24', weight: '20', unit: 'lb' }, today, [], null),
    ).toMatch(/between/)
    expect(
      validateWeightForm({ date: '2026-12-24', weight: 'Infinity', unit: 'lb' }, today, [], null),
    ).toMatch(/numeric/)
    expect(
      validateWeightForm({ date: 'not-a-date', weight: '180', unit: 'lb' }, today, [], null),
    ).toMatch(/valid date/)
  })

  it('rejects future dates and duplicate dates unless editing that record', () => {
    expect(
      validateWeightForm({ date: '2026-12-25', weight: '180', unit: 'lb' }, today, [], null),
    ).toMatch(/future/)
    expect(
      validateWeightForm(
        { date: '2026-12-24', weight: '180', unit: 'lb' },
        today,
        ['2026-12-24'],
        null,
      ),
    ).toMatch(/already exists/)
    expect(
      parseWeightForm(
        { date: '2026-12-24', weight: '180', unit: 'lb' },
        today,
        ['2026-12-24'],
        '2026-12-24',
      ),
    ).toEqual({ date: '2026-12-24', weightLbs: 180 })
  })
})

describe('weight history updates', () => {
  it('keeps one weigh-in per date and stays chronological', () => {
    const first = upsertWeighIn([], { date: '2026-12-22', weightLbs: 182 })
    const updated = upsertWeighIn(first, { date: '2026-12-20', weightLbs: 183 })
    const replaced = upsertWeighIn(updated, { date: '2026-12-22', weightLbs: 181 })
    expect(replaced.map((entry) => entry.date)).toEqual(['2026-12-20', '2026-12-22'])
    expect(replaced[1]?.weightLbs).toBe(181)
  })

  it('moves a weigh-in to a new date and deletes by date', () => {
    const moved = replaceWeighInDate(
      [
        { date: '2026-12-20', weightLbs: 183 },
        { date: '2026-12-22', weightLbs: 181 },
      ],
      '2026-12-20',
      { date: '2026-12-21', weightLbs: 182.5 },
    )
    expect(moved).toEqual([
      { date: '2026-12-21', weightLbs: 182.5 },
      { date: '2026-12-22', weightLbs: 181 },
    ])
    expect(removeWeighIn(moved, '2026-12-21')).toEqual([{ date: '2026-12-22', weightLbs: 181 }])
  })

  it('lets the later stored record win for duplicate dates', () => {
    expect(
      dedupeWeighIns([
        { date: '2026-12-24', weightLbs: 180 },
        { date: '2026-12-24', weightLbs: 179 },
      ]),
    ).toEqual([{ date: '2026-12-24', weightLbs: 179 }])
  })
})
