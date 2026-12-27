import type {
  OnboardingDraft,
  OnboardingProfile,
  StepId,
} from '../types/onboarding.ts'
import { feetAndInchesToTotalInches } from './units.ts'

export const LIMITS = {
  age: { min: 18, max: 100 },
  heightFeet: { min: 3, max: 8 },
  weightLbs: { min: 70, max: 700 },
  nameMaxLength: 40,
  notesMaxLength: 500,
  minHealthyBmi: 18.5,
} as const

export const EMPTY_DRAFT: OnboardingDraft = {
  firstName: '',
  age: '',
  sex: null,
  heightFeet: '',
  heightInches: '',
  weightLbs: '',
  goal: null,
  goalWeightLbs: '',
  activityLevel: null,
  pace: null,
  eatingStyle: null,
  dietaryNotes: '',
}

const NAME_PATTERN = /^\p{L}[\p{L}\p{M}\s'’.-]*$/u

/** Parses a numeric text field; returns null for blank or non-numeric input. */
export function parseNumber(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

const inRange = (value: number, min: number, max: number) =>
  value >= min && value <= max

function validateName(draft: OnboardingDraft): string | null {
  const name = draft.firstName.trim()
  if (name === '') return 'Please enter your first name.'
  if (name.length > LIMITS.nameMaxLength) {
    return `Your name can be at most ${LIMITS.nameMaxLength} characters.`
  }
  if (!NAME_PATTERN.test(name)) {
    return 'Please use letters only (spaces, hyphens and apostrophes are fine).'
  }
  return null
}

function validateAge(draft: OnboardingDraft): string | null {
  const age = parseNumber(draft.age)
  if (age === null) return 'Please enter your age as a number.'
  if (!Number.isInteger(age)) return 'Please enter a whole number for your age.'
  if (!inRange(age, LIMITS.age.min, LIMITS.age.max)) {
    return `MacroAI is built for adults. Enter an age between ${LIMITS.age.min} and ${LIMITS.age.max}.`
  }
  return null
}

function validateHeight(draft: OnboardingDraft): string | null {
  const feet = parseNumber(draft.heightFeet)
  const inches = parseNumber(draft.heightInches)
  if (feet === null) return 'Please enter your height in feet.'
  if (!Number.isInteger(feet) || !inRange(feet, LIMITS.heightFeet.min, LIMITS.heightFeet.max)) {
    return `Feet should be a whole number between ${LIMITS.heightFeet.min} and ${LIMITS.heightFeet.max}.`
  }
  if (inches === null) return 'Please enter inches (use 0 if you are exactly on the foot).'
  if (inches < 0 || inches >= 12) return 'Inches should be between 0 and 11.'
  return null
}

function validateWeight(draft: OnboardingDraft): string | null {
  const weight = parseNumber(draft.weightLbs)
  if (weight === null) return 'Please enter your current weight in pounds.'
  if (!inRange(weight, LIMITS.weightLbs.min, LIMITS.weightLbs.max)) {
    return `Enter a weight between ${LIMITS.weightLbs.min} and ${LIMITS.weightLbs.max} lbs.`
  }
  return null
}

/** Lowest goal weight that keeps BMI at or above the healthy minimum. */
export function minGoalWeightLbs(draft: OnboardingDraft): number | null {
  const feet = parseNumber(draft.heightFeet)
  const inches = parseNumber(draft.heightInches)
  if (feet === null || inches === null) return null
  const totalInches = feetAndInchesToTotalInches(feet, inches)
  return Math.ceil((LIMITS.minHealthyBmi * totalInches ** 2) / 703)
}

function validateGoalWeight(draft: OnboardingDraft): string | null {
  const goalWeight = parseNumber(draft.goalWeightLbs)
  const current = parseNumber(draft.weightLbs)
  if (goalWeight === null) return 'Please enter your goal weight in pounds.'
  if (!inRange(goalWeight, LIMITS.weightLbs.min, LIMITS.weightLbs.max)) {
    return `Enter a goal weight between ${LIMITS.weightLbs.min} and ${LIMITS.weightLbs.max} lbs.`
  }
  if (current === null) return null
  if (draft.goal === 'lose' && goalWeight >= current) {
    return `To lose weight, your goal must be below your current weight (${current} lbs).`
  }
  if (draft.goal === 'gain' && goalWeight <= current) {
    return `To gain weight, your goal must be above your current weight (${current} lbs).`
  }
  const floor = minGoalWeightLbs(draft)
  if (draft.goal === 'lose' && floor !== null && goalWeight < floor) {
    return `That goal is below a healthy range for your height. Choose ${floor} lbs or more.`
  }
  return null
}

export function validateStep(
  stepId: StepId,
  draft: OnboardingDraft,
): string | null {
  switch (stepId) {
    case 'name':
      return validateName(draft)
    case 'age':
      return validateAge(draft)
    case 'sex':
      return draft.sex ? null : 'Please select an option to continue.'
    case 'height':
      return validateHeight(draft)
    case 'weight':
      return validateWeight(draft)
    case 'goal':
      return draft.goal ? null : 'Please choose your goal.'
    case 'goalWeight':
      return validateGoalWeight(draft)
    case 'activity':
      return draft.activityLevel ? null : 'Please choose your activity level.'
    case 'pace':
      return draft.pace ? null : 'Please choose a pace.'
    case 'eatingStyle':
      return draft.eatingStyle ? null : 'Please choose an eating style.'
    case 'notes':
      return draft.dietaryNotes.length > LIMITS.notesMaxLength
        ? `Notes can be at most ${LIMITS.notesMaxLength} characters.`
        : null
  }
}

/** Validates every applicable step and converts the draft to typed values. */
export function buildProfile(draft: OnboardingDraft): OnboardingProfile | null {
  const steps: StepId[] = [
    'name', 'age', 'sex', 'height', 'weight', 'goal', 'activity', 'eatingStyle', 'notes',
  ]
  if (draft.goal !== 'maintain') steps.push('goalWeight', 'pace')
  if (steps.some((id) => validateStep(id, draft) !== null)) return null

  const { sex, goal, activityLevel, eatingStyle } = draft
  const age = parseNumber(draft.age)
  const heightFeet = parseNumber(draft.heightFeet)
  const heightInches = parseNumber(draft.heightInches)
  const weightLbs = parseNumber(draft.weightLbs)
  if (
    !sex || !goal || !activityLevel || !eatingStyle ||
    age === null || heightFeet === null || heightInches === null || weightLbs === null
  ) {
    return null
  }

  const maintaining = goal === 'maintain'
  return {
    firstName: draft.firstName.trim(),
    age,
    sex,
    heightFeet,
    heightInches,
    weightLbs,
    goal,
    goalWeightLbs: maintaining ? null : parseNumber(draft.goalWeightLbs),
    activityLevel,
    pace: maintaining ? null : draft.pace,
    eatingStyle,
    dietaryNotes: draft.dietaryNotes.trim(),
  }
}

export function profileToDraft(profile: OnboardingProfile): OnboardingDraft {
  return {
    firstName: profile.firstName,
    age: String(profile.age),
    sex: profile.sex,
    heightFeet: String(profile.heightFeet),
    heightInches: String(profile.heightInches),
    weightLbs: String(profile.weightLbs),
    goal: profile.goal,
    goalWeightLbs: profile.goalWeightLbs === null ? '' : String(profile.goalWeightLbs),
    activityLevel: profile.activityLevel,
    pace: profile.pace,
    eatingStyle: profile.eatingStyle,
    dietaryNotes: profile.dietaryNotes,
  }
}
