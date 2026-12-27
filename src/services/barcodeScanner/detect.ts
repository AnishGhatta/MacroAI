import type { BarcodeFormat } from '../../types/barcode.ts'
import { barcodeFormatFromScanner } from '../../utils/barcodeInput.ts'

export interface DetectedBarcode {
  value: string
  format?: BarcodeFormat
}

const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf'] as const
const WASM_FORMATS = ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E', 'ITF-14'] as const

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string; format: string }>>
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector
  getSupportedFormats: () => Promise<string[]>
}

let wasmReady: Promise<typeof import('zxing-wasm/reader')> | null = null
let cachedNative: {
  Detector: NativeBarcodeDetectorConstructor
  detector: NativeBarcodeDetector | null
} | null = null
let scanCanvas: HTMLCanvasElement | null = null
let scanContext: CanvasRenderingContext2D | null = null

function nativeDetectorClass(): NativeBarcodeDetectorConstructor | null {
  const ctor = (globalThis as { BarcodeDetector?: NativeBarcodeDetectorConstructor }).BarcodeDetector
  return ctor ?? null
}

async function nativeDetector(): Promise<NativeBarcodeDetector | null> {
  const Detector = nativeDetectorClass()
  if (!Detector) {
    cachedNative = null
    return null
  }
  if (cachedNative?.Detector === Detector) return cachedNative.detector
  try {
    const supported = await Detector.getSupportedFormats()
    const formats = NATIVE_FORMATS.filter((format) => supported.includes(format))
    if (!formats.includes('ean_13') && !formats.includes('upc_a')) {
      cachedNative = { Detector, detector: null }
      return null
    }
    const detector = new Detector({ formats: [...formats] })
    cachedNative = { Detector, detector }
    return detector
  } catch {
    cachedNative = { Detector, detector: null }
    return null
  }
}

async function loadWasmReader() {
  if (!wasmReady) {
    wasmReady = (async () => {
      const reader = await import('zxing-wasm/reader')
      const wasmUrl = (await import('zxing-wasm/reader/zxing_reader.wasm?url')).default
      reader.prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith('.wasm') ? wasmUrl : `${prefix}${path}`,
        },
      })
      return reader
    })()
  }
  return wasmReady
}

function canvasImageData(video: HTMLVideoElement): ImageData | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return null
  if (!scanCanvas) scanCanvas = document.createElement('canvas')
  if (scanCanvas.width !== video.videoWidth || scanCanvas.height !== video.videoHeight) {
    scanCanvas.width = video.videoWidth
    scanCanvas.height = video.videoHeight
    scanContext = null
  }
  if (!scanContext) {
    scanContext = scanCanvas.getContext('2d', { willReadFrequently: true })
  }
  if (!scanContext) return null
  scanContext.drawImage(video, 0, 0)
  return scanContext.getImageData(0, 0, scanCanvas.width, scanCanvas.height)
}

async function detectWithWasm(imageData: ImageData): Promise<DetectedBarcode | null> {
  const reader = await loadWasmReader()
  const results = await reader.readBarcodes(imageData, {
    formats: [...WASM_FORMATS],
    maxNumberOfSymbols: 1,
    tryHarder: true,
  })
  const first = results[0]
  if (!first?.text) return null
  return {
    value: first.text,
    format: barcodeFormatFromScanner(first.format),
  }
}

export async function detectBarcodeFromVideo(
  video: HTMLVideoElement,
): Promise<DetectedBarcode | null> {
  const native = await nativeDetector()
  if (native) {
    try {
      const results = await native.detect(video)
      const first = results[0]
      if (first?.rawValue) {
        return {
          value: first.rawValue,
          format: barcodeFormatFromScanner(first.format),
        }
      }
      return null
    } catch {
      // Fall through to the local WASM decoder.
    }
  }

  const imageData = canvasImageData(video)
  if (!imageData) return null
  return detectWithWasm(imageData)
}

export async function detectBarcodeFromImageData(
  imageData: ImageData,
): Promise<DetectedBarcode | null> {
  return detectWithWasm(imageData)
}
