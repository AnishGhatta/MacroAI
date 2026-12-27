import { CameraError } from '../camera/device.ts'

export function mealPhotoCameraErrorMessage(error: unknown): string {
  if (error instanceof CameraError) {
    if (error.code === 'permission') {
      return 'Camera permission was denied. Upload a photo instead.'
    }
    if (error.code === 'unavailable') {
      return 'No camera is available. Upload a photo instead.'
    }
    if (error.code === 'busy') {
      return 'The camera is already in use. Upload a photo instead.'
    }
    if (error.code === 'insecure') {
      return 'Camera capture needs a secure browser context. Upload a photo instead.'
    }
    if (error.code === 'unsupported') {
      return 'This browser cannot start the camera. Upload a photo instead.'
    }
    return 'The camera could not be started. Upload a photo instead.'
  }
  return 'The camera could not be started. Upload a photo instead.'
}
