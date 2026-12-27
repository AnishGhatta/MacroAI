import type { NutritionRangeSummary } from '../../types/analytics.ts'
import {
  formatAverageCalories,
  formatAverageGrams,
  formatLoggedDayCount,
  RECORDED_FOOD_AVERAGE_NOTE,
} from '../../utils/progressDisplay.ts'
import Card from '../ui/Card.tsx'
import InfoDisclosure from '../ui/InfoDisclosure.tsx'

interface NutritionSummaryCardsProps {
  summary: NutritionRangeSummary
}

const CARDS = [
  { key: 'calories', label: 'Avg. recorded calories' },
  { key: 'protein', label: 'Avg. recorded protein' },
  { key: 'carbs', label: 'Avg. recorded carbs' },
  { key: 'fat', label: 'Avg. recorded fat' },
] as const

export default function NutritionSummaryCards({ summary }: NutritionSummaryCardsProps) {
  if (summary.foodLoggedDays === 0) {
    return (
      <Card>
        <h2 className="text-lg font-semibold tracking-tight text-fg">
          Nutrition summary
        </h2>
        <p className="mt-2 text-sm text-muted">
          No food was logged in this range, so average intake is unavailable.
        </p>
      </Card>
    )
  }

  const values = {
    calories: formatAverageCalories(summary.averageRecordedCalories),
    protein: formatAverageGrams(summary.averageRecordedProteinGrams),
    carbs: formatAverageGrams(summary.averageRecordedCarbGrams),
    fat: formatAverageGrams(summary.averageRecordedFatGrams),
  }

  return (
    <section aria-labelledby="nutrition-summary-heading">
      <div className="mb-2.5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h2
          id="nutrition-summary-heading"
          className="text-xl font-semibold tracking-tight text-fg"
        >
          Nutrition summary
        </h2>
        <p className="text-sm font-medium text-muted">
          {formatLoggedDayCount(summary.foodLoggedDays, 'food')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        {CARDS.map((card) => (
          <Card key={card.key} className="min-w-0 px-4 py-5 sm:p-5">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-fg lg:text-[1.75rem]">
              {values[card.key]}
            </p>
          </Card>
        ))}
        <Card className="col-span-2 min-w-0 px-4 py-5 sm:p-5 lg:col-span-1">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">
            Food-logged days
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-fg lg:text-[1.75rem]">
            {summary.foodLoggedDays}
            <span className="ml-1 text-sm font-semibold text-muted">
              / {summary.totalDays}
            </span>
          </p>
        </Card>
      </div>
      <div className="mt-3">
        <InfoDisclosure label="How averages are calculated">
          {RECORDED_FOOD_AVERAGE_NOTE}
        </InfoDisclosure>
      </div>
    </section>
  )
}
