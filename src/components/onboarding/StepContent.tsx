import type { ReactNode } from 'react'
import type { StepId } from '../../types/onboarding.ts'
import {
  GoalStep,
  GoalWeightStep,
  PaceStep,
} from './steps/GoalSteps.tsx'
import {
  ActivityStep,
  EatingStyleStep,
  NotesStep,
} from './steps/LifestyleSteps.tsx'
import {
  AgeStep,
  HeightStep,
  NameStep,
  SexStep,
  WeightStep,
} from './steps/ProfileSteps.tsx'
import type { StepProps } from './steps/types.ts'

const STEP_COMPONENTS: Record<StepId, (props: StepProps) => ReactNode> = {
  name: NameStep,
  age: AgeStep,
  sex: SexStep,
  height: HeightStep,
  weight: WeightStep,
  goal: GoalStep,
  goalWeight: GoalWeightStep,
  activity: ActivityStep,
  pace: PaceStep,
  eatingStyle: EatingStyleStep,
  notes: NotesStep,
}

export default function StepContent({
  stepId,
  ...props
}: StepProps & { stepId: StepId }) {
  const Step = STEP_COMPONENTS[stepId]
  return <Step {...props} />
}
