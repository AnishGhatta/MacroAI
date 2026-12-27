import { useId } from 'react'
import type { FormEvent } from 'react'
import { MEAL_DESCRIPTION_MAX, MEAL_DESCRIPTION_MIN } from '../../services/mealParse/client.ts'
import Button from '../ui/Button.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

const EXAMPLES = [
  '3 scrambled eggs, two slices of toast, and a banana',
  'Grilled chicken, rice, and broccoli',
  'Greek yogurt with blueberries',
]

interface MealDescribeFormProps {
  value: string
  analyzing: boolean
  statusMessage?: string
  error?: string | null
  onChange: (value: string) => void
  onAnalyze: () => void
  onCancel: () => void
}

export default function MealDescribeForm({
  value,
  analyzing,
  statusMessage,
  error,
  onChange,
  onAnalyze,
  onCancel,
}: MealDescribeFormProps) {
  const fieldId = useId()
  const counterId = useId()
  const trimmed = value.trim()
  const canSubmit =
    !analyzing && trimmed.length >= MEAL_DESCRIPTION_MIN && trimmed.length <= MEAL_DESCRIPTION_MAX

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    onAnalyze()
  }

  return (
    <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-fg-secondary">
          Meal description
        </label>
        <textarea
          id={fieldId}
          name="meal-description"
          rows={5}
          maxLength={MEAL_DESCRIPTION_MAX}
          value={value}
          disabled={analyzing}
          onChange={(event) => onChange(event.target.value)}
          placeholder="I had 3 scrambled eggs, two slices of toast, and a banana."
          aria-describedby={counterId}
          className={`min-h-36 w-full rounded-xl border border-border bg-elevated px-4 py-3 text-base leading-relaxed text-fg shadow-card placeholder:text-subtle ${CONTROL_MOTION} hover:border-border-strong focus:outline-2 focus:outline-offset-0 focus:outline-focus disabled:cursor-wait disabled:bg-surface`}
        />
        <p id={counterId} className="mt-1.5 text-right text-sm tabular-nums text-muted">
          {value.length}/{MEAL_DESCRIPTION_MAX}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              disabled={analyzing}
              onClick={() => onChange(example)}
              className={`min-h-9 rounded-lg border border-border bg-surface px-2.5 text-left text-xs font-medium text-fg-secondary ${CONTROL_MOTION} ${FOCUS_RING} hover:border-border-strong hover:text-fg disabled:cursor-wait disabled:opacity-60`}
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div
          className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin rounded-full border-2 border-border-strong border-t-accent-text motion-reduce:animate-none"
          />
          <p className="text-sm font-medium text-fg-secondary">{statusMessage}</p>
        </div>
      )}
      {error && (
        <p className="text-sm leading-relaxed text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="flex gap-3 pt-1">
        <Button
          type="button"
          variant="secondary"
          className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="min-w-0 flex-1 whitespace-nowrap px-4 sm:flex-none sm:min-w-[8rem]"
          disabled={!canSubmit}
        >
          {analyzing ? 'Analyzing…' : 'Analyze meal'}
        </Button>
      </div>
    </form>
  )
}
