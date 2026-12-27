import { useId } from 'react'
import type { MealType } from '../../types/food.ts'
import type { Option } from '../../utils/onboardingOptions.ts'
import { CONTROL_MOTION } from '../ui/interactive.ts'

const MEAL_OPTIONS: Option<MealType>[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
]

interface MealTypePickerProps {
  name: string
  value: MealType
  onChange: (mealType: MealType) => void
  error?: string
}

export default function MealTypePicker({ name, value, onChange, error }: MealTypePickerProps) {
  const headingId = useId()
  const errorId = `${headingId}-error`

  return (
    <div>
      <p id={headingId} className="mb-1.5 text-sm font-medium text-fg-secondary">
        Meal
      </p>
      <div
        role="radiogroup"
        aria-labelledby={headingId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {MEAL_OPTIONS.map((option) => {
          const selected = value === option.value
          return (
            <label
              key={option.value}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-3 text-sm font-semibold ${CONTROL_MOTION} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
                selected
                  ? 'border-accent-text bg-accent-soft text-accent-text ring-1 ring-accent-text'
                  : 'border-border bg-elevated text-fg hover:border-border-strong active:bg-surface'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
