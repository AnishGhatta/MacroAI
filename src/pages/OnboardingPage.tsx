import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import StepContent from '../components/onboarding/StepContent.tsx'
import Button from '../components/ui/Button.tsx'
import Card from '../components/ui/Card.tsx'
import PageShell from '../components/ui/PageShell.tsx'
import ProgressBar from '../components/ui/ProgressBar.tsx'
import { useStepFocus } from '../hooks/useStepFocus.ts'
import type { OnboardingDraft, StepId } from '../types/onboarding.ts'
import { getVisibleSteps } from '../utils/onboardingOptions.ts'
import { validateStep } from '../utils/validation.ts'

interface OnboardingPageProps {
  draft: OnboardingDraft
  stepId: StepId
  persistError?: string | null
  onDraftChange: (patch: Partial<OnboardingDraft>) => void
  onStepChange: (stepId: StepId) => void
  onExitToWelcome: () => void
  onFinish: () => void
}

type Direction = 'forward' | 'back'

export default function OnboardingPage({
  draft,
  stepId,
  persistError,
  onDraftChange,
  onStepChange,
  onExitToWelcome,
  onFinish,
}: OnboardingPageProps) {
  const [error, setError] = useState<string | null>(null)
  const [errorCount, setErrorCount] = useState(0)
  const [direction, setDirection] = useState<Direction>('forward')
  const stepRef = useRef<HTMLDivElement>(null)
  useStepFocus(stepRef, stepId, errorCount)

  const steps = getVisibleSteps(draft.goal)
  const index = Math.max(0, steps.indexOf(stepId))
  const isLast = index === steps.length - 1

  const goTo = (target: StepId, dir: Direction) => {
    setError(null)
    setDirection(dir)
    onStepChange(target)
  }

  const handleNext = (event: FormEvent) => {
    event.preventDefault()
    const message = validateStep(stepId, draft)
    if (message) {
      setError(message)
      setErrorCount((n) => n + 1)
      return
    }
    const next = steps[index + 1]
    if (next) goTo(next, 'forward')
    else onFinish()
  }

  const handleBack = () => {
    const previous = steps[index - 1]
    if (previous) goTo(previous, 'back')
    else onExitToWelcome()
  }

  const handleChange = (patch: Partial<OnboardingDraft>) => {
    setError(null)
    onDraftChange(patch)
  }

  return (
    <PageShell width="max-w-2xl">
      <Card className="p-5 sm:p-7 lg:p-8">
        <ProgressBar current={index + 1} total={steps.length} />
        {persistError && (
          <p className="mt-4 text-sm font-medium text-warning" role="alert">
            {persistError}
          </p>
        )}
        <form onSubmit={handleNext} noValidate className="mt-7">
          <div
            key={stepId}
            ref={stepRef}
            className={
              direction === 'forward'
                ? 'motion-safe:animate-step-forward'
                : 'motion-safe:animate-step-back'
            }
          >
            <StepContent
              stepId={stepId}
              draft={draft}
              error={error}
              onChange={handleChange}
            />
          </div>
          <div className="mt-8 flex gap-3 border-t border-border pt-6 pb-[env(safe-area-inset-bottom)]">
            <Button variant="secondary" onClick={handleBack} className="w-28">
              Back
            </Button>
            <Button type="submit" className="flex-1">
              {isLast ? 'See my plan' : 'Next'}
            </Button>
          </div>
        </form>
      </Card>
    </PageShell>
  )
}
