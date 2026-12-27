import { useCallback, useEffect, useRef, useState } from 'react'
import { lookupBarcode } from '../services/barcodeLookup/client.ts'
import {
  barcodeLookupErrorMessage,
  isBarcodeLookupError,
} from '../services/barcodeLookup/errors.ts'
import type { BarcodeFormat, BarcodeLookupSuccess } from '../types/barcode.ts'
import { createRequestGate } from '../utils/requestGate.ts'

export type BarcodeLookupStatus = 'idle' | 'loading' | 'success' | 'error'

export function useBarcodeLookup() {
  const [status, setStatus] = useState<BarcodeLookupStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BarcodeLookupSuccess | null>(null)
  const gate = useRef(createRequestGate())
  const abortRef = useRef<AbortController | null>(null)
  const inFlight = useRef(false)
  const lastRequest = useRef<{ barcode: string; format?: BarcodeFormat } | null>(null)

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    inFlight.current = false
    gate.current.cancel()
  }, [])

  const reset = useCallback(() => {
    cancel()
    lastRequest.current = null
    setStatus('idle')
    setError(null)
    setResult(null)
  }, [cancel])

  useEffect(() => {
    const requestGate = gate.current
    return () => {
      abortRef.current?.abort()
      requestGate.cancel()
    }
  }, [])

  const lookup = useCallback(async (barcode: string, format?: BarcodeFormat) => {
    if (inFlight.current) return null
    inFlight.current = true
    lastRequest.current = { barcode, format }
    const requestId = gate.current.next()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setStatus('loading')
    setError(null)
    setResult(null)

    try {
      const next = await lookupBarcode(barcode, { signal: controller.signal, format })
      if (!gate.current.isCurrent(requestId)) return null
      setResult(next)
      setStatus('success')
      return next
    } catch (caught) {
      if (!gate.current.isCurrent(requestId)) return null
      if (isBarcodeLookupError(caught) && caught.code === 'aborted') {
        setStatus('idle')
        return null
      }
      setError(barcodeLookupErrorMessage(caught))
      setStatus('error')
      return null
    } finally {
      if (gate.current.isCurrent(requestId)) inFlight.current = false
    }
  }, [])

  const retry = useCallback(() => {
    const last = lastRequest.current
    if (!last) return Promise.resolve(null)
    return lookup(last.barcode, last.format)
  }, [lookup])

  return { status, error, result, lookup, retry, cancel, reset }
}
