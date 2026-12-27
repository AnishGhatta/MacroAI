import type { OnboardingDraft } from '../../../types/onboarding.ts'

export interface StepProps {
  draft: OnboardingDraft
  error: string | null
  onChange: (patch: Partial<OnboardingDraft>) => void
}
