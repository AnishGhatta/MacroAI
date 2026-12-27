import { useCallback, useEffect, useRef, useState } from 'react'
import { STORAGE_SAVE_ERROR } from '../services/storage.ts'
import { readWeightHistory, saveWeightHistory } from '../services/weightStorage.ts'
import type { WeighIn, WeightHistoryState, WeightUnit } from '../types/weight.ts'
import {
  removeWeighIn,
  replaceWeighInDate,
  sortWeighIns,
  upsertWeighIn,
  weighInForDate,
} from '../utils/weight.ts'

/** Local weigh-in history, persisted separately from onboarding and the food diary. */
export function useWeightHistory(today: Date) {
  const [loaded] = useState(() => readWeightHistory(today))
  const [history, setHistory] = useState<WeightHistoryState>(loaded.state)
  const historyRef = useRef(history)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    historyRef.current = history
  }, [history])

  const persist = useCallback((next: WeightHistoryState) => {
    if (!saveWeightHistory(next)) {
      setSaveError(STORAGE_SAVE_ERROR)
      return false
    }
    historyRef.current = next
    setHistory(next)
    setSaveError(null)
    return true
  }, [])

  const addOrUpdateWeighIn = useCallback(
    (entry: WeighIn) => {
      const current = historyRef.current
      return persist({
        ...current,
        entries: upsertWeighIn(current.entries, entry),
      })
    },
    [persist],
  )

  const updateWeighIn = useCallback(
    (currentDate: string, entry: WeighIn) => {
      const current = historyRef.current
      return persist({
        ...current,
        entries: replaceWeighInDate(current.entries, currentDate, entry),
      })
    },
    [persist],
  )

  const deleteWeighIn = useCallback(
    (dateKey: string) => {
      const current = historyRef.current
      return persist({
        ...current,
        entries: removeWeighIn(current.entries, dateKey),
      })
    },
    [persist],
  )

  const setDisplayUnit = useCallback(
    (displayUnit: WeightUnit) => {
      const current = historyRef.current
      if (current.displayUnit === displayUnit) return true
      return persist({ ...current, displayUnit })
    },
    [persist],
  )

  return {
    entries: sortWeighIns(history.entries),
    displayUnit: history.displayUnit,
    saveError,
    storageUnreadable: loaded.unreadable,
    storageAccess: loaded.access,
    addOrUpdateWeighIn,
    updateWeighIn,
    deleteWeighIn,
    setDisplayUnit,
    weighInForDate: (dateKey: string) => weighInForDate(history.entries, dateKey),
  }
}
