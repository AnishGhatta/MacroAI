import { describe, expect, it } from 'vitest'
import { EMPTY_DRAFT, buildProfile, validateStep } from './validation.ts'
import type { OnboardingDraft } from '../types/onboarding.ts'

const valid: OnboardingDraft = {
  firstName: ' Alex ',
  age: '30',
  sex: 'male',
  heightFeet: '5',
  heightInches: '10',
  weightLbs: '180',
  goal: 'lose',
  goalWeightLbs: '165',
  activityLevel: 'light',
  pace: 'steady',
  eatingStyle: 'none',
  dietaryNotes: '',
}

describe('validateStep', () => {
  it('rejects empty and invalid values with messages', () => {
    expect(validateStep('name', EMPTY_DRAFT)).toMatch(/first name/i)
    expect(validateStep('age', { ...valid, age: '17' })).toMatch(/adults/i)
    expect(validateStep('age', { ...valid, age: '30.5' })).toMatch(/whole/i)
    expect(validateStep('sex', EMPTY_DRAFT)).not.toBeNull()
    expect(validateStep('height', { ...valid, heightInches: '12' })).toMatch(/inches/i)
    expect(validateStep('weight', { ...valid, weightLbs: 'abc' })).not.toBeNull()
  })

  it('checks goal weight against the goal direction and a healthy BMI floor', () => {
    expect(validateStep('goalWeight', { ...valid, goalWeightLbs: '190' })).toMatch(/below/i)
    expect(validateStep('goalWeight', { ...valid, goal: 'gain', goalWeightLbs: '170' })).toMatch(/above/i)
    expect(validateStep('goalWeight', { ...valid, goalWeightLbs: '100' })).toMatch(/healthy/i)
    expect(validateStep('goalWeight', valid)).toBeNull()
  })
})

describe('buildProfile', () => {
  it('builds typed values and trims the name', () => {
    expect(buildProfile(valid)).toMatchObject({ firstName: 'Alex', age: 30, goalWeightLbs: 165, pace: 'steady' })
  })

  it('drops goal weight and pace when maintaining, even if stale values exist', () => {
    const profile = buildProfile({ ...valid, goal: 'maintain', goalWeightLbs: '9999' })
    expect(profile).toMatchObject({ goalWeightLbs: null, pace: null })
  })

  it('returns null when incomplete', () => {
    expect(buildProfile({ ...valid, activityLevel: null })).toBeNull()
  })
})
