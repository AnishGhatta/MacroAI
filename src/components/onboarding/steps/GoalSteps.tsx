import ChoiceGroup from '../../ui/ChoiceGroup.tsx'
import TextField from '../../ui/TextField.tsx'
import {
  GOAL_OPTIONS,
  getPaceOptions,
} from '../../../utils/onboardingOptions.ts'
import { minGoalWeightLbs } from '../../../utils/validation.ts'
import QuestionStep from '../QuestionStep.tsx'
import { QUESTION_TITLE_ID, describedBy } from '../questionIds.ts'
import type { StepProps } from './types.ts'

export function GoalStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="What's your goal?" error={error}>
      <ChoiceGroup
        name="goal"
        options={GOAL_OPTIONS}
        value={draft.goal}
        onChange={(goal) => onChange({ goal })}
        labelledBy={QUESTION_TITLE_ID}
        describedBy={describedBy(false, error)}
        invalid={error !== null}
      />
    </QuestionStep>
  )
}

export function GoalWeightStep({ draft, error, onChange }: StepProps) {
  const floor = draft.goal === 'lose' ? minGoalWeightLbs(draft) : null
  const helper = floor
    ? `For your height, we recommend staying at ${floor} lbs or above.`
    : undefined
  return (
    <QuestionStep title="What's your goal weight?" helper={helper} error={error}>
      <TextField
        id="goal-weight"
        label="Goal weight in pounds"
        hideLabel
        inputMode="decimal"
        suffix="lbs"
        placeholder="e.g. 155"
        value={draft.goalWeightLbs}
        invalid={error !== null}
        aria-describedby={describedBy(helper !== undefined, error)}
        onChange={(e) => onChange({ goalWeightLbs: e.target.value })}
      />
    </QuestionStep>
  )
}

export function PaceStep({ draft, error, onChange }: StepProps) {
  const verb = draft.goal === 'gain' ? 'gain' : 'lose'
  return (
    <QuestionStep
      title={`How quickly do you want to ${verb} weight?`}
      helper="You can always adjust this later."
      error={error}
    >
      <ChoiceGroup
        name="pace"
        options={getPaceOptions(draft.goal)}
        value={draft.pace}
        onChange={(pace) => onChange({ pace })}
        labelledBy={QUESTION_TITLE_ID}
        describedBy={describedBy(true, error)}
        invalid={error !== null}
      />
    </QuestionStep>
  )
}
