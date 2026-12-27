import { describe, expect, it } from 'vitest'
import { validateMealPhotoImage } from './mealPhotoImage.ts'

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function pngWithSize(width: number, height: number): string {
  const bytes = Buffer.from(PNG_1X1.split(',')[1] ?? '', 'base64')
  bytes.writeUInt32BE(width, 16)
  bytes.writeUInt32BE(height, 20)
  return bytes.toString('base64')
}

function jpegWithSize(width: number, height: number): Buffer {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, (height >> 8) & 0xff, height & 0xff, (width >> 8) & 0xff, width & 0xff, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ])
}

function webpWithSize(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(30)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(22, 4)
  bytes.write('WEBP', 8)
  bytes.write('VP8X', 12)
  bytes.writeUInt32LE(10, 16)
  const w = width - 1
  const h = height - 1
  bytes[24] = w & 0xff
  bytes[25] = (w >> 8) & 0xff
  bytes[26] = (w >> 16) & 0xff
  bytes[27] = h & 0xff
  bytes[28] = (h >> 8) & 0xff
  bytes[29] = (h >> 16) & 0xff
  return bytes
}

describe('validateMealPhotoImage', () => {
  it('accepts JPEG, PNG, and WebP signatures', () => {
    expect(validateMealPhotoImage(pngWithSize(64, 48))).toMatchObject({
      mimeType: 'image/png',
      width: 64,
      height: 48,
    })
    expect(validateMealPhotoImage(jpegWithSize(64, 48).toString('base64'))).toMatchObject({
      mimeType: 'image/jpeg',
      width: 64,
      height: 48,
    })
    expect(validateMealPhotoImage(webpWithSize(64, 48).toString('base64'))).toMatchObject({
      mimeType: 'image/webp',
      width: 64,
      height: 48,
    })
  })

  it('rejects missing, corrupted, unsupported, and oversized images', () => {
    expect(() => validateMealPhotoImage('')).toThrow(/valid JPEG/)
    expect(() => validateMealPhotoImage('not-an-image')).toThrow(/valid JPEG/)
    expect(() =>
      validateMealPhotoImage(Buffer.from('GIF89a............').toString('base64')),
    ).toThrow(/JPEG, PNG, or WebP/)
    expect(() => validateMealPhotoImage(PNG_1X1)).toThrow(/too small/)
    expect(() => validateMealPhotoImage(pngWithSize(5_000, 40))).toThrow(/dimensions/)
    expect(() =>
      validateMealPhotoImage(Buffer.alloc(4 * 1024 * 1024 + 1, 0xff).toString('base64')),
    ).toThrow(/too large/)
  })
})
