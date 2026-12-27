import {
  CameraError,
  cameraErrorFromUnknown,
  cameraUnavailableReason,
  openCamera,
  stopMediaStream,
  type CameraFailureCode,
} from '../camera/device.ts'

export { CameraError, cameraErrorFromUnknown, cameraUnavailableReason, stopMediaStream }
export type { CameraFailureCode }

export function cameraErrorMessage(error: unknown): string {
  if (error instanceof CameraError) {
    if (error.code === 'permission') {
      return 'Camera permission was denied. Enter the barcode manually instead.'
    }
    if (error.code === 'unavailable') {
      return 'No camera is available. Enter the barcode manually instead.'
    }
    if (error.code === 'busy') {
      return 'The camera is already in use. Enter the barcode manually instead.'
    }
    if (error.code === 'insecure') {
      return 'Camera scanning needs a secure browser context. Enter the barcode manually instead.'
    }
    if (error.code === 'unsupported') {
      return 'This browser cannot start the camera. Enter the barcode manually instead.'
    }
    return 'The camera could not be started. Enter the barcode manually instead.'
  }
  return 'The camera could not be started. Enter the barcode manually instead.'
}

export async function openRearCamera(): Promise<MediaStream> {
  return openCamera({
    facingMode: 'environment',
    width: 1280,
    height: 720,
  })
}
