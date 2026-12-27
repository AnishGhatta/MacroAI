import { donutSegments } from '../../utils/progressCharts.ts'
import { formatMacroPercent } from '../../utils/progressDisplay.ts'
import { MACRO_ENERGY_NOTE } from '../../utils/nutritionAnalytics.ts'
import type { MacroEnergyDistribution } from '../../types/analytics.ts'
import Card from '../ui/Card.tsx'

interface MacroDonutChartProps {
  macros: MacroEnergyDistribution
}

const COLORS = {
  protein: { stroke: 'stroke-protein', swatch: 'bg-protein', label: 'Protein' },
  carbs: { stroke: 'stroke-carbs', swatch: 'bg-carbs', label: 'Carbohydrates' },
  fat: { stroke: 'stroke-fat', swatch: 'bg-fat', label: 'Fat' },
} as const

const SIZE = 196
const STROKE = 20
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export default function MacroDonutChart({ macros }: MacroDonutChartProps) {
  const segments = donutSegments(macros)
  const summary = segments
    ? `Estimated macro-derived energy: protein ${formatMacroPercent(macros.proteinPercent)}, carbohydrates ${formatMacroPercent(macros.carbPercent)}, fat ${formatMacroPercent(macros.fatPercent)}.`
    : 'Macro energy distribution is unavailable because there is no usable recorded macro energy.'

  return (
    <Card className="min-w-0">
      <h2 className="text-xl font-semibold tracking-tight text-fg">
        Macronutrient distribution
      </h2>
      <p className="mt-1 text-sm text-muted">
        Estimated share of recorded protein, carbohydrate, and fat energy.
      </p>

      {segments ? (
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={summary}
            className="shrink-0"
          >
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              className="stroke-track"
              strokeWidth={STROKE}
            />
            {segments.map((segment) => {
              const length = (segment.percent / 100) * CIRCUMFERENCE
              const offset = CIRCUMFERENCE - (segment.startPercent / 100) * CIRCUMFERENCE
              return (
                <circle
                  key={segment.id}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  className={COLORS[segment.id].stroke}
                  strokeWidth={STROKE}
                  strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                />
              )
            })}
          </svg>
          <ul className="w-full space-y-2">
            {segments.map((segment) => (
              <li key={segment.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 font-medium text-fg-secondary">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 rounded-full ${COLORS[segment.id].swatch}`}
                  />
                  {COLORS[segment.id].label}
                </span>
                <span className="font-semibold tabular-nums text-fg">
                  {formatMacroPercent(segment.percent)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted">{summary}</p>
      )}

      <p className="mt-4 text-xs leading-5 text-muted">{MACRO_ENERGY_NOTE}</p>
      <p className="sr-only">{summary}</p>
    </Card>
  )
}
