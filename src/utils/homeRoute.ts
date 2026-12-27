import {
  isFutureLocalDay,
  parseLocalDateKey,
  startOfLocalDay,
} from './dates.ts'

export type HomeScreen = 'dashboard' | 'progress'

export interface HomeRoute {
  screen: HomeScreen
  dateKey: string | null
}

const DEFAULT_ROUTE: HomeRoute = { screen: 'dashboard', dateKey: null }

function normalizeHashPath(hash: string): string {
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash
  if (!trimmed || trimmed === '/') return '/'
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

/** Parse a location hash into the dashboard or progress screen. Invalid dates are ignored. */
export function parseHomeHash(hash: string): HomeRoute {
  const pathWithQuery = normalizeHashPath(hash)
  const url = new URL(pathWithQuery, 'https://macroai.local')
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const screen: HomeScreen = path === '/progress' ? 'progress' : 'dashboard'
  const rawDate = url.searchParams.get('date')
  const dateKey =
    screen === 'dashboard' && rawDate && parseLocalDateKey(rawDate) ? rawDate : null
  return { screen, dateKey }
}

export function homeHash(route: HomeRoute = DEFAULT_ROUTE): string {
  if (route.screen === 'progress') return '#/progress'
  if (route.dateKey && parseLocalDateKey(route.dateKey)) {
    return `#/dashboard?date=${route.dateKey}`
  }
  return '#/dashboard'
}

export function isHomeScreen(value: string): value is HomeScreen {
  return value === 'dashboard' || value === 'progress'
}

/** Dashboard dates follow the hash. A missing or future date means today. */
export function resolveDashboardDate(dateKey: string | null, today: Date): Date {
  const startToday = startOfLocalDay(today)
  if (!dateKey) return startToday
  const parsed = parseLocalDateKey(dateKey)
  if (!parsed || isFutureLocalDay(parsed, startToday)) return startToday
  return parsed
}
