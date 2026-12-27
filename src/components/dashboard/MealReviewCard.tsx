import { useId } from 'react'
import type { ReviewFood } from '../../utils/mealReview.ts'
import {
  needsMatchConfirmation,
  needsPortionConfirmation,
  reviewGrams,
  reviewNutrition,
  reviewServingLabel,
  reviewStatusMessage,
} from '../../utils/mealReview.ts'
import { formatDetectedFoodLabel } from '../../utils/detectedFoodLabel.ts'
import { formatGrams } from '../../utils/dashboardDisplay.ts'
import { formatNumber } from '../../utils/format.ts'
import Button from '../ui/Button.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import TextField from '../ui/TextField.tsx'

interface MealReviewCardProps {
  item: ReviewFood
  onQuantityChange: (value: string) => void
  onServingChange: (servingId: string) => void
  onConfirmMatch: () => void
  onConfirmPortion?: () => void
  onChooseAlternative: (foodId: string) => void
  onSearch: () => void
  onManual: () => void
  onRemove: () => void
}

export default function MealReviewCard({
  item,
  onQuantityChange,
  onServingChange,
  onConfirmMatch,
  onConfirmPortion,
  onChooseAlternative,
  onSearch,
  onManual,
  onRemove,
}: MealReviewCardProps) {
  const servingFieldId = useId()
  const quantityId = useId()
  const nutrition = reviewNutrition(item)
  const grams = reviewGrams(item)
  const servingLabel = reviewServingLabel(item)
  const status = reviewStatusMessage(item)
  return (
    <article className="rounded-xl border border-border bg-surface p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold break-words text-fg">
            {formatDetectedFoodLabel(item.parsed)}
          </p>
          {item.portionEstimated && (
            <p className="mt-0.5 text-sm font-medium text-warning">
              Estimated portion
              {item.portionConfirmed ? ' · confirmed' : ' · confirm before logging'}
            </p>
          )}
          {item.food && !item.manual && (
            <p className="mt-0.5 text-sm break-words text-muted">
              {item.food.name}
              <span> · {item.food.sourceLabel}</span>
            </p>
          )}
          {item.manual && (
            <p className="mt-0.5 text-sm break-words text-muted">{item.manual.name}</p>
          )}
        </div>
        {nutrition && (
          <p className="shrink-0 text-lg font-bold tabular-nums text-fg">
            {formatNumber(nutrition.calories)}
            <span className="ml-0.5 text-xs font-semibold text-muted">kcal</span>
          </p>
        )}
      </div>

      {status && (
        <p className="mt-2 rounded-lg bg-warning-soft px-3 py-2 text-sm leading-relaxed text-warning" role="status">
          {status}
        </p>
      )}

      {item.food && !item.manual && (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={servingFieldId} className="mb-1.5 block text-sm font-medium text-fg-secondary">
              Serving
            </label>
            <select
              id={servingFieldId}
              value={item.servingId ?? ''}
              onChange={(event) => onServingChange(event.target.value)}
              className={`h-12 w-full rounded-xl border border-border bg-elevated px-3 text-sm text-fg shadow-card ${CONTROL_MOTION} hover:border-border-strong focus:outline-2 focus:outline-offset-0 focus:outline-focus`}
            >
              <option value="">Choose a serving</option>
              {item.food.servings.map((serving) => (
                <option key={serving.id} value={serving.id}>
                  {serving.label}
                  {/\d+\s*g\b/i.test(serving.label) ? '' : ` · ${serving.gramWeight} g`}
                </option>
              ))}
            </select>
          </div>
          <TextField
            id={quantityId}
            label="Quantity"
            name={`quantity-${item.id}`}
            inputMode="decimal"
            value={item.quantityText}
            onChange={(event) => onQuantityChange(event.target.value)}
            autoComplete="off"
            compact
          />
        </div>
      )}

      {(servingLabel || grams !== null) && (
        <p className="mt-1.5 text-sm text-muted">
          {servingLabel}
          {grams !== null && !(servingLabel && /\d+\s*g\b/i.test(servingLabel)) ? ` · ${grams} g` : ''}
        </p>
      )}

      {nutrition && (
        <p className="mt-1.5 text-sm font-medium">
          <span className="text-protein">P {formatGrams(nutrition.proteinGrams)}</span>
          <span className="text-muted"> · </span>
          <span className="text-carbs">C {formatGrams(nutrition.carbGrams)}</span>
          <span className="text-muted"> · </span>
          <span className="text-fat">F {formatGrams(nutrition.fatGrams)}</span>
        </p>
      )}

      {needsMatchConfirmation(item) && (
        <div className="mt-2">
          <Button type="button" className="min-h-11" onClick={onConfirmMatch}>
            Use this food
          </Button>
        </div>
      )}

      {needsPortionConfirmation(item) && onConfirmPortion && (
        <div className="mt-2">
          <Button type="button" className="min-h-11" onClick={onConfirmPortion}>
            Confirm estimated portion
          </Button>
        </div>
      )}

      {item.alternatives.length > 0 && !item.manual && (
        <details className="mt-2">
          <summary
            className={`min-h-11 cursor-pointer text-sm font-medium text-fg-secondary ${FOCUS_RING}`}
          >
            Other matches
          </summary>
          <ul className="mt-1.5 space-y-1">
            {item.alternatives.map((alternative) => (
              <li key={alternative.id}>
                <button
                  type="button"
                  onClick={() => onChooseAlternative(alternative.id)}
                  className={`min-h-11 w-full rounded-lg px-2 text-left text-sm font-medium text-accent-text ${CONTROL_MOTION} ${FOCUS_RING} hover:bg-elevated`}
                >
                  {alternative.name}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" className="min-h-11 px-4" onClick={onSearch}>
          Search USDA
        </Button>
        <Button type="button" variant="secondary" className="min-h-11 px-4" onClick={onManual}>
          Enter manually
        </Button>
        <Button type="button" variant="ghost" className="min-h-11 px-4" onClick={onRemove}>
          Remove
        </Button>
      </div>
    </article>
  )
}
