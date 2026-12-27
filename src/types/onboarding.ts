export type Sex = 'male' | 'female'
export type Goal = 'lose' | 'maintain' | 'gain'
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'very'
  | 'athlete'
export type Pace = 'gentle' | 'steady' | 'aggressive'
export type EatingStyle =
  | 'none'
  | 'high-protein'
  | 'low-carb'
  | 'keto'
  | 'vegetarian'
  | 'vegan'

export type StepId =
  | 'name'
  | 'age'
  | 'sex'
  | 'height'
  | 'weight'
  | 'goal'
  | 'goalWeight'
  | 'activity'
  | 'pace'
  | 'eatingStyle'
  | 'notes'

/** Raw, in-progress answers. Numeric inputs stay as strings while the user types. */
export interface OnboardingDraft {
  firstName: string
  age: string
  sex: Sex | null
  heightFeet: string
  heightInches: string
  weightLbs: string
  goal: Goal | null
  goalWeightLbs: string
  activityLevel: ActivityLevel | null
  pace: Pace | null
  eatingStyle: EatingStyle | null
  dietaryNotes: string
}

/** Fully validated answers. `goalWeightLbs` and `pace` are null when maintaining. */
export interface OnboardingProfile {
  firstName: string
  age: number
  sex: Sex
  heightFeet: number
  heightInches: number
  weightLbs: number
  goal: Goal
  goalWeightLbs: number | null
  activityLevel: ActivityLevel
  pace: Pace | null
  eatingStyle: EatingStyle
  dietaryNotes: string
}
