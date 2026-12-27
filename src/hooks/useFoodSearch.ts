import { useEffect, useRef, useState } from 'react'
import { searchFoods } from '../services/foodSearch/client.ts'
import { FoodSearchError, searchErrorMessage } from '../services/foodSearch/errors.ts'
import type { FoodSearchResult } from '../types/foodSearch.ts'
import { rankSearchResults } from '../services/mealMatch/scoreMatch.ts'

const DEBOUNCE_MS = 350
const MIN_QUERY = 2

export type FoodSearchStatus =
  | 'idle'
  | 'loading'
  | 'results'
  | 'empty'
  | 'error'
  | 'unconfigured'

export interface FoodSearchState {
  status: FoodSearchStatus
  results: FoodSearchResult[]
  message?: string
}

const IDLE: FoodSearchState = { status: 'idle', results: [] }

function mergeSearchResults(
  preferred: readonly FoodSearchResult[],
  extra: readonly FoodSearchResult[],
): FoodSearchResult[] {
  const seen = new Set<string>()
  const merged: FoodSearchResult[] = []
  for (const food of [...preferred, ...extra]) {
    if (seen.has(food.id)) continue
    seen.add(food.id)
    merged.push(food)
  }
  return merged
}

interface RemoteSearchState extends FoodSearchState {
  query: string
}

export function useFoodSearch(query: string, enabled: boolean) {
  const [remote, setRemote] = useState<RemoteSearchState>({ ...IDLE, query: '' })
  const [retryTick, setRetryTick] = useState(0)
  const requestId = useRef(0)

  const retry = () => setRetryTick((value) => value + 1)
  const trimmed = query.trim()

  useEffect(() => {
    if (!enabled || trimmed.length < MIN_QUERY) return

    const controller = new AbortController()
    const id = ++requestId.current
    const timer = window.setTimeout(() => {
      setRemote({ query: trimmed, status: 'loading', results: [] })
      void Promise.all([
        searchFoods(trimmed, { signal: controller.signal }),
        searchFoods(trimmed, { generic: true, signal: controller.signal }).catch((error: unknown) => {
          if (error instanceof FoodSearchError && error.code === 'aborted') throw error
          return [] as FoodSearchResult[]
        }),
      ])
        .then(([results, genericResults]) => {
          if (id !== requestId.current) return
          const merged = rankSearchResults(trimmed, mergeSearchResults(genericResults, results))
          setRemote(
            merged.length === 0
              ? { query: trimmed, status: 'empty', results: [] }
              : { query: trimmed, status: 'results', results: merged },
          )
        })
        .catch((error: unknown) => {
          if (id !== requestId.current) return
          if (error instanceof FoodSearchError && error.code === 'aborted') return
          setRemote({
            query: trimmed,
            status:
              error instanceof FoodSearchError && error.code === 'unconfigured'
                ? 'unconfigured'
                : 'error',
            results: [],
            message: searchErrorMessage(error),
          })
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [trimmed, enabled, retryTick])

  const state: FoodSearchState =
    !enabled || trimmed.length < MIN_QUERY
      ? IDLE
      : remote.query === trimmed
        ? remote
        : { status: 'loading', results: [] }

  return { ...state, retry }
}
