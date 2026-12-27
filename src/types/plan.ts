import type { Goal, OnboardingProfile } from './onboarding.ts'

export interface MacroTargets {
  proteinGrams: number
  carbGrams: number
  fatGrams: number
}

export interface PlanTimeline {
  /** Estimated weeks to reach the goal weight (rounded up, at least 1). */
  weeks: number
  /** Absolute rate of change used for the estimate. */
  lbsPerWeek: number
}

export interface NutritionPlan {
  goal: Goal
  bmr: number
  tdee: number
  calorieTarget: number
  /** Applied daily difference vs. TDEE: negative = deficit, positive = surplus. */
  dailyCalorieDifference: number
  /** True when the safety minimum limited a requested deficit. */
  calorieFloorApplied: boolean
  macros: MacroTargets
  waterLiters: number
  /** Signed estimated weekly change in lbs (negative = loss). */
  weeklyChangeLbs: number
  /** Null for maintenance, or when no meaningful rate of change exists. */
  timeline: PlanTimeline | null
}

export interface CompletedOnboarding {
  profile: OnboardingProfile
  plan: NutritionPlan
  completedAt: string
}
