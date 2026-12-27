import type { CurrentTargetComparison, TargetComparisonMetric } from '../../types/analytics.ts'
import {
  formatTargetPair,
  targetComparisonCaption,
  visualTargetPercent,
} from '../../utils/progressDisplay.ts'
import Card from '../ui/Card.tsx'
import InfoDisclosure from '../ui/InfoDisclosure.tsx'

interface TargetComparisonsProps {
  targets: CurrentTargetComparison | null
}

const ROWS: Array<{
  key: keyof Pick<CurrentTargetComparison, 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams'>
  label: string
  unit: 'kcal' | 'g'
  bar: string
}> = [
  { key: 'calories', label: 'Calories', unit: 'kcal', bar: 'bg-protein' },
  { key: 'proteinGrams', label: 'Protein', unit: 'g', bar: 'bg-protein' },
  { key: 'carbGrams', label: 'Carbohydrates', unit: 'g', bar: 'bg-carbs' },
  { key: 'fatGrams', label: 'Fat', unit: 'g', bar: 'bg-fat' },
]

function ComparisonRow({
  label,
  metric,
  unit,
  bar,
}: {
  label: string
  metric: TargetComparisonMetric | null
  unit: 'kcal' | 'g'
  bar: string
}) {
  if (!metric) {
    return (
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium text-fg-secondary">{label}</p>
          <p className="text-sm font-semibold text-muted">Unavailable</p>
        </div>
      </div>
    )
  }

  const pair = formatTargetPair(metric.averageRecorded, metric.currentTarget, unit)
  const over = metric.averageRecorded > metric.currentTarget && metric.currentTarget > 0
  const overAmount = over ? metric.averageRecorded - metric.currentTarget : 0
  const valueText = over
    ? `${pair}, ${unit === 'kcal' ? Math.round(overAmount) : overAmount.toFixed(1)} ${unit} above the current target`
    : pair

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-medium text-fg-secondary">{label}</p>
        <p className="text-base font-semibold tabular-nums text-fg">{pair}</p>
      </div>
      <div
        className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-track"
        role="progressbar"
        aria-label={`${label} compared with current target`}
        aria-valuemin={0}
        aria-valuemax={metric.currentTarget}
        aria-valuenow={metric.averageRecorded}
        aria-valuetext={valueText}
      >
        <div
          className={`h-full rounded-full ${bar}`}
          style={{ width: `${visualTargetPercent(metric.ratio)}%` }}
        />
      </div>
      {over && (
        <p className="mt-1 text-xs font-medium text-muted">
          Average recorded intake is above the current target. The amounts above are not capped.
        </p>
      )}
    </div>
  )
}

export default function TargetComparisons({ targets }: TargetComparisonsProps) {
  return (
    <Card className="min-w-0">
      <h2 className="text-xl font-semibold tracking-tight text-fg">
        Current targets
      </h2>
      <div className="mt-2">
        <InfoDisclosure label="About current targets">{targetComparisonCaption()}</InfoDisclosure>
      </div>
      <div className="mt-5 space-y-4">
        {ROWS.map((row) => (
          <ComparisonRow
            key={row.key}
            label={row.label}
            metric={targets ? targets[row.key] : null}
            unit={row.unit}
            bar={row.bar}
          />
        ))}
      </div>
    </Card>
  )
}
