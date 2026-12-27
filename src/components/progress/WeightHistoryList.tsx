import { useState } from 'react'
import type { WeighIn, WeightUnit } from '../../types/weight.ts'
import { formatWeightValue, formatWeighInDate } from '../../utils/weightDisplay.ts'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface WeightHistoryListProps {
  records: readonly WeighIn[]
  unit: WeightUnit
  onEdit: (entry: WeighIn) => void
  onDelete: (entry: WeighIn) => void
}

const PREVIEW_COUNT = 5

export default function WeightHistoryList({
  records,
  unit,
  onEdit,
  onDelete,
}: WeightHistoryListProps) {
  const [showAll, setShowAll] = useState(false)
  const newestFirst = [...records].reverse()
  const visible = showAll ? newestFirst : newestFirst.slice(0, PREVIEW_COUNT)

  if (records.length === 0) return null

  return (
    <div>
      <h3 className="text-base font-semibold text-fg">Recent weigh-ins</h3>
      <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
        {visible.map((entry) => (
          <li
            key={entry.date}
            className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="text-sm font-semibold text-fg">
                {formatWeightValue(entry.weightLbs, unit)}
              </p>
              <p className="text-sm text-muted">{formatWeighInDate(entry.date)}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-accent-text hover:bg-surface ${CONTROL_MOTION} ${FOCUS_RING}`}
                onClick={() => onEdit(entry)}
              >
                Edit
              </button>
              <button
                type="button"
                className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-muted hover:bg-surface ${CONTROL_MOTION} ${FOCUS_RING}`}
                onClick={() => onDelete(entry)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {newestFirst.length > PREVIEW_COUNT && (
        <button
          type="button"
          className={`mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent-text ${CONTROL_MOTION} ${FOCUS_RING}`}
          onClick={() => setShowAll((value) => !value)}
        >
          {showAll ? 'Show fewer weigh-ins' : 'Show all weigh-ins'}
        </button>
      )}
    </div>
  )
}
