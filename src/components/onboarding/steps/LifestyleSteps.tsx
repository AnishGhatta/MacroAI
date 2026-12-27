import ChoiceGroup from '../../ui/ChoiceGroup.tsx'
import {
  ACTIVITY_OPTIONS,
  EATING_STYLE_OPTIONS,
} from '../../../utils/onboardingOptions.ts'
import { LIMITS } from '../../../utils/validation.ts'
import QuestionStep from '../QuestionStep.tsx'
import { QUESTION_TITLE_ID, describedBy } from '../questionIds.ts'
import type { StepProps } from './types.ts'

export function ActivityStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep
      title="How active are you?"
      helper="Think about a typical week, including work."
      error={error}
    >
      <ChoiceGroup
        name="activity"
        options={ACTIVITY_OPTIONS}
        value={draft.activityLevel}
        onChange={(activityLevel) => onChange({ activityLevel })}
        labelledBy={QUESTION_TITLE_ID}
        describedBy={describedBy(true, error)}
        invalid={error !== null}
      />
    </QuestionStep>
  )
}

export function EatingStyleStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep title="Do you follow a particular eating style?" error={error}>
      <ChoiceGroup
        name="eating-style"
        options={EATING_STYLE_OPTIONS}
        value={draft.eatingStyle}
        onChange={(eatingStyle) => onChange({ eatingStyle })}
        labelledBy={QUESTION_TITLE_ID}
        describedBy={describedBy(false, error)}
        invalid={error !== null}
        columns={2}
      />
    </QuestionStep>
  )
}

export function NotesStep({ draft, error, onChange }: StepProps) {
  return (
    <QuestionStep
      title="Any foods to avoid or dietary notes?"
      helper="Optional. Allergies, dislikes, or anything else we should know."
      error={error}
    >
      <textarea
        id="dietary-notes"
        aria-labelledby={QUESTION_TITLE_ID}
        aria-describedby={describedBy(true, error)}
        aria-invalid={error !== null || undefined}
        rows={5}
        maxLength={LIMITS.notesMaxLength}
        placeholder="e.g. peanut allergy, no shellfish, avoid dairy"
        value={draft.dietaryNotes}
        onChange={(e) => onChange({ dietaryNotes: e.target.value })}
        className="w-full resize-none rounded-xl border border-border bg-elevated p-4 text-base text-fg shadow-card transition-colors placeholder:text-subtle hover:border-border-strong focus:outline-2 focus:outline-focus"
      />
    </QuestionStep>
  )
}
