import { describe, expect, it } from 'vitest'
import { calculatePlan } from './nutrition.ts'
import { buildWeightAnalytics, compareWeightGoal } from './weightAnalytics.ts'
import { mapWeightChartPoints, weightChartScale } from './weightCharts.ts'

const today = new Date(2026, 11, 24)

const history = [
  { date: '2026-12-10', weightLbs: 190 },
  { date: '2026-12-18', weightLbs: 188 },
  { date: '2026-12-24', weightLbs: 186 },
]

describe('buildWeightAnalytics', () => {
  it('keeps overall latest weight separate from the selected range', () => {
    const analytics = buildWeightAnalytics({
      records: history,
      rangeId: '7d',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.latestRecorded?.date).toBe('2026-12-24')
    expect(analytics.rangeRecords.map((entry) => entry.date)).toEqual(['2026-12-18', '2026-12-24'])
    expect(analytics.periodChangeLbs).toBe(-2)
    expect(analytics.overallChangeLbs).toBe(-4)
    expect(analytics.firstRecorded?.weightLbs).toBe(190)
  })

  it('leaves period change unavailable with fewer than two observations', () => {
    const analytics = buildWeightAnalytics({
      records: [{ date: '2026-12-24', weightLbs: 186 }],
      rangeId: '7d',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.periodChangeLbs).toBeNull()
    expect(analytics.overallChangeLbs).toBeNull()
  })

  it('does not treat onboarding weight as a recorded weigh-in', () => {
    const analytics = buildWeightAnalytics({
      records: [],
      rangeId: 'all',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.weighInCount).toBe(0)
    expect(analytics.latestRecorded).toBeNull()
    expect(analytics.profileWeightLbs).toBe(190)
    expect(analytics.goal.status).toBe('missing-weight')
  })

  it('filters sparse measurements to the selected range without inventing days', () => {
    const analytics = buildWeightAnalytics({
      records: history,
      rangeId: '7d',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.rangeRecords).toHaveLength(2)
  })

  it('keeps overall latest weight when the selected range has no weigh-ins', () => {
    const analytics = buildWeightAnalytics({
      records: [{ date: '2026-12-01', weightLbs: 190 }],
      rangeId: '7d',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.latestRecorded?.date).toBe('2026-12-01')
    expect(analytics.latestInRange).toBeNull()
    expect(analytics.rangeRecords).toEqual([])
    expect(analytics.periodChangeLbs).toBeNull()
  })

  it('maps sparse chart points without inventing days', () => {
    const analytics = buildWeightAnalytics({
      records: history,
      rangeId: '7d',
      today,
      profileWeightLbs: 190,
      goal: 'lose',
      goalWeightLbs: 170,
    })
    expect(analytics.rangeRecords).toHaveLength(2)
    expect(mapWeightChartPoints(analytics.rangeRecords, analytics.range.start)).toEqual([
      { date: '2026-12-18', weightLbs: 188, dayOffset: 0 },
      { date: '2026-12-24', weightLbs: 186, dayOffset: 6 },
    ])
  })
})

describe('compareWeightGoal', () => {
  it('calculates loss, gain, reached, exceeded, and away-from-goal progress', () => {
    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 180,
        goalWeightLbs: 170,
        baselineWeightLbs: 190,
      }).progressPercent,
    ).toBe(50)

    expect(
      compareWeightGoal({
        goal: 'gain',
        latestWeightLbs: 165,
        goalWeightLbs: 180,
        baselineWeightLbs: 160,
      }).progressPercent,
    ).toBe(25)

    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 170,
        goalWeightLbs: 170,
        baselineWeightLbs: 190,
      }).status,
    ).toBe('reached')

    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 165,
        goalWeightLbs: 170,
        baselineWeightLbs: 190,
      }).status,
    ).toBe('exceeded')

    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 192,
        goalWeightLbs: 170,
        baselineWeightLbs: 190,
      }).status,
    ).toBe('away')
  })

  it('handles maintenance, missing goals, and a zero baseline span', () => {
    expect(
      compareWeightGoal({
        goal: 'maintain',
        latestWeightLbs: 182,
        goalWeightLbs: 180,
        baselineWeightLbs: 181,
      }),
    ).toMatchObject({ status: 'maintenance', progressPercent: null, distanceLbs: 2 })

    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 180,
        goalWeightLbs: null,
        baselineWeightLbs: 190,
      }).status,
    ).toBe('missing-goal')

    expect(
      compareWeightGoal({
        goal: 'lose',
        latestWeightLbs: 180,
        goalWeightLbs: 180,
        baselineWeightLbs: 180,
      }).status,
    ).toBe('undefined-baseline')
  })
})

describe('weight chart scale and plan independence', () => {
  it('omits a distant goal from the chart scale', () => {
    const scale = weightChartScale([188, 186], 140)
    expect(scale.includeGoal).toBe(false)
    expect(scale.max - scale.min).toBeGreaterThanOrEqual(8)
  })

  it('does not change nutrition plan outputs when weigh-ins are recorded', () => {
    const profile = {
      firstName: 'Riley',
      age: 34,
      sex: 'female' as const,
      heightFeet: 5,
      heightInches: 7,
      weightLbs: 168,
      goal: 'maintain' as const,
      goalWeightLbs: 168,
      activityLevel: 'light' as const,
      pace: 'steady' as const,
      eatingStyle: 'none' as const,
      dietaryNotes: '',
    }
    const before = calculatePlan(profile)
    buildWeightAnalytics({
      records: history,
      rangeId: '30d',
      today,
      profileWeightLbs: profile.weightLbs,
      goal: profile.goal,
      goalWeightLbs: profile.goalWeightLbs,
    })
    expect(calculatePlan(profile)).toEqual(before)
    expect(profile.weightLbs).toBe(168)
    expect(profile.goalWeightLbs).toBe(168)
  })
})
