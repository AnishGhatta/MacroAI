import type { Option } from '../../utils/onboardingOptions.ts'

interface ChoiceGroupProps<T extends string> {
  name: string
  options: Option<T>[]
  value: T | null
  onChange: (value: T) => void
  labelledBy: string
  describedBy?: string
  invalid?: boolean
  /** Lay options out side by side on larger screens. */
  columns?: 1 | 2
}

export default function ChoiceGroup<T extends string>({
  name,
  options,
  value,
  onChange,
  labelledBy,
  describedBy,
  invalid = false,
  columns = 1,
}: ChoiceGroupProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className={`grid gap-3 ${columns === 2 ? 'sm:grid-cols-2' : ''}`}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-center gap-4 rounded-xl border border-border bg-elevated p-4 shadow-card transition-colors hover:border-border-strong has-checked:border-accent-text has-checked:bg-accent-soft has-checked:ring-1 has-checked:ring-accent-text has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-border-strong transition-colors peer-checked:border-accent-text peer-checked:after:size-2.5 peer-checked:after:rounded-full peer-checked:after:bg-accent-text"
          />
          <span className="min-w-0">
            <span className="block text-base font-semibold text-fg">
              {option.label}
            </span>
            {option.description && (
              <span className="mt-0.5 block text-sm text-muted">
                {option.description}
              </span>
            )}
          </span>
        </label>
      ))}
    </div>
  )
}
