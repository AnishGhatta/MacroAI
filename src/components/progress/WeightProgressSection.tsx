import { useMemo, useState } from 'react'
import type { AnalyticsRangeId } from '../../types/analytics.ts'
import type { CompletedOnboarding } from '../../types/plan.ts'
import type { WeighIn } from '../../types/weight.ts'
import { useWeightHistory } from '../../hooks/useWeightHistory.ts'
import {
  readWeightBackup,
  resetWeightStorage,
  STORAGE_UNAVAILABLE_WEIGHT,
  STORAGE_UNREADABLE_WEIGHT,
} from '../../services/weightStorage.ts'
import StorageRecoveryNotice from '../ui/StorageRecoveryNotice.tsx'
import { toLocalDateKey } from '../../utils/dates.ts'
import { buildWeightAnalytics } from '../../utils/weightAnalytics.ts'
import {
  formatWeightChange,
  formatWeightValue,
  formatWeighInDate,
  goalKindLabel,
  goalProgressCaption,
} from '../../utils/weightDisplay.ts'
import { formatRangeInterval } from '../../utils/progressDisplay.ts'
import Button from '../ui/Button.tsx'
import Card from '../ui/Card.tsx'
import InfoDisclosure from '../ui/InfoDisclosure.tsx'
import DeleteWeighInDialog from './DeleteWeighInDialog.tsx'
import WeightHistoryChart from './WeightHistoryChart.tsx'
import WeightHistoryList from './WeightHistoryList.tsx'
import WeightLogDialog from './WeightLogDialog.tsx'

interface WeightProgressSectionProps {
  result: CompletedOnboarding
  rangeId: AnalyticsRangeId
  today: Date
}

export default function WeightProgressSection({
  result,
  rangeId,
  today,
}: WeightProgressSectionProps) {
  const history = useWeightHistory(today)
  const analytics = useMemo(
    () =>
      buildWeightAnalytics({
        records: history.entries,
        rangeId,
        today,
        profileWeightLbs: result.profile.weightLbs,
        goal: result.profile.goal,
        goalWeightLbs: result.profile.goalWeightLbs,
      }),
    [history.entries, rangeId, today, result.profile],
  )
  const [dialog, setDialog] = useState<'log' | WeighIn | null>(null)
  const [pendingDelete, setPendingDelete] = useState<WeighIn | null>(null)
  const unit = history.displayUnit
  const interval = formatRangeInterval(analytics.range)
  const editing = dialog && dialog !== 'log' ? dialog : null
  const todayEntry = history.weighInForDate(toLocalDateKey(today))

  const openLog = () => {
    setDialog(todayEntry ?? 'log')
  }

  return (
    <section aria-labelledby="weight-progress-heading" className="space-y-3 sm:space-y-4">
      <Card className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3
              id="weight-progress-heading"
              className="text-xl font-semibold tracking-tight text-fg"
            >
              Weight history
            </h3>
            <div className="mt-2">
              <InfoDisclosure label="Profile baseline and recorded weigh-ins">
                Recorded weigh-ins stay separate from your nutrition plan. Onboarding weight is a
                profile baseline, not a dated measurement.
              </InfoDisclosure>
            </div>
            {interval && (
              <p className="mt-1 text-sm font-medium text-muted">
                Weight range: {interval}
              </p>
            )}
            {history.storageAccess !== 'ok' && (
              <div className="mt-3">
                <StorageRecoveryNotice
                  category="weight history"
                  access={history.storageAccess}
                  malformedMessage={STORAGE_UNREADABLE_WEIGHT}
                  unavailableMessage={STORAGE_UNAVAILABLE_WEIGHT}
                  resetWarning="This deletes only the unreadable weight history on this device. Your plan and food diary stay unchanged. Copy a backup first if you may need the original data."
                  readBackup={readWeightBackup}
                  resetStorage={resetWeightStorage}
                />
              </div>
            )}
            {history.saveError && (
              <p className="mt-2 text-sm font-medium text-warning" role="alert">
                {history.saveError}
              </p>
            )}
          </div>
          {history.entries.length > 0 && (
            <Button className="shrink-0" onClick={openLog}>
              {todayEntry ? 'Update today’s weight' : 'Log weight'}
            </Button>
          )}
        </div>

        {history.entries.length === 0 ? (
          <div className="mt-5 rounded-xl bg-surface px-4 py-5">
            <p className="text-sm text-fg-secondary">
              No weigh-ins recorded yet. Log a weight to start a history of recorded
              measurements. Your onboarding profile weight is{' '}
              {formatWeightValue(result.profile.weightLbs, unit)} and is not shown as a new
              measurement.
            </p>
            <Button className="mt-4" onClick={openLog}>
              Log weight
            </Button>
          </div>
        ) : (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                  Latest recorded
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                  {analytics.latestRecorded
                    ? formatWeightValue(analytics.latestRecorded.weightLbs, unit)
                    : 'Unavailable'}
                </dd>
                <p className="mt-1 text-xs text-muted">
                  {analytics.latestRecorded
                    ? formatWeighInDate(analytics.latestRecorded.date)
                    : 'No weigh-ins'}
                </p>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                  First recorded
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                  {analytics.firstRecorded
                    ? formatWeightValue(analytics.firstRecorded.weightLbs, unit)
                    : 'Unavailable'}
                </dd>
                <p className="mt-1 text-xs text-muted">
                  {analytics.firstRecorded
                    ? formatWeighInDate(analytics.firstRecorded.date)
                    : 'No weigh-ins'}
                </p>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                  Change in range
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                  {formatWeightChange(analytics.periodChangeLbs, unit)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">
                  Overall recorded change
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-fg">
                  {formatWeightChange(analytics.overallChangeLbs, unit)}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-sm text-muted">
              Profile weight from onboarding:{' '}
              {formatWeightValue(result.profile.weightLbs, unit)}. This is not plotted unless
              you record a weigh-in.
              {analytics.latestInRange &&
              analytics.latestRecorded &&
              analytics.latestInRange.date !== analytics.latestRecorded.date
                ? ` Latest weigh-in in this range: ${formatWeightValue(analytics.latestInRange.weightLbs, unit)} on ${formatWeighInDate(analytics.latestInRange.date)}.`
                : ''}
            </p>

            <div className="mt-5">
              <WeightHistoryChart
                key={`${rangeId}-${unit}-${analytics.rangeRecords.length}`}
                records={analytics.rangeRecords}
                rangeStart={analytics.range.start}
                rangeEnd={analytics.range.end}
                goalWeightLbs={analytics.goal.goalWeightLbs}
                unit={unit}
              />
            </div>
          </>
        )}
      </Card>

      <Card>
        <h3 className="text-base font-semibold text-fg">
          {goalKindLabel(result.profile.goal)}
        </h3>
        <p className="mt-1 text-sm text-muted">
          Compared with the current goal only. Historical goal snapshots are not stored.
        </p>
        {analytics.goal.progressPercent !== null && (
          <div className="mt-4">
            <div
              className="h-2 overflow-hidden rounded-full bg-track"
              role="progressbar"
              aria-label="Goal progress from first recorded weigh-in"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(analytics.goal.visualPercent)}
              aria-valuetext={goalProgressCaption(analytics.goal, unit)}
            >
              <div
                className="h-full rounded-full bg-protein"
                style={{ width: `${analytics.goal.visualPercent}%` }}
              />
            </div>
          </div>
        )}
        <p className="mt-3 text-sm text-fg-secondary">{goalProgressCaption(analytics.goal, unit)}</p>
      </Card>

      {history.entries.length > 0 && (
        <Card>
          <WeightHistoryList
            records={history.entries}
            unit={unit}
            onEdit={setDialog}
            onDelete={setPendingDelete}
          />
        </Card>
      )}

      {dialog && (
        <WeightLogDialog
          today={today}
          displayUnit={unit}
          existing={editing}
          existingDates={history.entries.map((entry) => entry.date)}
          saveError={history.saveError}
          onClose={() => setDialog(null)}
          onSave={(entry, nextUnit) => {
            const saved = editing
              ? history.updateWeighIn(editing.date, entry)
              : history.addOrUpdateWeighIn(entry)
            if (!saved) return
            history.setDisplayUnit(nextUnit)
            setDialog(null)
          }}
        />
      )}

      {pendingDelete && (
        <DeleteWeighInDialog
          entry={pendingDelete}
          unit={unit}
          saveError={history.saveError}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            if (history.deleteWeighIn(pendingDelete.date)) setPendingDelete(null)
          }}
        />
      )}
    </section>
  )
}
