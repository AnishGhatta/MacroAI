import { MealPhotoError } from './errors.ts'
import {
  MEAL_PHOTO_MAX_DIMENSION,
  MEAL_PHOTO_MIN_DIMENSION,
  fitMealPhotoSize,
} from '../../utils/mealPhotoPrepare.ts'

export const MEAL_PHOTO_CAPTURE_MAX_DIMENSION = 2_048
export const MEAL_PHOTO_CAPTURE_JPEG_QUALITY = 0.92

export interface CaptureVideoLike {
  videoWidth: number
  videoHeight: number
}

export interface MealPhotoCaptureDeps {
  draw: (
    video: CaptureVideoLike,
    canvas: HTMLCanvasElement,
    width: number,
    height: number,
  ) => void
  encodeJpeg: (canvas: HTMLCanvasElement, quality: number) => Promise<Blob>
}

function defaultDraw(
  video: CaptureVideoLike,
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  const context = canvas.getContext('2d')
  if (!context) throw new MealPhotoError('invalid_image', 'That photo could not be captured.')
  context.drawImage(video as CanvasImageSource, 0, 0, width, height)
}

async function defaultEncodeJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality)
  })
  if (!blob) throw new MealPhotoError('invalid_image', 'That photo could not be captured.')
  return blob
}

const defaultDeps: MealPhotoCaptureDeps = {
  draw: defaultDraw,
  encodeJpeg: defaultEncodeJpeg,
}

export async function captureMealPhotoFromVideo(
  video: CaptureVideoLike,
  deps: MealPhotoCaptureDeps = defaultDeps,
): Promise<File> {
  const sourceWidth = video.videoWidth
  const sourceHeight = video.videoHeight
  if (sourceWidth < MEAL_PHOTO_MIN_DIMENSION || sourceHeight < MEAL_PHOTO_MIN_DIMENSION) {
    throw new MealPhotoError('too_small', 'That photo is too small to analyze.')
  }

  const size = fitMealPhotoSize(
    sourceWidth,
    sourceHeight,
    Math.min(MEAL_PHOTO_CAPTURE_MAX_DIMENSION, MEAL_PHOTO_MAX_DIMENSION),
  )
  const canvas =
    typeof document === 'undefined'
      ? ({ width: size.width, height: size.height } as HTMLCanvasElement)
      : document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  try {
    deps.draw(video, canvas, size.width, size.height)
    const blob = await deps.encodeJpeg(canvas, MEAL_PHOTO_CAPTURE_JPEG_QUALITY)
    if (blob.size <= 0) {
      throw new MealPhotoError('invalid_image', 'That photo could not be captured.')
    }
    return new File([blob], 'meal-photo.jpg', { type: 'image/jpeg' })
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
