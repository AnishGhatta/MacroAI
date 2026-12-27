import type { AnalyticsRangeId } from '../../types/analytics.ts'
import { PROGRESS_RANGE_OPTIONS } from '../../utils/progressDisplay.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface DateRangeSelectorProps {
  value: AnalyticsRangeId
  onChange: (rangeId: AnalyticsRangeId) => void
}

export default function DateRangeSelector({ value, onChange }: DateRangeSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Date range"
      className="inline-flex max-w-full flex-wrap rounded-xl border border-border bg-elevated p-1"
    >
      {PROGRESS_RANGE_OPTIONS.map((option) => {
        const selected = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
              selected
                ? 'bg-accent text-on-accent'
                : 'text-fg-secondary hover:bg-surface'
            }`}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
