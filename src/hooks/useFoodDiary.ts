import { useCallback, useEffect, useRef, useState } from 'react'
import { readDailyDiary, saveDailyDiary } from '../services/storage.ts'
import type { DailyDiaryState } from '../types/daily.ts'
import type { FoodEntryInput } from '../types/food.ts'
import {
  diarySaveErrorAfterFailure,
  diarySaveErrorAfterSuccess,
  dismissDialogDiarySaveError,
  EMPTY_DIARY_SAVE_ERROR,
  type DiarySaveErrorOrigin,
  type DiarySaveErrorState,
} from '../utils/diarySaveError.ts'
import { createFoodEntry, removeFoodEntry, updateFoodEntry } from '../utils/foodDiary.ts'
import { adjustWaterForDate } from '../utils/water.ts'

/** Local daily log (food + water), persisted separately from onboarding. */
export function useFoodDiary() {
  const [loaded] = useState(() => readDailyDiary())
  const [diary, setDiary] = useState<DailyDiaryState>(loaded.state)
  const diaryRef = useRef(diary)
  const [saveErrorState, setSaveErrorState] = useState<DiarySaveErrorState>(EMPTY_DIARY_SAVE_ERROR)

  useEffect(() => {
    diaryRef.current = diary
  }, [diary])

  const persist = useCallback((next: DailyDiaryState, origin: DiarySaveErrorOrigin) => {
    if (!saveDailyDiary(next)) {
      setSaveErrorState(diarySaveErrorAfterFailure(origin))
      return false
    }
    diaryRef.current = next
    setDiary(next)
    setSaveErrorState(diarySaveErrorAfterSuccess())
    return true
  }, [])

  const addFood = useCallback(
    (input: FoodEntryInput) => {
      const entry = createFoodEntry(input)
      const current = diaryRef.current
      if (!persist({ ...current, entries: [...current.entries, entry] }, 'dialog')) return null
      return entry
    },
    [persist],
  )

  const addFoods = useCallback(
    (inputs: readonly FoodEntryInput[]) => {
      const created = inputs.map((input) => createFoodEntry(input))
      const current = diaryRef.current
      if (!persist({ ...current, entries: [...current.entries, ...created] }, 'dialog')) return null
      return created
    },
    [persist],
  )

  const updateFood = useCallback(
    (id: string, input: FoodEntryInput) => {
      const current = diaryRef.current
      return persist(
        {
          ...current,
          entries: updateFoodEntry(current.entries, id, input),
        },
        'dialog',
      )
    },
    [persist],
  )

  const deleteFood = useCallback(
    (id: string) => {
      const current = diaryRef.current
      return persist(
        {
          ...current,
          entries: removeFoodEntry(current.entries, id),
        },
        'dialog',
      )
    },
    [persist],
  )

  const adjustWater = useCallback(
    (dateKey: string, deltaMl: number) => {
      const current = diaryRef.current
      return persist(
        {
          ...current,
          days: adjustWaterForDate(current.days, dateKey, deltaMl),
        },
        'page',
      )
    },
    [persist],
  )

  const dismissDialogSaveError = useCallback(() => {
    setSaveErrorState((current) => dismissDialogDiarySaveError(current))
  }, [])

  return {
    entries: diary.entries,
    days: diary.days,
    saveError: saveErrorState.message,
    storageUnreadable: loaded.unreadable,
    storageAccess: loaded.access,
    addFood,
    addFoods,
    updateFood,
    deleteFood,
    adjustWater,
    dismissDialogSaveError,
  }
}
