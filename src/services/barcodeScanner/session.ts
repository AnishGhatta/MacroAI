import { cameraErrorMessage, openRearCamera, stopMediaStream } from './camera.ts'
import { detectBarcodeFromVideo, type DetectedBarcode } from './detect.ts'

export type ScannerStatus = 'idle' | 'starting' | 'scanning' | 'error'

export interface ScanVideoTarget {
  srcObject: MediaProvider | null
  play: () => Promise<void>
}

export interface BarcodeScanSessionOptions {
  getVideo: () => ScanVideoTarget | null
  onStatus: (status: ScannerStatus) => void
  onError: (message: string | null) => void
  onDetected: (barcode: DetectedBarcode) => void
  openCamera?: () => Promise<MediaStream>
  detect?: (video: ScanVideoTarget) => Promise<DetectedBarcode | null>
  schedule?: (callback: () => void, delayMs: number) => number
  cancelSchedule?: (id: number) => void
  intervalMs?: number
}

const SCAN_INTERVAL_MS = 280

export function createBarcodeScanSession(options: BarcodeScanSessionOptions) {
  const openCamera = options.openCamera ?? openRearCamera
  const detect =
    options.detect ??
    ((video: ScanVideoTarget) => detectBarcodeFromVideo(video as HTMLVideoElement))
  const schedule = options.schedule ?? ((callback, delayMs) => window.setTimeout(callback, delayMs))
  const cancelSchedule = options.cancelSchedule ?? ((id) => window.clearTimeout(id))
  const intervalMs = options.intervalMs ?? SCAN_INTERVAL_MS

  let generation = 0
  let stream: MediaStream | null = null
  let timer: number | null = null
  let detectedLock = false

  const stopLoop = () => {
    if (timer !== null) {
      cancelSchedule(timer)
      timer = null
    }
  }

  const releaseCamera = () => {
    stopLoop()
    stopMediaStream(stream)
    stream = null
    const video = options.getVideo()
    if (video) video.srcObject = null
  }

  const stop = () => {
    generation += 1
    detectedLock = false
    releaseCamera()
    options.onStatus('idle')
  }

  const scanFrame = async (activeGeneration: number) => {
    if (activeGeneration !== generation || detectedLock) return
    const video = options.getVideo()
    if (!video) return
    try {
      const detected = await detect(video)
      if (activeGeneration !== generation || detectedLock) return
      if (detected?.value) {
        detectedLock = true
        releaseCamera()
        options.onStatus('idle')
        options.onDetected(detected)
        return
      }
    } catch {
      // Keep scanning; a single failed frame is not a camera failure.
    }
    if (activeGeneration !== generation || detectedLock) return
    timer = schedule(() => {
      void scanFrame(activeGeneration)
    }, intervalMs)
  }

  const start = async () => {
    stop()
    const activeGeneration = generation
    options.onError(null)
    options.onStatus('starting')
    try {
      const nextStream = await openCamera()
      if (activeGeneration !== generation) {
        stopMediaStream(nextStream)
        return
      }
      stream = nextStream
      const video = options.getVideo()
      if (!video) {
        releaseCamera()
        options.onStatus('error')
        options.onError('The camera preview is unavailable. Enter the barcode manually instead.')
        return
      }
      video.srcObject = nextStream
      await video.play()
      if (activeGeneration !== generation) {
        stopMediaStream(nextStream)
        return
      }
      options.onStatus('scanning')
      void scanFrame(activeGeneration)
    } catch (caught) {
      if (activeGeneration !== generation) return
      releaseCamera()
      options.onStatus('error')
      options.onError(cameraErrorMessage(caught))
    }
  }

  return { start, stop }
}
