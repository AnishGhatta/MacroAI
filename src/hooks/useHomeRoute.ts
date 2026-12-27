import { useCallback, useEffect, useState } from 'react'
import { homeHash, parseHomeHash, type HomeRoute } from '../utils/homeRoute.ts'

function readRoute(): HomeRoute {
  return parseHomeHash(window.location.hash)
}

/** Hash routing for the saved-plan home screens. Refresh and back/forward stay in sync. */
export function useHomeRoute() {
  const [route, setRoute] = useState<HomeRoute>(readRoute)

  useEffect(() => {
    const sync = () => setRoute(readRoute())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    if (!window.location.hash) {
      window.history.replaceState(null, '', homeHash())
    }
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  const navigate = useCallback((next: HomeRoute) => {
    const hash = homeHash(next)
    if (window.location.hash === hash) {
      setRoute(parseHomeHash(hash))
      return
    }
    window.location.hash = hash
  }, [])

  return { route, navigate }
}
