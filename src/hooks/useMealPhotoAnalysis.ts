import { useCallback, useEffect, useRef, useState } from 'react'
import { matchParsedMeal } from '../services/mealMatch/matchMeal.ts'
import { analyzeMealPhoto } from '../services/mealPhoto/client.ts'
import { isFoodSearchError } from '../services/foodSearch/errors.ts'
import { isMealPhotoError, mealPhotoErrorMessage } from '../services/mealPhoto/errors.ts'
import type { MealMatchResult } from '../types/mealMatch.ts'
import type { PhotoMeal, PreparedMealPhoto } from '../types/mealPhoto.ts'
import { photoMealToParsedFoods } from '../utils/photoMealAdapter.ts'
import {
  createMealPhotoPreviewUrl,
  prepareMealPhoto,
  revokeMealPhotoPreviewUrl,
} from '../utils/mealPhotoPrepare.ts'
import { createRequestGate } from '../utils/requestGate.ts'

export type MealPhotoAnalysisStatus =
  | 'idle'
  | 'preparing'
  | 'ready'
  | 'analyzing'
  | 'matching'
  | 'success'
  | 'error'

export function useMealPhotoAnalysis() {
  const [status, setStatus] = useState<MealPhotoAnalysisStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [photo, setPhoto] = useState<PreparedMealPhoto | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [result, setResult] = useState<PhotoMeal | null>(null)
  const [matchResult, setMatchResult] = useState<MealMatchResult | null>(null)
  const gate = useRef(createRequestGate())
  const abortRef = useRef<AbortController | null>(null)
  const inFlight = useRef(false)
  const previewUrlRef = useRef<string | null>(null)

  const replacePreview = useCallback((next: string | null) => {
    revokeMealPhotoPreviewUrl(previewUrlRef.current)
    previewUrlRef.current = next
    setPreviewUrl(next)
  }, [])

  const cancelWork = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    inFlight.current = false
    gate.current.cancel()
  }, [])

  const clearPhoto = useCallback(() => {
    cancelWork()
    replacePreview(null)
    setPhoto(null)
    setResult(null)
    setMatchResult(null)
    setError(null)
    setStatus('idle')
  }, [cancelWork, replacePreview])

  const reset = useCallback(() => {
    clearPhoto()
  }, [clearPhoto])

  useEffect(() => {
    const requestGate = gate.current
    return () => {
      abortRef.current?.abort()
      requestGate.cancel()
      revokeMealPhotoPreviewUrl(previewUrlRef.current)
      previewUrlRef.current = null
    }
  }, [])

  const matchPhotoMeal = useCallback(async (meal: PhotoMeal, requestId: number, signal?: AbortSignal) => {
    setStatus('matching')
    const matched = await matchParsedMeal(photoMealToParsedFoods(meal), undefined, { signal })
    if (!gate.current.isCurrent(requestId)) return null
    setMatchResult(matched)
    setStatus('success')
    return matched
  }, [])

  const selectPhoto = useCallback(
    async (file: File): Promise<PreparedMealPhoto | null> => {
      cancelWork()
      const requestId = gate.current.next()
      inFlight.current = true
      setStatus('preparing')
      setError(null)
      setResult(null)
      setMatchResult(null)

      try {
        const prepared = await prepareMealPhoto(file)
        if (!gate.current.isCurrent(requestId)) return null
        replacePreview(createMealPhotoPreviewUrl(prepared.previewBlob))
        setPhoto(prepared)
        setStatus('ready')
        return prepared
      } catch (caught) {
        if (!gate.current.isCurrent(requestId)) return null
        replacePreview(null)
        setPhoto(null)
        setError(mealPhotoErrorMessage(caught))
        setStatus('error')
        return null
      } finally {
        if (gate.current.isCurrent(requestId)) inFlight.current = false
      }
    },
    [cancelWork, replacePreview],
  )

  const analyze = useCallback(async (): Promise<MealMatchResult | null> => {
    if (!photo || inFlight.current) return null

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    inFlight.current = true
    const requestId = gate.current.next()

    setStatus('analyzing')
    setError(null)
    setResult(null)
    setMatchResult(null)

    try {
      const meal = await analyzeMealPhoto(photo.dataUrl, { signal: controller.signal })
      if (!gate.current.isCurrent(requestId)) return null
      setResult(meal)
      return await matchPhotoMeal(meal, requestId, controller.signal)
    } catch (caught) {
      if (!gate.current.isCurrent(requestId)) return null
      if (isMealPhotoError(caught) && caught.code === 'aborted') {
        setStatus(photo ? 'ready' : 'idle')
        return null
      }
      if (isFoodSearchError(caught) && caught.code === 'aborted') {
        setStatus(photo ? 'ready' : 'idle')
        return null
      }
      setError(mealPhotoErrorMessage(caught))
      setStatus('error')
      return null
    } finally {
      if (gate.current.isCurrent(requestId)) inFlight.current = false
    }
  }, [matchPhotoMeal, photo])

  const retryMatch = useCallback(async (): Promise<MealMatchResult | null> => {
    if (!result || inFlight.current) return null

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    inFlight.current = true
    const requestId = gate.current.next()
    setError(null)

    try {
      return await matchPhotoMeal(result, requestId, controller.signal)
    } catch (caught) {
      if (!gate.current.isCurrent(requestId)) return null
      if (isFoodSearchError(caught) && caught.code === 'aborted') {
        setStatus(photo ? 'ready' : 'idle')
        return null
      }
      setError("Couldn't find nutrition information. Try again.")
      setStatus('error')
      return null
    } finally {
      if (gate.current.isCurrent(requestId)) inFlight.current = false
    }
  }, [matchPhotoMeal, photo, result])

  const reportSelectionError = useCallback(
    (message: string) => {
      cancelWork()
      setError(message)
      setStatus('error')
    },
    [cancelWork],
  )

  return {
    status,
    error,
    photo,
    previewUrl,
    result,
    matchResult,
    selectPhoto,
    analyze,
    retryMatch,
    clearPhoto,
    reset,
    reportSelectionError,
  }
}
