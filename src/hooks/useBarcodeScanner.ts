import { useCallback, useEffect, useRef, useState } from 'react'
import type { DetectedBarcode } from '../services/barcodeScanner/detect.ts'
import {
  createBarcodeScanSession,
  type ScannerStatus,
} from '../services/barcodeScanner/session.ts'

export type { ScannerStatus }

export function useBarcodeScanner(onDetected: (barcode: DetectedBarcode) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const onDetectedRef = useRef(onDetected)
  const sessionRef = useRef<ReturnType<typeof createBarcodeScanSession> | null>(null)
  const [status, setStatus] = useState<ScannerStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    const session = createBarcodeScanSession({
      getVideo: () => videoRef.current,
      onStatus: setStatus,
      onError: setError,
      onDetected: (barcode) => onDetectedRef.current(barcode),
    })
    sessionRef.current = session
    return () => {
      session.stop()
      sessionRef.current = null
    }
  }, [])

  const start = useCallback(async () => {
    await sessionRef.current?.start()
  }, [])

  const stop = useCallback(() => {
    sessionRef.current?.stop()
  }, [])

  return { videoRef, status, error, start, stop }
}
