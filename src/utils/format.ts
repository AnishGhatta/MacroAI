import type { NutritionPlan } from '../types/plan.ts'
import { roundTo } from './units.ts'

export const formatNumber = (value: number): string =>
  value.toLocaleString('en-US')

export function formatWeeklyChange(lbs: number): string {
  if (lbs === 0) return 'No change (maintenance)'
  const sign = lbs > 0 ? '+' : '−'
  return `${sign}${Math.abs(lbs).toFixed(2).replace(/0$/, '')} lb / week`
}

export function formatTimeline(plan: NutritionPlan): string {
  if (!plan.timeline) return 'Not available'
  const { weeks } = plan.timeline
  if (weeks > 104) return 'More than 2 years'
  const months = roundTo(weeks / 4.345, 1)
  return weeks < 8
    ? `About ${weeks} ${weeks === 1 ? 'week' : 'weeks'}`
    : `About ${weeks} weeks (~${months} months)`
}
