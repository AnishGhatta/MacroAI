import { afterEach, describe, expect, it, vi } from 'vitest'
import { MealPhotoError } from '../services/mealPhoto/errors.ts'
import {
  MEAL_PHOTO_MAX_BYTES,
  createMealPhotoPreviewUrl,
  fitMealPhotoSize,
  isSuitableOriginalMealPhoto,
  prepareMealPhoto,
  revokeMealPhotoPreviewUrl,
  selectMealPhotoFile,
  validateMealPhotoFile,
  type MealPhotoPrepareDeps,
} from './mealPhotoPrepare.ts'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function jpegFile(name: string, size: number, type = 'image/jpeg'): File {
  return new File([new Uint8Array(size)], name, { type })
}

function depsFor(options: {
  width: number
  height: number
  encodedSize?: number
}): MealPhotoPrepareDeps {
  return {
    decode: async () => ({
      width: options.width,
      height: options.height,
      draw: () => undefined,
      close: () => undefined,
    }),
    encodeJpeg: async (_decoded, width, height) =>
      new File([new Uint8Array(options.encodedSize ?? 1_200)], `prepared-${width}x${height}.jpg`, {
        type: 'image/jpeg',
      }),
    readDataUrl: async (blob) => {
      const type = blob.type || 'image/jpeg'
      return `data:${type};base64,abc`
    },
  }
}

describe('selectMealPhotoFile', () => {
  it('accepts one supported image and rejects multiple files', () => {
    const file = jpegFile('meal.jpg', 120)
    expect(selectMealPhotoFile([file])).toBe(file)
    expect(() => selectMealPhotoFile([file, jpegFile('other.jpg', 80)])).toThrow(MealPhotoError)
    expect(() => selectMealPhotoFile([])).toThrow(MealPhotoError)
  })
})

describe('validateMealPhotoFile', () => {
  it('accepts JPEG, PNG, and WebP files', () => {
    expect(() => validateMealPhotoFile(jpegFile('meal.jpg', 120))).not.toThrow()
    expect(() => validateMealPhotoFile(jpegFile('meal.png', 120, 'image/png'))).not.toThrow()
    expect(() => validateMealPhotoFile(jpegFile('meal.webp', 120, 'image/webp'))).not.toThrow()
  })

  it('rejects unsupported and oversized source files', () => {
    expect(() => validateMealPhotoFile(jpegFile('notes.pdf', 120, 'application/pdf'))).toThrow(
      MealPhotoError,
    )
    expect(() => validateMealPhotoFile(jpegFile('huge.jpg', 26 * 1024 * 1024))).toThrow(MealPhotoError)
  })
})

describe('fitMealPhotoSize', () => {
  it('preserves aspect ratio and never upscales', () => {
    expect(fitMealPhotoSize(800, 600, 2048)).toEqual({ width: 800, height: 600 })
    expect(fitMealPhotoSize(4000, 2000, 2000)).toEqual({ width: 2000, height: 1000 })
    expect(fitMealPhotoSize(1200, 1800, 900)).toEqual({ width: 600, height: 900 })
  })
})

describe('prepareMealPhoto', () => {
  it('keeps an already suitable original image', async () => {
    const file = jpegFile('meal.jpg', 2_048)
    expect(isSuitableOriginalMealPhoto(file, 640, 480)).toBe(true)

    const prepared = await prepareMealPhoto(file, depsFor({ width: 640, height: 480 }))
    expect(prepared.recompressed).toBe(false)
    expect(prepared.mimeType).toBe('image/jpeg')
    expect(prepared.width).toBe(640)
    expect(prepared.byteLength).toBe(2_048)
  })

  it('resizes oversized images and compresses large files', async () => {
    const oversized = jpegFile('wide.jpg', 3_000)
    const resized = await prepareMealPhoto(oversized, depsFor({ width: 5000, height: 3000 }))
    expect(resized.recompressed).toBe(true)
    expect(resized.width).toBe(2048)
    expect(resized.height).toBe(1229)
    expect(resized.mimeType).toBe('image/jpeg')

    const heavy = jpegFile('heavy.jpg', MEAL_PHOTO_MAX_BYTES + 10)
    const compressed = await prepareMealPhoto(heavy, depsFor({ width: 1200, height: 900, encodedSize: 8_000 }))
    expect(compressed.recompressed).toBe(true)
    expect(compressed.byteLength).toBe(8_000)
  })

  it('rejects images that are too small or cannot be decoded', async () => {
    await expect(
      prepareMealPhoto(jpegFile('tiny.jpg', 80), depsFor({ width: 16, height: 16 })),
    ).rejects.toMatchObject({ code: 'too_small' })

    await expect(
      prepareMealPhoto(jpegFile('broken.jpg', 80), {
        ...depsFor({ width: 640, height: 480 }),
        decode: async () => {
          throw new Error('decode')
        },
      }),
    ).rejects.toMatchObject({ code: 'invalid_image' })

    await expect(
      prepareMealPhoto(jpegFile('meal.heic', 80, 'image/heic'), {
        ...depsFor({ width: 640, height: 480 }),
        decode: async () => {
          throw new Error('decode')
        },
      }),
    ).rejects.toMatchObject({ code: 'unsupported_format' })
  })
})

describe('meal photo preview URLs', () => {
  it('creates and revokes temporary object URLs', () => {
    const createObjectURL = vi.fn(() => 'blob:meal-photo')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })

    const url = createMealPhotoPreviewUrl(jpegFile('meal.jpg', 40))
    expect(url).toBe('blob:meal-photo')
    expect(createObjectURL).toHaveBeenCalledOnce()

    revokeMealPhotoPreviewUrl(url)
    revokeMealPhotoPreviewUrl(null)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:meal-photo')
    expect(revokeObjectURL).toHaveBeenCalledOnce()
  })
})
