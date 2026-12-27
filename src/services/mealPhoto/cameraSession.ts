import {
  listVideoInputs,
  openCamera,
  oppositeFacing,
  preferredMealPhotoFacing,
  stopMediaStream,
  streamDeviceId,
  streamFacingMode,
  type CameraFacing,
  type OpenCameraOptions,
} from '../camera/device.ts'
import { MealPhotoError } from './errors.ts'
import { mealPhotoCameraErrorMessage } from './cameraMessages.ts'
import { captureMealPhotoFromVideo, type CaptureVideoLike } from './capture.ts'

export type MealPhotoCameraStatus = 'idle' | 'starting' | 'live' | 'capturing' | 'error'

export interface MealPhotoCameraVideoTarget extends CaptureVideoLike {
  srcObject: MediaProvider | null
  play: () => Promise<void>
}

export interface MealPhotoCameraSessionOptions {
  getVideo: () => MealPhotoCameraVideoTarget | null
  onStatus: (status: MealPhotoCameraStatus) => void
  onError: (message: string | null) => void
  onCanSwitch: (canSwitch: boolean) => void
  openCamera?: (options: OpenCameraOptions) => Promise<MediaStream>
  listCameras?: () => Promise<MediaDeviceInfo[]>
  captureFrame?: (video: MealPhotoCameraVideoTarget) => Promise<File>
  preferredFacing?: () => CameraFacing
  waitForFrame?: (video: MealPhotoCameraVideoTarget) => Promise<void>
}

async function defaultWaitForFrame(video: MealPhotoCameraVideoTarget): Promise<void> {
  const started = Date.now()
  while (video.videoWidth < 32 || video.videoHeight < 32) {
    if (Date.now() - started > 2_500) {
      throw new MealPhotoError('too_small', 'That photo is too small to analyze.')
    }
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
}

export function createMealPhotoCameraSession(options: MealPhotoCameraSessionOptions) {
  const open = options.openCamera ?? openCamera
  const listCameras = options.listCameras ?? listVideoInputs
  const captureFrame = options.captureFrame ?? captureMealPhotoFromVideo
  const preferredFacing = options.preferredFacing ?? preferredMealPhotoFacing
  const waitForFrame = options.waitForFrame ?? defaultWaitForFrame

  let generation = 0
  let stream: MediaStream | null = null
  let facing: CameraFacing = preferredFacing()
  let deviceId: string | null = null
  let capturing = false

  const releaseCamera = () => {
    stopMediaStream(stream)
    stream = null
    const video = options.getVideo()
    if (video) video.srcObject = null
  }

  const refreshSwitchAvailability = async (activeGeneration: number) => {
    const cameras = await listCameras()
    if (activeGeneration !== generation) return
    options.onCanSwitch(cameras.length > 1)
  }

  const stop = () => {
    generation += 1
    capturing = false
    releaseCamera()
    options.onCanSwitch(false)
    options.onStatus('idle')
  }

  const start = async (
    nextFacing: CameraFacing = facing,
    nextDeviceId: string | null = null,
  ): Promise<boolean> => {
    stop()
    const activeGeneration = generation
    facing = nextFacing
    deviceId = nextDeviceId
    options.onError(null)
    options.onStatus('starting')
    try {
      const nextStream = await open({
        facingMode: nextDeviceId ? undefined : nextFacing,
        deviceId: nextDeviceId ?? undefined,
        width: 1920,
        height: 1080,
      })
      if (activeGeneration !== generation) {
        stopMediaStream(nextStream)
        return false
      }
      stream = nextStream
      facing = streamFacingMode(nextStream) ?? nextFacing
      deviceId = streamDeviceId(nextStream) ?? nextDeviceId
      const video = options.getVideo()
      if (!video) {
        releaseCamera()
        options.onStatus('error')
        options.onError('The camera preview is unavailable. Upload a photo instead.')
        return false
      }
      video.srcObject = nextStream
      await video.play()
      if (activeGeneration !== generation) {
        stopMediaStream(nextStream)
        if (stream === nextStream) releaseCamera()
        return false
      }
      options.onStatus('live')
      void refreshSwitchAvailability(activeGeneration)
      return true
    } catch (caught) {
      if (activeGeneration !== generation) return false
      releaseCamera()
      options.onStatus('error')
      options.onError(mealPhotoCameraErrorMessage(caught))
      return false
    }
  }

  const switchCamera = async () => {
    if (!stream || capturing) return
    const previousFacing = facing
    const previousDeviceId = deviceId
    const cameras = await listCameras()
    const currentId = deviceId
    let switched = false
    if (cameras.length > 1 && currentId) {
      const currentIndex = cameras.findIndex((camera) => camera.deviceId === currentId)
      const next = cameras[(Math.max(currentIndex, 0) + 1) % cameras.length]
      if (next?.deviceId && next.deviceId !== currentId) {
        switched = await start(facing, next.deviceId)
      }
    }
    if (!switched) {
      switched = await start(oppositeFacing(facing), null)
    }
    if (!switched) {
      await start(previousFacing, previousDeviceId)
    }
  }

  const capture = async (): Promise<File | null> => {
    if (!stream || capturing) return null
    const video = options.getVideo()
    if (!video) {
      options.onError('The camera preview is unavailable. Upload a photo instead.')
      return null
    }
    const activeGeneration = generation
    capturing = true
    options.onStatus('capturing')
    try {
      await waitForFrame(video)
      if (activeGeneration !== generation) return null
      const file = await captureFrame(video)
      if (activeGeneration !== generation) return null
      stop()
      return file
    } catch (caught) {
      if (activeGeneration !== generation) return null
      capturing = false
      options.onStatus('live')
      options.onError(
        caught instanceof MealPhotoError
          ? caught.message
          : 'That photo could not be captured. Try again or upload a photo instead.',
      )
      return null
    }
  }

  return { start, stop, switchCamera, capture }
}
