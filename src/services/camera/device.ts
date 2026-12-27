export type CameraFailureCode =
  | 'permission'
  | 'unavailable'
  | 'busy'
  | 'insecure'
  | 'unsupported'
  | 'failed'

export type CameraFacing = 'environment' | 'user'

export class CameraError extends Error {
  readonly code: CameraFailureCode

  constructor(code: CameraFailureCode, message: string) {
    super(message)
    this.name = 'CameraError'
    this.code = code
  }
}

export function cameraErrorFromUnknown(error: unknown): CameraError {
  if (error instanceof CameraError) return error
  const name = error instanceof DOMException || error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return new CameraError('permission', 'Camera permission was denied.')
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new CameraError('unavailable', 'No camera is available.')
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return new CameraError('busy', 'The camera is already in use.')
  }
  if (name === 'SecurityError') {
    return new CameraError('insecure', 'Camera access needs a secure context.')
  }
  if (name === 'NotSupportedError' || name === 'TypeError') {
    return new CameraError('unsupported', 'This browser cannot start the camera.')
  }
  return new CameraError('failed', 'The camera could not be started.')
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return
  for (const track of stream.getTracks()) track.stop()
}

export function cameraUnavailableReason(): CameraError | null {
  if (typeof window === 'undefined') {
    return new CameraError('unsupported', 'Camera access is unavailable.')
  }
  if (!window.isSecureContext) {
    return new CameraError('insecure', 'Camera access needs a secure context.')
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return new CameraError('unsupported', 'This browser cannot start the camera.')
  }
  return null
}

export interface OpenCameraOptions {
  facingMode?: CameraFacing
  deviceId?: string
  width?: number
  height?: number
}

function videoConstraints(options: OpenCameraOptions): MediaTrackConstraints {
  const constraints: MediaTrackConstraints = {
    width: { ideal: options.width ?? 1280 },
    height: { ideal: options.height ?? 720 },
  }
  if (options.deviceId) {
    constraints.deviceId = { exact: options.deviceId }
    return constraints
  }
  if (options.facingMode) {
    constraints.facingMode = { ideal: options.facingMode }
  }
  return constraints
}

export async function openCamera(options: OpenCameraOptions = {}): Promise<MediaStream> {
  const blocked = cameraUnavailableReason()
  if (blocked) throw blocked
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: videoConstraints(options),
    })
  } catch (error) {
    const mapped = cameraErrorFromUnknown(error)
    if (mapped.code === 'unavailable' && (options.deviceId || options.facingMode)) {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: false, video: true })
      } catch (fallbackError) {
        throw cameraErrorFromUnknown(fallbackError)
      }
    }
    throw mapped
  }
}

export async function listVideoInputs(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    return devices.filter((device) => device.kind === 'videoinput')
  } catch {
    return []
  }
}

export function streamVideoTrack(stream: MediaStream | null | undefined): MediaStreamTrack | null {
  return stream?.getVideoTracks()[0] ?? null
}

export function streamFacingMode(stream: MediaStream | null | undefined): CameraFacing | null {
  const facing = streamVideoTrack(stream)?.getSettings().facingMode
  return facing === 'user' || facing === 'environment' ? facing : null
}

export function streamDeviceId(stream: MediaStream | null | undefined): string | null {
  const deviceId = streamVideoTrack(stream)?.getSettings().deviceId
  return deviceId || null
}

export function oppositeFacing(facing: CameraFacing): CameraFacing {
  return facing === 'environment' ? 'user' : 'environment'
}

/** Prefer the rear camera on phones and an available webcam on desktop. */
export function preferredMealPhotoFacing(): CameraFacing {
  if (typeof navigator === 'undefined') return 'environment'
  const coarsePointer =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  return coarsePointer || mobileUa ? 'environment' : 'user'
}
