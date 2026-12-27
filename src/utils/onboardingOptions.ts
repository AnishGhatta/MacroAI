import type {
  ActivityLevel,
  EatingStyle,
  Goal,
  Pace,
  Sex,
  StepId,
} from '../types/onboarding.ts'
import {
  GAIN_SURPLUS_KCAL,
  KCAL_PER_LB,
  LOSS_DEFICIT_KCAL,
} from './nutrition.ts'

export interface Option<T extends string> {
  value: T
  label: string
  description?: string
}

export const SEX_OPTIONS: Option<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
]

export const GOAL_OPTIONS: Option<Goal>[] = [
  { value: 'lose', label: 'Lose weight', description: 'Eat in a calorie deficit' },
  { value: 'maintain', label: 'Maintain weight', description: 'Stay where you are' },
  { value: 'gain', label: 'Gain weight', description: 'Eat in a calorie surplus' },
]

export const ACTIVITY_OPTIONS: Option<ActivityLevel>[] = [
  { value: 'sedentary', label: 'Sedentary', description: 'Desk job, little to no exercise' },
  { value: 'light', label: 'Lightly active', description: 'Light exercise 1–3 days a week' },
  { value: 'moderate', label: 'Moderately active', description: 'Moderate exercise 3–5 days a week' },
  { value: 'very', label: 'Very active', description: 'Hard exercise 6–7 days a week' },
  { value: 'athlete', label: 'Athlete', description: 'Intense daily training or a physical job' },
]

export const EATING_STYLE_OPTIONS: Option<EatingStyle>[] = [
  { value: 'none', label: 'No preference' },
  { value: 'high-protein', label: 'High protein' },
  { value: 'low-carb', label: 'Low carb' },
  { value: 'keto', label: 'Keto' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
]

const PACE_LABELS: Record<Pace, string> = {
  gentle: 'Gentle',
  steady: 'Steady',
  aggressive: 'Aggressive',
}

const PACE_BLURBS: Record<Pace, string> = {
  gentle: 'Easiest to stick with',
  steady: 'A balanced, sustainable pace',
  aggressive: 'Fastest results, hardest to maintain',
}

/** Pace options for a weight-change goal, with rates derived from the calc constants. */
export function getPaceOptions(goal: Goal | null): Option<Pace>[] {
  const table = goal === 'gain' ? GAIN_SURPLUS_KCAL : LOSS_DEFICIT_KCAL
  return (['gentle', 'steady', 'aggressive'] as const).map((pace) => {
    const kcal = table[pace]
    const rate = ((kcal * 7) / KCAL_PER_LB).toFixed(1)
    return {
      value: pace,
      label: PACE_LABELS[pace],
      description: `${PACE_BLURBS[pace]} · about ${rate} lb/week`,
    }
  })
}

export const optionLabel = <T extends string>(
  options: Option<T>[],
  value: T,
): string => options.find((o) => o.value === value)?.label ?? value

/** Ordered list of steps; goal weight and pace are skipped when maintaining. */
export function getVisibleSteps(goal: Goal | null): StepId[] {
  const all: StepId[] = [
    'name', 'age', 'sex', 'height', 'weight', 'goal', 'goalWeight',
    'activity', 'pace', 'eatingStyle', 'notes',
  ]
  return goal === 'maintain'
    ? all.filter((id) => id !== 'goalWeight' && id !== 'pace')
    : all
}
