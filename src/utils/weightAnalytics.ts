import type { AnalyticsRangeId, LocalDateRange } from '../types/analytics.ts'
import type { Goal } from '../types/onboarding.ts'
import type { WeighIn } from '../types/weight.ts'
import { localDateRange, rollingLocalDateRange, ROLLING_RANGE_DAYS } from './dateRange.ts'
import { startOfLocalDay, toLocalDateKey } from './dates.ts'
import { sortWeighIns } from './weight.ts'

export interface WeightGoalProgress {
  goal: Goal
  latestWeightLbs: number | null
  goalWeightLbs: number | null
  baselineWeightLbs: number | null
  baselineLabel: string | null
  distanceLbs: number | null
  progressPercent: number | null
  visualPercent: number
  status:
    | 'missing-weight'
    | 'missing-goal'
    | 'maintenance'
    | 'in-progress'
    | 'reached'
    | 'exceeded'
    | 'away'
    | 'undefined-baseline'
}

export interface WeightAnalytics {
  range: LocalDateRange
  records: readonly WeighIn[]
  rangeRecords: readonly WeighIn[]
  firstRecorded: WeighIn | null
  latestRecorded: WeighIn | null
  latestInRange: WeighIn | null
  weighInCount: number
  periodChangeLbs: number | null
  overallChangeLbs: number | null
  profileWeightLbs: number
  goal: WeightGoalProgress
}

export function resolveWeightRange(
  rangeId: AnalyticsRangeId,
  records: readonly WeighIn[],
  today: Date,
): LocalDateRange {
  if (rangeId !== 'all') {
    return rollingLocalDateRange(today, ROLLING_RANGE_DAYS[rangeId])
  }
  const sorted = sortWeighIns(records)
  const first = sorted[0]
  if (!first) return { start: null, end: null, dates: [] }
  return localDateRange(first.date, toLocalDateKey(startOfLocalDay(today)))
}

export function weighInsInRange(
  records: readonly WeighIn[],
  range: LocalDateRange,
): WeighIn[] {
  const start = range.start
  const end = range.end
  if (!start || !end) return []
  return sortWeighIns(records).filter((entry) => entry.date >= start && entry.date <= end)
}

function changeBetween(first: WeighIn | null, last: WeighIn | null, count: number): number | null {
  if (!first || !last || count < 2) return null
  return last.weightLbs - first.weightLbs
}

function visualPercent(progressPercent: number | null): number {
  if (progressPercent === null || !Number.isFinite(progressPercent)) return 0
  return Math.min(100, Math.max(0, progressPercent))
}

export function compareWeightGoal(args: {
  goal: Goal
  latestWeightLbs: number | null
  goalWeightLbs: number | null
  baselineWeightLbs: number | null
}): WeightGoalProgress {
  const { goal, latestWeightLbs, goalWeightLbs, baselineWeightLbs } = args
  const baselineLabel = baselineWeightLbs === null ? null : 'first recorded weigh-in'

  if (latestWeightLbs === null) {
    return {
      goal,
      latestWeightLbs,
      goalWeightLbs,
      baselineWeightLbs,
      baselineLabel,
      distanceLbs: null,
      progressPercent: null,
      visualPercent: 0,
      status: 'missing-weight',
    }
  }

  if (goal === 'maintain' || goalWeightLbs === null) {
    const maintainGoal = goalWeightLbs ?? baselineWeightLbs
    return {
      goal,
      latestWeightLbs,
      goalWeightLbs: maintainGoal,
      baselineWeightLbs,
      baselineLabel,
      distanceLbs: maintainGoal === null ? null : latestWeightLbs - maintainGoal,
      progressPercent: null,
      visualPercent: 0,
      status: goalWeightLbs === null && goal !== 'maintain' ? 'missing-goal' : 'maintenance',
    }
  }

  const distanceLbs = latestWeightLbs - goalWeightLbs
  const reached = Math.abs(distanceLbs) < 0.05

  if (baselineWeightLbs === null) {
    return {
      goal,
      latestWeightLbs,
      goalWeightLbs,
      baselineWeightLbs,
      baselineLabel,
      distanceLbs,
      progressPercent: null,
      visualPercent: 0,
      status: reached ? 'reached' : 'in-progress',
    }
  }

  const span = goalWeightLbs - baselineWeightLbs
  if (span === 0) {
    return {
      goal,
      latestWeightLbs,
      goalWeightLbs,
      baselineWeightLbs,
      baselineLabel,
      distanceLbs,
      progressPercent: null,
      visualPercent: 0,
      status: 'undefined-baseline',
    }
  }

  const progressPercent = ((latestWeightLbs - baselineWeightLbs) / span) * 100
  let status: WeightGoalProgress['status'] = 'in-progress'
  if (reached) status = 'reached'
  else if (progressPercent > 100) status = 'exceeded'
  else if (progressPercent < 0) status = 'away'

  return {
    goal,
    latestWeightLbs,
    goalWeightLbs,
    baselineWeightLbs,
    baselineLabel,
    distanceLbs,
    progressPercent,
    visualPercent: visualPercent(progressPercent),
    status,
  }
}

export function buildWeightAnalytics(args: {
  records: readonly WeighIn[]
  rangeId: AnalyticsRangeId
  today: Date
  profileWeightLbs: number
  goal: Goal
  goalWeightLbs: number | null
}): WeightAnalytics {
  const records = sortWeighIns(args.records)
  const range = resolveWeightRange(args.rangeId, records, args.today)
  const rangeRecords = weighInsInRange(records, range)
  const firstRecorded = records[0] ?? null
  const latestRecorded = records.at(-1) ?? null
  const latestInRange = rangeRecords.at(-1) ?? null

  return {
    range,
    records,
    rangeRecords,
    firstRecorded,
    latestRecorded,
    latestInRange,
    weighInCount: records.length,
    periodChangeLbs: changeBetween(
      rangeRecords[0] ?? null,
      latestInRange,
      rangeRecords.length,
    ),
    overallChangeLbs: changeBetween(firstRecorded, latestRecorded, records.length),
    profileWeightLbs: args.profileWeightLbs,
    goal: compareWeightGoal({
      goal: args.goal,
      latestWeightLbs: latestRecorded?.weightLbs ?? null,
      goalWeightLbs: args.goal === 'maintain' ? args.profileWeightLbs : args.goalWeightLbs,
      baselineWeightLbs: firstRecorded?.weightLbs ?? null,
    }),
  }
}
