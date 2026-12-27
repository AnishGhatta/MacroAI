import type {
  ActivityLevel,
  Goal,
  OnboardingProfile,
  Pace,
  Sex,
} from '../types/onboarding.ts'
import type {
  MacroTargets,
  NutritionPlan,
  PlanTimeline,
} from '../types/plan.ts'
import {
  feetAndInchesToCm,
  flOzToLiters,
  lbsToKg,
  roundTo,
} from './units.ts'

/**
 * Pure nutrition math. No React, DOM, or storage access, so everything here is
 * deterministic and unit-testable.
 */

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  athlete: 1.9,
}

export const LOSS_DEFICIT_KCAL: Record<Pace, number> = {
  gentle: 250,
  steady: 500,
  aggressive: 750,
}

export const GAIN_SURPLUS_KCAL: Record<Pace, number> = {
  gentle: 250,
  steady: 325,
  aggressive: 400,
}

export const MIN_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 }

export const KCAL_PER_LB = 3500
export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const

const FAT_GRAMS_PER_LB = 0.35
const MIN_FAT_GRAMS_PER_LB = 0.25
const DEFAULT_PACE: Pace = 'steady'
const ACTIVITY_ORDER: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'very',
  'athlete',
]
/** Below this weekly rate a "time to goal" estimate is meaningless. */
const MIN_RATE_LBS_PER_WEEK = 0.05

export function calculateBmr(input: {
  sex: Sex
  weightKg: number
  heightCm: number
  age: number
}): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age
  return input.sex === 'male' ? base + 5 : base - 161
}

export function calculateTdee(bmr: number, activity: ActivityLevel): number {
  return bmr * ACTIVITY_MULTIPLIERS[activity]
}

export interface CalorieTarget {
  calories: number
  /** Applied daily difference vs. TDEE (negative = deficit). */
  dailyDifference: number
  floorApplied: boolean
}

export function calculateCalorieTarget(input: {
  tdee: number
  goal: Goal
  pace: Pace | null
  sex: Sex
}): CalorieTarget {
  const tdee = Math.round(input.tdee)
  const pace = input.pace ?? DEFAULT_PACE

  if (input.goal === 'maintain') {
    return { calories: tdee, dailyDifference: 0, floorApplied: false }
  }
  if (input.goal === 'gain') {
    const calories = tdee + GAIN_SURPLUS_KCAL[pace]
    return { calories, dailyDifference: calories - tdee, floorApplied: false }
  }

  const requested = tdee - LOSS_DEFICIT_KCAL[pace]
  const floor = MIN_CALORIES[input.sex]
  // The safety floor wins. For very small TDEEs this can sit at or above
  // maintenance, which the timeline logic treats as "no weight loss expected".
  const calories = Math.max(requested, floor)
  return {
    calories,
    dailyDifference: calories - tdee,
    floorApplied: requested < floor,
  }
}

function proteinGramsPerLb(goal: Goal, activity: ActivityLevel): number {
  if (goal === 'lose' || activity === 'athlete') return 1.0
  return goal === 'gain' ? 0.9 : 0.8
}

export function calculateMacros(input: {
  calories: number
  weightLbs: number
  goal: Goal
  activity: ActivityLevel
}): MacroTargets {
  const { calories, weightLbs } = input
  let protein = weightLbs * proteinGramsPerLb(input.goal, input.activity)
  let fat = weightLbs * FAT_GRAMS_PER_LB
  const kcal = (p: number, f: number) =>
    p * KCAL_PER_GRAM.protein + f * KCAL_PER_GRAM.fat

  // Very low calorie targets for heavier people can't fit the default protein
  // and fat. Trim fat to its floor first, then protein, so carbs stay >= 0
  // and macros never sum to more than the calorie target.
  if (kcal(protein, fat) > calories) {
    const fatRoom = (calories - protein * KCAL_PER_GRAM.protein) / KCAL_PER_GRAM.fat
    fat = Math.min(fat, Math.max(fatRoom, weightLbs * MIN_FAT_GRAMS_PER_LB))
  }
  if (kcal(protein, fat) > calories) {
    protein = Math.max(0, (calories - fat * KCAL_PER_GRAM.fat) / KCAL_PER_GRAM.protein)
  }

  const remaining = calories - kcal(protein, fat)
  const carbs = Math.max(0, remaining / KCAL_PER_GRAM.carbs)
  return {
    proteinGrams: Math.round(protein),
    carbGrams: Math.round(carbs),
    fatGrams: Math.round(fat),
  }
}

/** 0.5 oz/lb for sedentary up to 0.9 oz/lb for athletes, shown in liters. */
export function calculateWaterLiters(
  weightLbs: number,
  activity: ActivityLevel,
): number {
  const ouncesPerLb = 0.5 + 0.1 * ACTIVITY_ORDER.indexOf(activity)
  return roundTo(flOzToLiters(weightLbs * ouncesPerLb), 1)
}

export function calculateWeeklyChangeLbs(dailyDifference: number): number {
  return roundTo((dailyDifference * 7) / KCAL_PER_LB, 2)
}

/**
 * Returns null when no estimate makes sense: maintaining, a near-zero rate
 * (e.g. the calorie floor removed the deficit), or a goal weight on the wrong
 * side of the current weight for the chosen goal.
 */
export function calculateTimeline(input: {
  goal: Goal
  currentLbs: number
  goalLbs: number | null
  dailyDifference: number
}): PlanTimeline | null {
  const { goal, currentLbs, goalLbs, dailyDifference } = input
  if (goal === 'maintain' || goalLbs === null) return null

  const weeklyLbs = (dailyDifference * 7) / KCAL_PER_LB
  const movingTowardGoal =
    goal === 'lose'
      ? weeklyLbs < 0 && goalLbs < currentLbs
      : weeklyLbs > 0 && goalLbs > currentLbs
  const lbsPerWeek = Math.abs(weeklyLbs)
  if (!movingTowardGoal || lbsPerWeek < MIN_RATE_LBS_PER_WEEK) return null

  const weeks = Math.max(1, Math.ceil(Math.abs(currentLbs - goalLbs) / lbsPerWeek))
  return { weeks, lbsPerWeek: roundTo(lbsPerWeek, 2) }
}

export function calculatePlan(profile: OnboardingProfile): NutritionPlan {
  const bmr = calculateBmr({
    sex: profile.sex,
    weightKg: lbsToKg(profile.weightLbs),
    heightCm: feetAndInchesToCm(profile.heightFeet, profile.heightInches),
    age: profile.age,
  })
  const tdee = calculateTdee(bmr, profile.activityLevel)
  const target = calculateCalorieTarget({
    tdee,
    goal: profile.goal,
    pace: profile.pace,
    sex: profile.sex,
  })

  return {
    goal: profile.goal,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorieTarget: target.calories,
    dailyCalorieDifference: target.dailyDifference,
    calorieFloorApplied: target.floorApplied,
    macros: calculateMacros({
      calories: target.calories,
      weightLbs: profile.weightLbs,
      goal: profile.goal,
      activity: profile.activityLevel,
    }),
    waterLiters: calculateWaterLiters(profile.weightLbs, profile.activityLevel),
    weeklyChangeLbs: calculateWeeklyChangeLbs(target.dailyDifference),
    timeline: calculateTimeline({
      goal: profile.goal,
      currentLbs: profile.weightLbs,
      goalLbs: profile.goalWeightLbs,
      dailyDifference: target.dailyDifference,
    }),
  }
}
