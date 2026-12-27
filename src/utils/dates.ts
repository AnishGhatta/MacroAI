/** Local calendar helpers — dashboard dates must not shift with UTC. */

export const LOCAL_DATE_KEY = /^\d{4}-\d{2}-\d{2}$/

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Milliseconds until the next local calendar midnight, using local date arithmetic. */
export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.max(0, nextMidnight.getTime() - now.getTime())
}

/** Parse a YYYY-MM-DD key as a local calendar day. Invalid dates return null. */
export function parseLocalDateKey(key: string): Date | null {
  if (!LOCAL_DATE_KEY.test(key)) return null
  const year = Number(key.slice(0, 4))
  const month = Number(key.slice(5, 7))
  const day = Number(key.slice(8, 10))
  const date = new Date(year, month - 1, day)
  return toLocalDateKey(date) === key ? date : null
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return toLocalDateKey(a) === toLocalDateKey(b)
}

/** Keep the current local day unless the calendar date has changed. */
export function syncLocalToday(current: Date, now: Date = new Date()): Date {
  const next = startOfLocalDay(now)
  return isSameLocalDay(current, next) ? startOfLocalDay(current) : next
}

/** If the selected day was the previous local today, follow the new calendar date. */
export function followLocalToday(
  selected: Date,
  previousToday: Date,
  nextToday: Date,
): Date {
  return isSameLocalDay(selected, previousToday) ? startOfLocalDay(nextToday) : selected
}

export function isFutureLocalDay(date: Date, today: Date): boolean {
  return toLocalDateKey(date) > toLocalDateKey(today)
}

export function addLocalDays(date: Date, days: number): Date {
  const next = startOfLocalDay(date)
  next.setDate(next.getDate() + days)
  return next
}

/** Step one day unless that would move past `today`. */
export function shiftSelectableDay(date: Date, days: number, today: Date): Date {
  const next = addLocalDays(date, days)
  return isFutureLocalDay(next, today) ? startOfLocalDay(date) : next
}

export function formatDashboardDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export type DayGreeting = 'Good morning' | 'Good afternoon' | 'Good evening'

export function greetingForHour(hour: number): DayGreeting {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
