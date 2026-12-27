import { homeHash, type HomeScreen } from '../../utils/homeRoute.ts'

export interface HomeNavItem {
  id: HomeScreen
  label: string
  href: string
}

/** Supported saved-plan destinations. Unsupported mockup items are omitted. */
export const HOME_NAV_ITEMS: readonly HomeNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    href: homeHash({ screen: 'dashboard', dateKey: null }),
  },
  {
    id: 'progress',
    label: 'Progress',
    href: homeHash({ screen: 'progress', dateKey: null }),
  },
]
