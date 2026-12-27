import { useEffect, useState } from 'react'
import { msUntilNextLocalMidnight, startOfLocalDay, syncLocalToday } from '../utils/dates.ts'

const MIDNIGHT_BUFFER_MS = 50

/** Local calendar today, refreshed at midnight and when the app is focused or navigated. */
export function useLocalToday(): Date {
  const [today, setToday] = useState(() => startOfLocalDay(new Date()))

  useEffect(() => {
    let timer: number | undefined

    const refresh = () => {
      setToday((current) => syncLocalToday(current))
    }

    const scheduleMidnight = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        refresh()
        scheduleMidnight()
      }, msUntilNextLocalMidnight() + MIDNIGHT_BUFFER_MS)
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refresh()
        scheduleMidnight()
      }
    }

    const onFocus = () => {
      refresh()
      scheduleMidnight()
    }

    scheduleMidnight()
    window.addEventListener('focus', onFocus)
    window.addEventListener('hashchange', refresh)
    window.addEventListener('pageshow', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('hashchange', refresh)
      window.removeEventListener('pageshow', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return today
}
