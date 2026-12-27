export const MAX_IMAGE_BYTES = 4 * 1024 * 1024
export const MIN_IMAGE_DIMENSION = 32
export const MAX_IMAGE_DIMENSION = 4_096
export const MAX_PHOTO_REQUEST_BODY_BYTES = 6 * 1024 * 1024

export type MealPhotoMimeType = 'image/jpeg' | 'image/png' | 'image/webp'

export interface ValidatedMealPhoto {
  mimeType: MealPhotoMimeType
  bytes: Buffer
  width: number
  height: number
  dataUrl: string
}

export type MealPhotoImageErrorCode = 'invalid_image' | 'unsupported_format' | 'too_large'

export class MealPhotoImageError extends Error {
  readonly code: MealPhotoImageErrorCode

  constructor(code: MealPhotoImageErrorCode, message: string) {
    super(message)
    this.name = 'MealPhotoImageError'
    this.code = code
  }
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function startsWith(bytes: Buffer, signature: Buffer): boolean {
  return bytes.length >= signature.length && bytes.subarray(0, signature.length).equals(signature)
}

function detectMimeType(bytes: Buffer): MealPhotoMimeType | 'unsupported' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (startsWith(bytes, PNG_SIGNATURE)) return 'image/png'
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  if (
    bytes.length >= 6 &&
    (bytes.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      bytes.subarray(0, 6).toString('ascii') === 'GIF89a')
  ) {
    return 'unsupported'
  }
  return null
}

function readPngSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 24) return null
  if (bytes.subarray(12, 16).toString('ascii') !== 'IHDR') return null
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

function readJpegSize(bytes: Buffer): { width: number; height: number } | null {
  let offset = 2
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1]
    if (marker === undefined) return null
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2
      continue
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    const length = bytes.readUInt16BE(offset + 2)
    if (length < 2 || offset + 2 + length > bytes.length) return null
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    if (isSof) {
      if (length < 7) return null
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
      }
    }
    offset += 2 + length
  }
  return null
}

function readUInt24LE(bytes: Buffer, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16)
}

function readWebpSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 30) return null
  const chunk = bytes.subarray(12, 16).toString('ascii')
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return {
      width: readUInt24LE(bytes, 24) + 1,
      height: readUInt24LE(bytes, 27) + 1,
    }
  }
  if (chunk === 'VP8 ' && bytes.length >= 30) {
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    }
  }
  if (chunk === 'VP8L' && bytes.length >= 25) {
    const bits = bytes.readUInt32LE(21)
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    }
  }
  return null
}

function readImageSize(
  mimeType: MealPhotoMimeType,
  bytes: Buffer,
): { width: number; height: number } | null {
  if (mimeType === 'image/png') return readPngSize(bytes)
  if (mimeType === 'image/jpeg') return readJpegSize(bytes)
  return readWebpSize(bytes)
}

function decodeImagePayload(image: string): Buffer | null {
  const trimmed = image.trim()
  if (!trimmed) return null

  const dataUrl = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed)
  const base64 = dataUrl ? dataUrl[2] : trimmed
  if (!base64 || !/^[A-Za-z0-9+/=\s]+$/.test(base64)) return null

  try {
    const bytes = Buffer.from(base64.replace(/\s+/g, ''), 'base64')
    return bytes.length > 0 ? bytes : null
  } catch {
    return null
  }
}

export function validateMealPhotoImage(image: string): ValidatedMealPhoto {
  const bytes = decodeImagePayload(image)
  if (!bytes) {
    throw new MealPhotoImageError('invalid_image', 'Send a valid JPEG, PNG, or WebP meal photo.')
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new MealPhotoImageError('too_large', 'The meal photo is too large.')
  }

  const detected = detectMimeType(bytes)
  if (detected === 'unsupported') {
    throw new MealPhotoImageError(
      'unsupported_format',
      'Use a JPEG, PNG, or WebP meal photo.',
    )
  }
  if (!detected) {
    throw new MealPhotoImageError('invalid_image', 'Send a valid JPEG, PNG, or WebP meal photo.')
  }

  const size = readImageSize(detected, bytes)
  if (!size || size.width < 1 || size.height < 1) {
    throw new MealPhotoImageError('invalid_image', 'The meal photo could not be read.')
  }
  if (size.width < MIN_IMAGE_DIMENSION || size.height < MIN_IMAGE_DIMENSION) {
    throw new MealPhotoImageError('invalid_image', 'The meal photo is too small to analyze.')
  }
  if (size.width > MAX_IMAGE_DIMENSION || size.height > MAX_IMAGE_DIMENSION) {
    throw new MealPhotoImageError('too_large', 'The meal photo dimensions are too large.')
  }

  return {
    mimeType: detected,
    bytes,
    width: size.width,
    height: size.height,
    dataUrl: `data:${detected};base64,${bytes.toString('base64')}`,
  }
}
