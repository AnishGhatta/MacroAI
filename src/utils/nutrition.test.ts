import { describe, expect, it } from 'vitest'
import type { OnboardingProfile } from '../types/onboarding.ts'
import {
  calculateBmr,
  calculateCalorieTarget,
  calculateMacros,
  calculatePlan,
  calculateTdee,
  calculateTimeline,
  calculateWaterLiters,
} from './nutrition.ts'
import { feetAndInchesToCm, lbsToKg } from './units.ts'

const baseProfile: OnboardingProfile = {
  firstName: 'Alex',
  age: 30,
  sex: 'male',
  heightFeet: 5,
  heightInches: 11,
  weightLbs: 200,
  goal: 'lose',
  goalWeightLbs: 180,
  activityLevel: 'moderate',
  pace: 'steady',
  eatingStyle: 'none',
  dietaryNotes: '',
}

describe('unit conversion', () => {
  it('converts lbs and feet/inches', () => {
    expect(lbsToKg(200)).toBeCloseTo(90.718, 3)
    expect(feetAndInchesToCm(5, 11)).toBeCloseTo(180.34, 2)
  })
})

describe('BMR / TDEE', () => {
  it('matches Mifflin-St Jeor for known values', () => {
    expect(calculateBmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 })).toBe(1780)
    expect(calculateBmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 25 })).toBeCloseTo(1345.25, 2)
  })

  it('applies activity multipliers', () => {
    expect(calculateTdee(1000, 'sedentary')).toBeCloseTo(1200)
    expect(calculateTdee(1000, 'light')).toBeCloseTo(1375)
    expect(calculateTdee(1000, 'moderate')).toBeCloseTo(1550)
    expect(calculateTdee(1000, 'very')).toBeCloseTo(1725)
    expect(calculateTdee(1000, 'athlete')).toBeCloseTo(1900)
  })
})

describe('calorie target', () => {
  it('applies deficits by pace', () => {
    for (const [pace, diff] of [['gentle', 250], ['steady', 500], ['aggressive', 750]] as const) {
      const t = calculateCalorieTarget({ tdee: 2500, goal: 'lose', pace, sex: 'male' })
      expect(t.calories).toBe(2500 - diff)
      expect(t.dailyDifference).toBe(-diff)
      expect(t.floorApplied).toBe(false)
    }
  })

  it('applies surpluses by pace and ignores pace when maintaining', () => {
    expect(calculateCalorieTarget({ tdee: 2000, goal: 'gain', pace: 'gentle', sex: 'male' }).calories).toBe(2250)
    expect(calculateCalorieTarget({ tdee: 2000, goal: 'gain', pace: 'steady', sex: 'male' }).calories).toBe(2325)
    expect(calculateCalorieTarget({ tdee: 2000, goal: 'gain', pace: 'aggressive', sex: 'male' }).calories).toBe(2400)
    expect(calculateCalorieTarget({ tdee: 2000, goal: 'maintain', pace: null, sex: 'female' }).calories).toBe(2000)
  })

  it('enforces the calorie floor and reports the applied difference', () => {
    const male = calculateCalorieTarget({ tdee: 1800, goal: 'lose', pace: 'aggressive', sex: 'male' })
    expect(male).toEqual({ calories: 1500, dailyDifference: -300, floorApplied: true })
    const female = calculateCalorieTarget({ tdee: 1500, goal: 'lose', pace: 'steady', sex: 'female' })
    expect(female.calories).toBe(1200)
  })

  it('keeps the floor even when it sits above maintenance', () => {
    const t = calculateCalorieTarget({ tdee: 1400, goal: 'lose', pace: 'steady', sex: 'male' })
    expect(t).toEqual({ calories: 1500, dailyDifference: 100, floorApplied: true })
    expect(calculateTimeline({ goal: 'lose', currentLbs: 200, goalLbs: 180, dailyDifference: 100 })).toBeNull()
  })
})

describe('macros', () => {
  it('uses 1 g/lb protein when losing, 0.35 g/lb fat, carbs from the remainder', () => {
    const m = calculateMacros({ calories: 2000, weightLbs: 200, goal: 'lose', activity: 'moderate' })
    expect(m).toEqual({ proteinGrams: 200, fatGrams: 70, carbGrams: Math.round((2000 - 800 - 630) / 4) })
  })

  it('uses 0.8 g/lb when maintaining a non-athlete, 1 g/lb for athletes', () => {
    expect(calculateMacros({ calories: 2500, weightLbs: 150, goal: 'maintain', activity: 'light' }).proteinGrams).toBe(120)
    expect(calculateMacros({ calories: 2500, weightLbs: 150, goal: 'maintain', activity: 'athlete' }).proteinGrams).toBe(150)
  })

  it('never returns negative carbs and never exceeds the calorie target', () => {
    const m = calculateMacros({ calories: 1500, weightLbs: 320, goal: 'lose', activity: 'sedentary' })
    expect(m.carbGrams).toBe(0)
    expect(m.proteinGrams * 4 + m.fatGrams * 9).toBeLessThanOrEqual(1500 + 10)
  })
})

describe('water', () => {
  it('stays within 0.5-1.0 oz/lb and is reported in liters', () => {
    const low = calculateWaterLiters(200, 'sedentary')
    const high = calculateWaterLiters(200, 'athlete')
    expect(low).toBeCloseTo(200 * 0.5 * 0.0295735, 1)
    expect(high).toBeLessThanOrEqual(200 * 1.0 * 0.0295735)
    expect(high).toBeGreaterThan(low)
  })
})

describe('timeline', () => {
  it('computes weeks from the applied daily difference', () => {
    // 500 kcal/day => 1 lb/week; 20 lbs => 20 weeks
    expect(calculateTimeline({ goal: 'lose', currentLbs: 200, goalLbs: 180, dailyDifference: -500 }))
      .toEqual({ weeks: 20, lbsPerWeek: 1 })
    expect(calculateTimeline({ goal: 'gain', currentLbs: 150, goalLbs: 160, dailyDifference: 250 }))
      .toEqual({ weeks: 20, lbsPerWeek: 0.5 })
  })

  it('returns null for maintain, zero rate, or goal on the wrong side', () => {
    expect(calculateTimeline({ goal: 'maintain', currentLbs: 200, goalLbs: null, dailyDifference: 0 })).toBeNull()
    expect(calculateTimeline({ goal: 'lose', currentLbs: 200, goalLbs: 180, dailyDifference: 0 })).toBeNull()
    expect(calculateTimeline({ goal: 'lose', currentLbs: 200, goalLbs: 180, dailyDifference: -3 })).toBeNull()
    expect(calculateTimeline({ goal: 'lose', currentLbs: 200, goalLbs: 220, dailyDifference: -500 })).toBeNull()
    expect(calculateTimeline({ goal: 'gain', currentLbs: 200, goalLbs: 180, dailyDifference: 250 })).toBeNull()
  })
})

describe('calculatePlan', () => {
  it('builds a consistent plan for a losing profile', () => {
    const plan = calculatePlan(baseProfile)
    // 10*90.718 + 6.25*180.34 - 150 + 5 = 1889.3 -> *1.55 = 2928.4
    expect(plan.bmr).toBe(1889)
    expect(plan.tdee).toBe(2928)
    expect(plan.calorieTarget).toBe(2428)
    expect(plan.dailyCalorieDifference).toBe(-500)
    expect(plan.weeklyChangeLbs).toBe(-1)
    expect(plan.timeline).toEqual({ weeks: 20, lbsPerWeek: 1 })
    expect(plan.calorieFloorApplied).toBe(false)
  })

  it('has no timeline and zero change when maintaining', () => {
    const plan = calculatePlan({ ...baseProfile, goal: 'maintain', goalWeightLbs: null, pace: null })
    expect(plan.calorieTarget).toBe(plan.tdee)
    expect(plan.weeklyChangeLbs).toBe(0)
    expect(plan.timeline).toBeNull()
  })

  it('applies the floor and uses the real post-floor difference', () => {
    const plan = calculatePlan({
      ...baseProfile, sex: 'female', age: 60, weightLbs: 110, heightFeet: 5, heightInches: 0,
      activityLevel: 'sedentary', goalWeightLbs: 100, pace: 'aggressive',
    })
    expect(plan.calorieTarget).toBeGreaterThanOrEqual(1200)
    expect(plan.calorieFloorApplied).toBe(true)
    expect(plan.calorieTarget).toBe(1200)
    expect(plan.dailyCalorieDifference).toBe(1200 - plan.tdee)
    expect(plan.timeline).toBeNull()
  })
})
