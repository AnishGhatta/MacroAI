import { describe, expect, it } from 'vitest'
import type { OnboardingDraft } from '../types/onboarding.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import { EMPTY_DRAFT } from '../utils/validation.ts'
import { resolveInitialState } from './useAppState.ts'

const draft: OnboardingDraft = {
  ...EMPTY_DRAFT,
  firstName: 'Alex',
  age: '30',
}

const completed = {
  profile: {
    firstName: 'Sam',
    age: 40,
    sex: 'female',
    heightFeet: 5,
    heightInches: 6,
    weightLbs: 160,
    goal: 'maintain',
    goalWeightLbs: null,
    activityLevel: 'moderate',
    pace: null,
    eatingStyle: 'vegan',
    dietaryNotes: '',
  },
  plan: {
    goal: 'maintain',
    bmr: 1,
    tdee: 1,
    calorieTarget: 1,
    dailyCalorieDifference: 0,
    calorieFloorApplied: false,
    macros: { proteinGrams: 1, carbGrams: 1, fatGrams: 1 },
    waterLiters: 2,
    weeklyChangeLbs: 0,
    timeline: null,
  },
  completedAt: 'x',
} satisfies CompletedOnboarding

describe('resolveInitialState', () => {
  it('opens welcome when storage is empty', () => {
    expect(resolveInitialState({ progress: null, completed: null })).toMatchObject({
      view: 'welcome',
      draft: EMPTY_DRAFT,
      stepId: 'name',
    })
  })

  it('resumes onboarding from in-progress answers', () => {
    const state = resolveInitialState({
      progress: { draft, stepId: 'activity' },
      completed: null,
    })
    expect(state).toMatchObject({ view: 'onboarding', stepId: 'activity', draft })
  })

  it('opens the saved plan when there is no in-progress draft', () => {
    const state = resolveInitialState({ progress: null, completed })
    expect(state.view).toBe('dashboard')
    expect(state.draft.firstName).toBe('Sam')
    expect(state.completed).toBe(completed)
  })

  it('keeps Adjust/Edit progress instead of jumping back to the saved plan', () => {
    const state = resolveInitialState({
      progress: { draft, stepId: 'notes' },
      completed,
    })
    expect(state.view).toBe('onboarding')
    expect(state.draft.firstName).toBe('Alex')
    expect(state.completed).toBe(completed)
  })
})
