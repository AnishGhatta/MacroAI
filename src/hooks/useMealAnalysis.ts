import { useCallback, useEffect, useRef, useState } from 'react'
import { matchParsedMeal } from '../services/mealMatch/matchMeal.ts'
import { parseMealDescription } from '../services/mealParse/client.ts'
import { isFoodSearchError } from '../services/foodSearch/errors.ts'
import { isMealParseError, mealParseErrorMessage } from '../services/mealParse/errors.ts'
import type { MealMatchResult } from '../types/mealMatch.ts'
import { createRequestGate } from '../utils/requestGate.ts'

export type MealAnalysisStatus = 'idle' | 'parsing' | 'matching' | 'ready' | 'error'

export function useMealAnalysis() {
  const [status, setStatus] = useState<MealAnalysisStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<MealMatchResult | null>(null)
  const gate = useRef(createRequestGate())
  const abortRef = useRef<AbortController | null>(null)
  const inFlight = useRef(false)

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    inFlight.current = false
    gate.current.cancel()
    setStatus('idle')
    setError(null)
    setResult(null)
  }, [])

  useEffect(() => {
    const requestGate = gate.current
    return () => {
      abortRef.current?.abort()
      requestGate.cancel()
    }
  }, [])

  const analyze = useCallback(async (description: string): Promise<MealMatchResult | null> => {
    if (inFlight.current) return null

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    inFlight.current = true
    const requestId = gate.current.next()

    setStatus('parsing')
    setError(null)
    setResult(null)

    try {
      const parsed = await parseMealDescription(description, { signal: controller.signal })
      if (!gate.current.isCurrent(requestId)) return null
      setStatus('matching')
      const matched = await matchParsedMeal(parsed.foods, undefined, { signal: controller.signal })
      if (!gate.current.isCurrent(requestId)) return null
      setResult(matched)
      setStatus('ready')
      return matched
    } catch (caught) {
      if (!gate.current.isCurrent(requestId)) return null
      if (isMealParseError(caught) && caught.code === 'aborted') return null
      if (isFoodSearchError(caught) && caught.code === 'aborted') return null
      setError(mealParseErrorMessage(caught))
      setStatus('error')
      return null
    } finally {
      if (gate.current.isCurrent(requestId)) inFlight.current = false
    }
  }, [])

  return { status, error, result, analyze, reset }
}
