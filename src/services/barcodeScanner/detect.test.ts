import { afterEach, describe, expect, it, vi } from 'vitest'

const readBarcodes = vi.fn()
const prepareZXingModule = vi.fn()

vi.mock('zxing-wasm/reader', () => ({
  prepareZXingModule,
  readBarcodes,
}))

vi.mock('zxing-wasm/reader/zxing_reader.wasm?url', () => ({
  default: '/zxing_reader.wasm',
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  readBarcodes.mockReset()
  prepareZXingModule.mockReset()
})

function fakeVideo(): HTMLVideoElement {
  return {
    readyState: 4,
    videoWidth: 640,
    videoHeight: 480,
  } as HTMLVideoElement
}

describe('detectBarcodeFromVideo', () => {
  it('uses a successful native detector without loading WASM', async () => {
    const detect = vi.fn().mockResolvedValue([{ rawValue: '0016000275263', format: 'ean_13' }])
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        static getSupportedFormats = async () => ['ean_13', 'ean_8', 'upc_e', 'itf']
        detect = detect
      },
    )
    const { detectBarcodeFromVideo } = await import('./detect.ts')
    await expect(detectBarcodeFromVideo(fakeVideo())).resolves.toEqual({
      value: '0016000275263',
      format: 'EAN-13',
    })
    expect(readBarcodes).not.toHaveBeenCalled()
  })

  it('does not load WASM when the native detector finds no barcode', async () => {
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        static getSupportedFormats = async () => ['ean_13', 'upc_a']
        detect = async () => []
      },
    )
    const { detectBarcodeFromVideo } = await import('./detect.ts')
    await expect(detectBarcodeFromVideo(fakeVideo())).resolves.toBeNull()
    expect(readBarcodes).not.toHaveBeenCalled()
  })

  it('falls back to WASM when native detection throws', async () => {
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        static getSupportedFormats = async () => ['ean_13']
        detect = async () => {
          throw new Error('native failed')
        }
      },
    )
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage: () => undefined,
          getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
        }),
      }),
    })
    readBarcodes.mockResolvedValue([{ text: '3017620422003', format: 'EAN-13' }])
    const { detectBarcodeFromVideo } = await import('./detect.ts')
    await expect(detectBarcodeFromVideo(fakeVideo())).resolves.toEqual({
      value: '3017620422003',
      format: 'EAN-13',
    })
    expect(readBarcodes).toHaveBeenCalledOnce()
  })
})
