import type { FoodEntry } from '../../types/food.ts'
import type { MealSectionData } from '../../utils/foodDiary.ts'
import { formatGrams } from '../../utils/dashboardDisplay.ts'
import { formatNumber } from '../../utils/format.ts'
import { sumDailyTotals } from '../../utils/foodDiary.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import FoodEntryRow from './FoodEntryRow.tsx'

interface MealSectionProps {
  section: MealSectionData
  onAdd: () => void
  onEdit: (entry: FoodEntry) => void
  onDelete: (entry: FoodEntry) => void
}

export default function MealSection({ section, onAdd, onEdit, onDelete }: MealSectionProps) {
  const headingId = `meal-${section.mealType}`
  const totals = sumDailyTotals(section.entries)
  const empty = section.entries.length === 0

  return (
    <section aria-labelledby={headingId} className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={headingId} className="text-lg font-semibold tracking-tight text-fg">
            {section.label}
          </h3>
          {empty ? (
            <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-sm text-muted">
              Nothing logged yet. Add a food to this meal.
            </p>
          ) : (
            <p className="mt-1.5 text-sm font-medium text-muted">
              P {formatGrams(totals.proteinGrams)} · C {formatGrams(totals.carbGrams)} · F{' '}
              {formatGrams(totals.fatGrams)}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!empty && (
            <p className="text-base font-semibold tabular-nums text-fg">
              {formatNumber(section.calories)} kcal
            </p>
          )}
          <button
            type="button"
            className={`inline-flex min-h-11 items-center rounded-xl bg-accent px-3.5 text-sm font-semibold text-on-accent hover:bg-accent-hover ${CONTROL_MOTION} ${FOCUS_RING}`}
            onClick={onAdd}
          >
            + Add
          </button>
        </div>
      </div>
      {!empty && (
        <ul className="m-0 mt-4 list-none p-0">
          {section.entries.map((entry) => (
            <FoodEntryRow
              key={entry.id}
              entry={entry}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
