import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createMealPhotoCameraSession,
  type MealPhotoCameraStatus,
} from '../services/mealPhoto/cameraSession.ts'

export type { MealPhotoCameraStatus }

export function useMealPhotoCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const sessionRef = useRef<ReturnType<typeof createMealPhotoCameraSession> | null>(null)
  const [status, setStatus] = useState<MealPhotoCameraStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [canSwitch, setCanSwitch] = useState(false)

  useEffect(() => {
    const session = createMealPhotoCameraSession({
      getVideo: () => videoRef.current,
      onStatus: setStatus,
      onError: setError,
      onCanSwitch: setCanSwitch,
    })
    sessionRef.current = session
    if (active) void session.start()
    return () => {
      session.stop()
      sessionRef.current = null
    }
  }, [active])

  const stop = useCallback(() => {
    sessionRef.current?.stop()
  }, [])

  const switchCamera = useCallback(async () => {
    await sessionRef.current?.switchCamera()
  }, [])

  const capture = useCallback(async () => {
    return (await sessionRef.current?.capture()) ?? null
  }, [])

  return { videoRef, status, error, canSwitch, stop, switchCamera, capture }
}
