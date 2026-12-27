import type { MacroTargets } from '../../types/plan.ts'
import { KCAL_PER_GRAM } from '../../utils/nutrition.ts'
import Card from '../ui/Card.tsx'

const ROWS = [
  { key: 'proteinGrams', label: 'Protein', kcal: KCAL_PER_GRAM.protein, color: 'bg-protein' },
  { key: 'carbGrams', label: 'Carbs', kcal: KCAL_PER_GRAM.carbs, color: 'bg-carbs' },
  { key: 'fatGrams', label: 'Fat', kcal: KCAL_PER_GRAM.fat, color: 'bg-fat' },
] as const

export default function MacroBreakdown({ macros }: { macros: MacroTargets }) {
  const rows = ROWS.map((row) => ({
    ...row,
    grams: macros[row.key],
    kcal: macros[row.key] * row.kcal,
  }))
  const totalKcal = rows.reduce((sum, row) => sum + row.kcal, 0) || 1

  return (
    <Card>
      <h2 className="text-base font-semibold text-fg">Daily macros</h2>
      <div
        className="mt-4 flex h-3 overflow-hidden rounded-full bg-track"
        aria-hidden="true"
      >
        {rows.map((row) => (
          <div
            key={row.key}
            className={row.color}
            style={{ width: `${(row.kcal / totalKcal) * 100}%` }}
          />
        ))}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-3">
        {rows.map((row) => (
          <div key={row.key}>
            <dt className="flex items-center gap-2 text-sm font-medium text-muted">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${row.color}`}
              />
              {row.label}
            </dt>
            <dd className="mt-1 text-2xl font-bold text-fg">
              {row.grams}
              <span className="ml-0.5 text-base font-medium text-muted">g</span>
            </dd>
            <dd className="text-xs text-muted">
              {Math.round((row.kcal / totalKcal) * 100)}% of calories
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
