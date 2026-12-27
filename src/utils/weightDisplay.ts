import type { Goal } from '../types/onboarding.ts'
import type { WeightUnit } from '../types/weight.ts'
import type { WeightGoalProgress } from './weightAnalytics.ts'
import { formatChartDetailDate } from './progressCharts.ts'
import { roundTo } from './units.ts'
import { weightFromLbs } from './weight.ts'

export function formatWeightValue(weightLbs: number, unit: WeightUnit): string {
  const value = roundTo(weightFromLbs(weightLbs, unit), 1)
  return `${value.toFixed(1)} ${unit}`
}

export function formatWeightChange(changeLbs: number | null, unit: WeightUnit): string {
  if (changeLbs === null) return 'Unavailable'
  if (Math.abs(changeLbs) < 0.05) return `No change`
  const value = roundTo(weightFromLbs(Math.abs(changeLbs), unit), 1)
  return `${changeLbs > 0 ? '+' : '−'}${value.toFixed(1)} ${unit}`
}

export function formatWeighInDate(dateKey: string): string {
  return formatChartDetailDate(dateKey)
}

export function goalProgressCaption(progress: WeightGoalProgress, unit: WeightUnit): string {
  if (progress.status === 'missing-weight') {
    return 'Log a weigh-in to compare your latest recorded weight with the current goal.'
  }
  if (progress.status === 'missing-goal') {
    return 'No current goal weight is stored for this plan.'
  }
  if (progress.latestWeightLbs === null || progress.goalWeightLbs === null) {
    return 'Goal comparison is unavailable.'
  }

  const latest = formatWeightValue(progress.latestWeightLbs, unit)
  const goal = formatWeightValue(progress.goalWeightLbs, unit)
  const distance =
    progress.distanceLbs === null
      ? null
      : formatWeightValue(Math.abs(progress.distanceLbs), unit)

  if (progress.goal === 'maintain' || progress.status === 'maintenance') {
    if (progress.distanceLbs === null || Math.abs(progress.distanceLbs) < 0.05) {
      return `Latest recorded weight ${latest} matches the current maintenance weight ${goal}.`
    }
    return `Latest recorded weight ${latest} is ${distance} from the current maintenance weight ${goal}.`
  }

  if (progress.status === 'reached') {
    return `Latest recorded weight ${latest} matches the current goal of ${goal}.`
  }

  const direction =
    progress.distanceLbs !== null && progress.distanceLbs > 0 ? 'above' : 'below'
  const baseline = progress.baselineLabel
    ? ` Progress uses the ${progress.baselineLabel} as the baseline.`
    : ''
  const percent =
    progress.progressPercent === null
      ? ''
      : ` Recorded progress from that baseline is ${roundTo(progress.progressPercent, 1)}%.`
  return `Latest recorded weight ${latest} is ${distance} ${direction} the current goal of ${goal}.${percent}${baseline}`
}

export function goalKindLabel(goal: Goal): string {
  if (goal === 'lose') return 'Weight-loss goal'
  if (goal === 'gain') return 'Weight-gain goal'
  return 'Maintenance goal'
}
