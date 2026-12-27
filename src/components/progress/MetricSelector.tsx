import { NUTRITION_METRICS, type NutritionMetricId } from '../../utils/progressDisplay.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface MetricSelectorProps {
  value: NutritionMetricId
  onChange: (metric: NutritionMetricId) => void
}

export default function MetricSelector({ value, onChange }: MetricSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Nutrition metric"
      className="inline-flex max-w-full flex-wrap rounded-xl border border-border bg-elevated p-1"
    >
      {NUTRITION_METRICS.map((metric) => {
        const selected = metric.id === value
        return (
          <button
            key={metric.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`inline-flex min-h-11 items-center justify-center rounded-lg px-3.5 text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
              selected
                ? 'bg-accent text-on-accent'
                : 'text-fg-secondary hover:bg-surface'
            }`}
            onClick={() => onChange(metric.id)}
          >
            {metric.label}
          </button>
        )
      })}
    </div>
  )
}
