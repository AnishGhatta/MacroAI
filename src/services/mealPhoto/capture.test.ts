import { describe, expect, it, vi } from 'vitest'
import { captureMealPhotoFromVideo } from './capture.ts'

describe('captureMealPhotoFromVideo', () => {
  it('captures a JPEG still at a bounded resolution', async () => {
    const draw = vi.fn()
    const encodeJpeg = vi.fn(async () => new Blob([new Uint8Array(1_200)], { type: 'image/jpeg' }))
    const file = await captureMealPhotoFromVideo(
      { videoWidth: 4000, videoHeight: 3000 },
      { draw, encodeJpeg },
    )

    expect(draw).toHaveBeenCalledWith(expect.anything(), expect.anything(), 2048, 1536)
    expect(encodeJpeg).toHaveBeenCalledOnce()
    expect(file).toBeInstanceOf(File)
    expect(file.name).toBe('meal-photo.jpg')
    expect(file.type).toBe('image/jpeg')
    expect(file.size).toBe(1_200)
  })

  it('rejects frames that are too small to analyze', async () => {
    await expect(
      captureMealPhotoFromVideo(
        { videoWidth: 16, videoHeight: 16 },
        {
          draw: () => undefined,
          encodeJpeg: async () => new Blob([new Uint8Array(10)], { type: 'image/jpeg' }),
        },
      ),
    ).rejects.toMatchObject({ code: 'too_small' })
  })
})
