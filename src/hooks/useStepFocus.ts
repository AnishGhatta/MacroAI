import { useEffect } from 'react'
import type { RefObject } from 'react'

/**
 * Moves focus into the current question when it changes, and onto the
 * offending control when validation fails (`errorCount` increments).
 */
export function useStepFocus(
  containerRef: RefObject<HTMLElement | null>,
  stepId: string,
  errorCount: number,
) {
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const target =
      container.querySelector<HTMLElement>('input[aria-invalid="true"]') ??
      container.querySelector<HTMLElement>('input:checked, input, textarea')
    target?.focus({ preventScroll: true })
  }, [containerRef, stepId, errorCount])
}
