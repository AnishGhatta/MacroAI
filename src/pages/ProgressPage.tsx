import { useMemo, useState } from 'react'
import DailyBarChart from '../components/progress/DailyBarChart.tsx'
import DateRangeSelector from '../components/progress/DateRangeSelector.tsx'
import MacroDonutChart from '../components/progress/MacroDonutChart.tsx'
import MetricSelector from '../components/progress/MetricSelector.tsx'
import NutritionSummaryCards from '../components/progress/NutritionSummaryCards.tsx'
import ProgressEmptyState from '../components/progress/ProgressEmptyState.tsx'
import TargetComparisons from '../components/progress/TargetComparisons.tsx'
import WeightProgressSection from '../components/progress/WeightProgressSection.tsx'
import Card from '../components/ui/Card.tsx'
import InfoDisclosure from '../components/ui/InfoDisclosure.tsx'
import { useNutritionAnalytics } from '../hooks/useNutritionAnalytics.ts'
import type { AnalyticsRangeId } from '../types/analytics.ts'
import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntry } from '../types/food.ts'
import type { CompletedOnboarding } from '../types/plan.ts'
import { formatWaterLiters } from '../utils/dashboardDisplay.ts'
import {
  DEFAULT_PROGRESS_RANGE,
  foodPeriodComparisons,
  formatAverageWater,
  formatLoggedDayCount,
  formatMetricValue,
  formatRangeInterval,
  formatWaterChartValue,
  metricById,
  sparseComparisonNote,
  WATER_ZERO_LIMITATION,
  waterPeriodComparison,
  type NutritionMetricId,
} from '../utils/progressDisplay.ts'

interface ProgressPageProps {
  result: CompletedOnboarding
  entries: readonly FoodEntry[]
  days: DailyDiaryState['days']
  today: Date
  onOpenDate: (dateKey: string) => void
}

const METRIC_BAR: Record<NutritionMetricId, string> = {
  calories: 'fill-protein',
  protein: 'fill-protein',
  carbs: 'fill-carbs',
  fat: 'fill-fat',
}

export default function ProgressPage({
  result,
  entries,
  days,
  today,
  onOpenDate,
}: ProgressPageProps) {
  const [rangeId, setRangeId] = useState<AnalyticsRangeId>(DEFAULT_PROGRESS_RANGE)
  const [metricId, setMetricId] = useState<NutritionMetricId>('calories')
  const analytics = useNutritionAnalytics({
    entries,
    days,
    plan: result.plan,
    rangeId,
    today,
  })

  const metric = metricById(metricId)
  const interval = formatRangeInterval(analytics.range)
  const hasFood = analytics.summary.foodLoggedDays > 0
  const hasWater = analytics.summary.waterRecordedDays > 0
  const completelyEmpty = !hasFood && !hasWater
  const waterSeries = useMemo(
    () => analytics.charts.waterMl.map((value) => (value === null ? null : value / 1000)),
    [analytics.charts.waterMl],
  )
  const foodComparisons = foodPeriodComparisons(analytics.previousPeriod)
  const waterComparison = waterPeriodComparison(analytics.previousPeriod)
  const sparseNote = analytics.previousPeriod
    ? sparseComparisonNote(
        analytics.previousPeriod.current.foodLoggedDays,
        analytics.previousPeriod.previous.foodLoggedDays,
      )
    : null

  return (
    <div className="space-y-8 motion-safe:animate-fade-up lg:space-y-10">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[2rem] font-extrabold tracking-tight text-fg sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
            Progress
          </h1>
          <p className="mt-1.5 text-base text-muted">
            Recorded nutrition, body weight, and hydration over time.
          </p>
        </div>
        <DateRangeSelector value={rangeId} onChange={setRangeId} />
      </header>

      {interval && (
        <p className="text-sm font-medium text-muted">Selected range: {interval}</p>
      )}

      <section aria-labelledby="nutrition-progress-heading" className="space-y-4">
        <h2 id="nutrition-progress-heading" className="text-2xl font-bold tracking-tight text-fg">
          Nutrition
        </h2>

        {completelyEmpty ? (
          <ProgressEmptyState
            title="No nutrition history in this range"
            description="Log food or water on the dashboard to see averages, trends, and current target comparisons here. Weight history stays available below."
          />
        ) : (
          <>
            {hasFood ? (
              <NutritionSummaryCards summary={analytics.summary} />
            ) : (
              <ProgressEmptyState
                title="No food logged in this range"
                description="Nutrition averages and trends appear after food is logged. Water history can still be reviewed below."
              />
            )}

            {hasFood && (
              <Card className="min-w-0 p-5 sm:p-6 lg:p-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight text-fg">
                      Nutrition trends
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      Daily recorded {metric.label.toLowerCase()} with the current target as a
                      reference line. Unlogged days stay blank.
                    </p>
                  </div>
                  <MetricSelector value={metricId} onChange={setMetricId} />
                </div>
                <div className="mt-4">
                  <DailyBarChart
                    key={`${rangeId}-${metric.id}`}
                    dates={analytics.charts.dates}
                    values={analytics.charts[metric.seriesKey]}
                    target={analytics.charts.currentTargets?.[metric.targetKey] ?? null}
                    unitLabel={metric.unit}
                    metricLabel={metric.label}
                    barClassName={METRIC_BAR[metric.id]}
                    formatValue={(value) => formatMetricValue(metric.id, value)}
                    missingLabel="No food logged"
                    recordedZeroLabel={`Recorded ${formatMetricValue(metric.id, 0)}`}
                    onOpenDate={onOpenDate}
                  />
                </div>
              </Card>
            )}

            {hasFood && (
              <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
                <MacroDonutChart macros={analytics.macros} />
                <TargetComparisons targets={analytics.targets} />
              </div>
            )}

            {(foodComparisons.length > 0 || waterComparison) && (
              <Card className="p-5 sm:p-6 lg:p-7">
                <h3 className="text-xl font-semibold tracking-tight text-fg">Previous period</h3>
                <p className="mt-1 text-sm text-muted">
                  Differences versus the immediately preceding equivalent dates. Increases and
                  decreases are not labeled as improvements or setbacks.
                </p>
                {sparseNote && foodComparisons.length > 0 && (
                  <p className="mt-2 text-sm text-muted">{sparseNote}</p>
                )}
                <ul className="mt-3 space-y-2 text-sm text-fg-secondary">
                  {foodComparisons.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                  {waterComparison && <li>{waterComparison}</li>}
                </ul>
              </Card>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="weight-section-heading" className="space-y-4">
        <h2 id="weight-section-heading" className="text-2xl font-bold tracking-tight text-fg">
          Body weight
        </h2>
        <WeightProgressSection result={result} rangeId={rangeId} today={today} />
      </section>

      <section aria-labelledby="hydration-progress-heading" className="space-y-4">
        <h2 id="hydration-progress-heading" className="text-2xl font-bold tracking-tight text-fg">
          Hydration
        </h2>
        <Card className="min-w-0 p-5 sm:p-6 lg:p-7">
          <h3 className="text-xl font-semibold tracking-tight text-fg">Water intake</h3>
          <div className="mt-2">
            <InfoDisclosure label="How water days are counted">
              {WATER_ZERO_LIMITATION}
            </InfoDisclosure>
          </div>
          {hasWater ? (
            <>
              <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Avg. recorded water
                  </dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                    {formatAverageWater(analytics.summary.averageRecordedWaterMl)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Water-recorded days
                  </dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                    {formatLoggedDayCount(analytics.summary.waterRecordedDays, 'water')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                    Current daily target
                  </dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                    {formatWaterLiters(result.plan.waterLiters)} L
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <DailyBarChart
                  key={`water-${rangeId}`}
                  dates={analytics.charts.dates}
                  values={waterSeries}
                  target={result.plan.waterLiters}
                  unitLabel="liters"
                  metricLabel="Water"
                  barClassName="fill-water"
                  formatValue={(value) => formatWaterChartValue(value * 1000)}
                  missingLabel="No water recorded"
                  recordedZeroLabel="Recorded 0 L"
                  onOpenDate={onOpenDate}
                />
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-muted">
              No water was recorded in this range, so average water intake is unavailable.
            </p>
          )}
        </Card>
      </section>
    </div>
  )
}
