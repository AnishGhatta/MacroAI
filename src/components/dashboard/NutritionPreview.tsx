import { formatGrams } from '../../utils/dashboardDisplay.ts'
import { formatNumber } from '../../utils/format.ts'

interface NutritionPreviewProps {
  label: string
  calories?: number
  proteinGrams?: number
  carbGrams?: number
  fatGrams?: number
  emptyMessage?: string
  incompleteMessage?: string
}

export default function NutritionPreview({
  label,
  calories,
  proteinGrams,
  carbGrams,
  fatGrams,
  emptyMessage,
  incompleteMessage,
}: NutritionPreviewProps) {
  const hasValues =
    calories !== undefined &&
    proteinGrams !== undefined &&
    carbGrams !== undefined &&
    fatGrams !== undefined

  return (
    <div aria-live="polite" className="rounded-xl border border-border bg-surface px-4 py-4">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
      {hasValues ? (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-muted">Calories</p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums tracking-tight text-fg">
              {formatNumber(calories)}
              <span className="ml-1 text-sm font-semibold text-muted">kcal</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-protein">Protein</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {formatGrams(proteinGrams)}
              <span className="ml-0.5 text-sm font-semibold text-muted">g</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-carbs">Carbs</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {formatGrams(carbGrams)}
              <span className="ml-0.5 text-sm font-semibold text-muted">g</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-fat">Fat</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {formatGrams(fatGrams)}
              <span className="ml-0.5 text-sm font-semibold text-muted">g</span>
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">{emptyMessage}</p>
      )}
      {incompleteMessage && (
        <p className="mt-3 text-sm leading-relaxed text-warning">{incompleteMessage}</p>
      )}
    </div>
  )
}
