import type { PreparedMealPhoto } from '../types/mealPhoto.ts'
import { MealPhotoError } from '../services/mealPhoto/errors.ts'

export const MEAL_PHOTO_MAX_BYTES = 4 * 1024 * 1024
export const MEAL_PHOTO_MIN_DIMENSION = 32
export const MEAL_PHOTO_MAX_DIMENSION = 4_096
export const MEAL_PHOTO_TARGET_MAX_DIMENSION = 2_048
export const MEAL_PHOTO_MAX_SOURCE_BYTES = 25 * 1024 * 1024
export const MEAL_PHOTO_JPEG_QUALITY = 0.86
export const MEAL_PHOTO_MIN_JPEG_QUALITY = 0.7

const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
const HEIC_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
])
const SUPPORTED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp'])
const HEIC_EXTENSIONS = new Set(['heic', 'heif'])

export interface DecodedMealPhoto {
  width: number
  height: number
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void
  close: () => void
}

export interface MealPhotoPrepareDeps {
  decode: (file: Blob) => Promise<DecodedMealPhoto>
  encodeJpeg: (
    decoded: DecodedMealPhoto,
    width: number,
    height: number,
    quality: number,
  ) => Promise<Blob>
  readDataUrl: (blob: Blob) => Promise<string>
}

export interface MealPhotoFileLike {
  name: string
  type: string
  size: number
}

function fileExtension(name: string): string {
  const index = name.lastIndexOf('.')
  return index >= 0 ? name.slice(index + 1).toLowerCase() : ''
}

function normalizedType(type: string): string {
  return type.trim().toLowerCase()
}

export function isSupportedMealPhotoType(file: MealPhotoFileLike): boolean {
  const type = normalizedType(file.type)
  if (SUPPORTED_TYPES.has(type)) return true
  if (!type) return SUPPORTED_EXTENSIONS.has(fileExtension(file.name))
  return false
}

export function isHeicMealPhoto(file: MealPhotoFileLike): boolean {
  const type = normalizedType(file.type)
  if (HEIC_TYPES.has(type)) return true
  return HEIC_EXTENSIONS.has(fileExtension(file.name))
}

export function selectMealPhotoFile<T extends MealPhotoFileLike>(
  files: ArrayLike<T> | null | undefined,
): T {
  if (!files || files.length === 0) {
    throw new MealPhotoError('invalid', 'Choose one meal photo.')
  }
  if (files.length > 1) {
    throw new MealPhotoError('invalid', 'Select one photo at a time.')
  }
  const file = files[0]
  if (!file) throw new MealPhotoError('invalid', 'Choose one meal photo.')
  return file
}

export function validateMealPhotoFile(file: MealPhotoFileLike): void {
  if (file.size <= 0) {
    throw new MealPhotoError('invalid_image', 'That photo could not be read.')
  }
  if (file.size > MEAL_PHOTO_MAX_SOURCE_BYTES) {
    throw new MealPhotoError('too_large', 'That photo is too large to prepare.')
  }

  const type = normalizedType(file.type)
  if (isSupportedMealPhotoType(file) || isHeicMealPhoto(file)) return
  if (!type || type.startsWith('image/')) return
  throw new MealPhotoError('unsupported_format', 'Unsupported meal photo format.')
}

export function fitMealPhotoSize(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxEdge) return { width, height }
  const scale = maxEdge / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function isSuitableOriginalMealPhoto(
  file: MealPhotoFileLike,
  width: number,
  height: number,
): boolean {
  if (!isSupportedMealPhotoType(file)) return false
  if (file.size > MEAL_PHOTO_MAX_BYTES) return false
  if (width < MEAL_PHOTO_MIN_DIMENSION || height < MEAL_PHOTO_MIN_DIMENSION) return false
  if (width > MEAL_PHOTO_MAX_DIMENSION || height > MEAL_PHOTO_MAX_DIMENSION) return false
  return true
}

function mimeFromDataUrl(dataUrl: string): PreparedMealPhoto['mimeType'] | null {
  if (dataUrl.startsWith('data:image/jpeg')) return 'image/jpeg'
  if (dataUrl.startsWith('data:image/png')) return 'image/png'
  if (dataUrl.startsWith('data:image/webp')) return 'image/webp'
  return null
}

function originalMime(file: MealPhotoFileLike): PreparedMealPhoto['mimeType'] | null {
  const type = normalizedType(file.type)
  if (type === 'image/png') return 'image/png'
  if (type === 'image/webp') return 'image/webp'
  if (type === 'image/jpeg' || type === 'image/jpg') return 'image/jpeg'
  const extension = fileExtension(file.name)
  if (extension === 'png') return 'image/png'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  return null
}

async function decodeWithImageElement(file: Blob): Promise<DecodedMealPhoto> {
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('decode'))
      element.src = url
    })
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => {
        context.drawImage(image, 0, 0, width, height)
      },
      close: () => undefined,
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function decodeMealPhoto(file: Blob): Promise<DecodedMealPhoto> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (context, width, height) => {
          context.drawImage(bitmap, 0, 0, width, height)
        },
        close: () => bitmap.close(),
      }
    } catch {
      // Fall through to the Image element path.
    }
  }
  return decodeWithImageElement(file)
}

async function encodeJpeg(
  decoded: DecodedMealPhoto,
  width: number,
  height: number,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new MealPhotoError('invalid_image', 'That photo could not be prepared.')
  decoded.draw(context, width, height)
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality)
  })
  canvas.width = 0
  canvas.height = 0
  if (!blob) throw new MealPhotoError('invalid_image', 'That photo could not be prepared.')
  return blob
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('read'))
    }
    reader.onerror = () => reject(new Error('read'))
    reader.readAsDataURL(blob)
  })
}

const defaultDeps: MealPhotoPrepareDeps = {
  decode: decodeMealPhoto,
  encodeJpeg,
  readDataUrl,
}

async function compressDecodedPhoto(
  decoded: DecodedMealPhoto,
  deps: MealPhotoPrepareDeps,
): Promise<{ blob: Blob; width: number; height: number }> {
  let { width, height } = fitMealPhotoSize(
    decoded.width,
    decoded.height,
    Math.min(MEAL_PHOTO_TARGET_MAX_DIMENSION, MEAL_PHOTO_MAX_DIMENSION),
  )
  let quality = MEAL_PHOTO_JPEG_QUALITY

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const blob = await deps.encodeJpeg(decoded, width, height, quality)
    if (blob.size <= MEAL_PHOTO_MAX_BYTES) return { blob, width, height }
    if (quality > MEAL_PHOTO_MIN_JPEG_QUALITY) {
      quality = Math.max(MEAL_PHOTO_MIN_JPEG_QUALITY, quality - 0.08)
      continue
    }
    const next = fitMealPhotoSize(width, height, Math.max(MEAL_PHOTO_MIN_DIMENSION, Math.round(Math.max(width, height) * 0.8)))
    if (next.width === width && next.height === height) break
    width = next.width
    height = next.height
    quality = MEAL_PHOTO_JPEG_QUALITY
  }

  throw new MealPhotoError('too_large', 'That photo is too large to prepare.')
}

export async function prepareMealPhoto(
  file: File,
  deps: MealPhotoPrepareDeps = defaultDeps,
): Promise<PreparedMealPhoto> {
  validateMealPhotoFile(file)

  let decoded: DecodedMealPhoto
  try {
    decoded = await deps.decode(file)
  } catch {
    if (isHeicMealPhoto(file) || !isSupportedMealPhotoType(file)) {
      throw new MealPhotoError(
        'unsupported_format',
        'Use a JPEG, PNG, or WebP photo. This browser could not convert that format.',
      )
    }
    throw new MealPhotoError('invalid_image', 'That photo could not be read.')
  }

  try {
    if (decoded.width < MEAL_PHOTO_MIN_DIMENSION || decoded.height < MEAL_PHOTO_MIN_DIMENSION) {
      throw new MealPhotoError('too_small', 'That photo is too small to analyze.')
    }

    if (isSuitableOriginalMealPhoto(file, decoded.width, decoded.height)) {
      const dataUrl = await deps.readDataUrl(file)
      const mimeType = mimeFromDataUrl(dataUrl) ?? originalMime(file)
      if (!mimeType) {
        throw new MealPhotoError('unsupported_format', 'Unsupported meal photo format.')
      }
      return {
        fileName: file.name,
        previewBlob: file,
        dataUrl,
        mimeType,
        width: decoded.width,
        height: decoded.height,
        byteLength: file.size,
        recompressed: false,
      }
    }

    const compressed = await compressDecodedPhoto(decoded, deps)
    if (
      compressed.width < MEAL_PHOTO_MIN_DIMENSION ||
      compressed.height < MEAL_PHOTO_MIN_DIMENSION
    ) {
      throw new MealPhotoError('too_small', 'That photo is too small to analyze.')
    }
    const dataUrl = await deps.readDataUrl(compressed.blob)
    return {
      fileName: file.name,
      previewBlob: compressed.blob,
      dataUrl,
      mimeType: 'image/jpeg',
      width: compressed.width,
      height: compressed.height,
      byteLength: compressed.blob.size,
      recompressed: true,
    }
  } finally {
    decoded.close()
  }
}

export function createMealPhotoPreviewUrl(blob: Blob): string {
  return URL.createObjectURL(blob)
}

export function revokeMealPhotoPreviewUrl(url: string | null): void {
  if (url) URL.revokeObjectURL(url)
}
