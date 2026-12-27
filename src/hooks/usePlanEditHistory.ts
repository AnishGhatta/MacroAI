import { useEffect, useRef } from 'react'

const PLAN_EDIT_STATE = { macroaiPlanEdit: true } as const

function currentHash(): string {
  return window.location.hash || '#/dashboard'
}

function isPlanEditState(state: unknown): boolean {
  return Boolean(
    state &&
      typeof state === 'object' &&
      'macroaiPlanEdit' in state &&
      (state as { macroaiPlanEdit?: unknown }).macroaiPlanEdit === true,
  )
}

/** Keep plan editing on the hash that was open, and treat browser Back as cancel. */
export function usePlanEditHistory(active: boolean, onCancel: () => void) {
  const onCancelRef = useRef(onCancel)

  useEffect(() => {
    onCancelRef.current = onCancel
  }, [onCancel])

  useEffect(() => {
    if (!active) return

    const hash = currentHash()
    if (!isPlanEditState(window.history.state)) {
      window.history.pushState(PLAN_EDIT_STATE, '', hash)
    }

    const onPopState = () => {
      onCancelRef.current()
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
    }
  }, [active])
}

/** Drop the plan-edit history entry after a successful save. */
export function clearPlanEditHistory() {
  if (!isPlanEditState(window.history.state)) return
  window.history.replaceState(null, '', currentHash())
}

/** Leave plan editing through history when that entry was pushed. */
export function exitPlanEditHistory(onCancel: () => void) {
  if (isPlanEditState(window.history.state)) {
    window.history.back()
    return
  }
  onCancel()
}
