import type { RefObject } from 'react'
import type { MealPhotoCameraStatus } from '../../hooks/useMealPhotoCamera.ts'
import Button from '../ui/Button.tsx'

interface MealPhotoCameraProps {
  videoRef: RefObject<HTMLVideoElement | null>
  status: MealPhotoCameraStatus
  error: string | null
  canSwitch: boolean
  onSwitch: () => void
}

export default function MealPhotoCamera({
  videoRef,
  status,
  error,
  canSwitch,
  onSwitch,
}: MealPhotoCameraProps) {
  const live = status === 'live' || status === 'capturing'

  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm leading-relaxed text-muted">
        Frame the meal, then capture a still photo. Live camera frames stay in this browser.
      </p>
      <div className="overflow-hidden rounded-2xl border border-border bg-camera">
        <div className="relative aspect-[4/3] max-h-[min(28rem,56dvh)] bg-camera">
          <video
            ref={videoRef}
            className="h-full w-full object-contain"
            playsInline
            muted
            autoPlay
            aria-label="Meal camera preview"
          />
          {!live && (
            <div className="absolute inset-0 flex items-center justify-center bg-camera/70 px-4 text-center text-sm text-on-camera">
              {status === 'starting' ? (
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-4 shrink-0 animate-spin rounded-full border-2 border-on-camera/30 border-t-on-camera motion-reduce:animate-none"
                  />
                  Starting camera…
                </span>
              ) : (
                'Camera preview is not running.'
              )}
            </div>
          )}
        </div>
      </div>
      {canSwitch && live && (
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 w-full sm:w-auto"
          disabled={status === 'capturing'}
          onClick={onSwitch}
        >
          Switch camera
        </Button>
      )}
      <div aria-live="polite">
        {error && (
          <p className="text-sm leading-relaxed text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
