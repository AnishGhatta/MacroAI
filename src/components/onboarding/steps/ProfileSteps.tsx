import ChoiceGroup from '../../ui/ChoiceGroup.tsx'
import TextField from '../../ui/TextField.tsx'
import { SEX_OPTIONS } from '../../../utils/onboardingOptions.ts'
import QuestionStep from '../QuestionStep.tsx'
import { QUESTION_TITLE_ID, describedBy } from '../questionIds.ts'
import type { StepProps } from './types.ts'

export function NameStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="What's your first name?" error={error}>
      <TextField
        id="first-name"
        label="First name"
        hideLabel
        autoComplete="given-name"
        placeholder="e.g. Alex"
        maxLength={40}
        value={draft.firstName}
        invalid={error !== null}
        aria-describedby={describedBy(false, error)}
        onChange={(e) => onChange({ firstName: e.target.value })}
      />
    </QuestionStep>
  )
}

export function AgeStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="How old are you?" error={error}>
      <TextField
        id="age"
        label="Age"
        hideLabel
        inputMode="numeric"
        suffix="years"
        placeholder="e.g. 30"
        value={draft.age}
        invalid={error !== null}
        aria-describedby={describedBy(false, error)}
        onChange={(e) => onChange({ age: e.target.value })}
      />
    </QuestionStep>
  )
}

export function SexStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep
      title="What's your biological sex?"
      helper="This is used for the metabolic calculation."
      error={error}
    >
      <ChoiceGroup
        name="sex"
        options={SEX_OPTIONS}
        value={draft.sex}
        onChange={(sex) => onChange({ sex })}
        labelledBy={QUESTION_TITLE_ID}
        describedBy={describedBy(true, error)}
        invalid={error !== null}
        columns={2}
      />
    </QuestionStep>
  )
}

export function HeightStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="How tall are you?" error={error}>
      <div
        role="group"
        aria-labelledby={QUESTION_TITLE_ID}
        className="grid grid-cols-2 gap-3"
      >
        <TextField
          id="height-feet"
          label="Feet"
          inputMode="numeric"
          suffix="ft"
          placeholder="5"
          value={draft.heightFeet}
          invalid={error !== null}
          aria-describedby={describedBy(false, error)}
          onChange={(e) => onChange({ heightFeet: e.target.value })}
        />
        <TextField
          id="height-inches"
          label="Inches"
          inputMode="decimal"
          suffix="in"
          placeholder="9"
          value={draft.heightInches}
          invalid={error !== null}
          aria-describedby={describedBy(false, error)}
          onChange={(e) => onChange({ heightInches: e.target.value })}
        />
      </div>
    </QuestionStep>
  )
}

export function WeightStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="What's your current weight?" error={error}>
      <TextField
        id="weight"
        label="Current weight in pounds"
        hideLabel
        inputMode="decimal"
        suffix="lbs"
        placeholder="e.g. 170"
        value={draft.weightLbs}
        invalid={error !== null}
        aria-describedby={describedBy(false, error)}
        onChange={(e) => onChange({ weightLbs: e.target.value })}
      />
    </QuestionStep>
  )
}
