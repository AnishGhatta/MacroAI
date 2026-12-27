import type { FoodEntry } from '../../types/food.ts'
import { formatGrams } from '../../utils/dashboardDisplay.ts'
import { formatNumber } from '../../utils/format.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface FoodEntryRowProps {
  entry: FoodEntry
  onEdit: (entry: FoodEntry) => void
  onDelete: (entry: FoodEntry) => void
}

const ICON_BTN = `inline-flex size-11 items-center justify-center rounded-xl text-subtle ${CONTROL_MOTION} ${FOCUS_RING}`

export default function FoodEntryRow({ entry, onEdit, onDelete }: FoodEntryRowProps) {
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border-t border-border py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="text-[15px] font-semibold break-words text-fg">{entry.name}</p>
        {entry.serving && (
          <p className="mt-0.5 text-sm break-words text-muted">{entry.serving}</p>
        )}
        <p className="mt-1 text-sm font-medium text-muted">
          P {formatGrams(entry.proteinGrams)} · C {formatGrams(entry.carbGrams)} · F{' '}
          {formatGrams(entry.fatGrams)}
        </p>
      </div>
      <div className="ml-auto flex shrink-0 items-start">
        <p className="mt-0.5 shrink-0 text-base font-semibold tabular-nums text-fg">
          {formatNumber(entry.calories)}
          <span className="ml-0.5 text-xs font-medium text-muted">kcal</span>
        </p>
        <div className="-mr-1.5 flex shrink-0">
          <button
            type="button"
            className={`${ICON_BTN} hover:bg-muted-surface hover:text-fg`}
            aria-label={`Edit ${entry.name}`}
            onClick={() => onEdit(entry)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 16.5V20h3.5L18.8 8.7l-3.5-3.5L4 16.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M13.8 6.7 17.3 10.2"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <button
            type="button"
            className={`${ICON_BTN} hover:bg-danger-soft hover:text-danger`}
            aria-label={`Delete ${entry.name}`}
            onClick={() => onDelete(entry)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 7h14M10 7V5h4v2m-6 0 1 12h6l1-12"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </li>
  )
}
